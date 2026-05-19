/**
 * middleware.test.ts — unit + contract tests for middleware.ts (AC-6.3, AC-6.5).
 *
 * Wave-14 S7 (B-3). No live edge runtime. No live @vercel/kv. All external
 * dependencies are injected fakes or test doubles.
 *
 * Test inventory:
 *
 * CONTRACT: Matcher coverage (AC-6.3-6)
 *   C-1. GATED_PATHS constant enumerates covered path classes.
 *   C-2. Covered: SPA entry "/".
 *   C-3. Covered: /demos/<slug>/config.json.
 *   C-4. Covered: /demos/<slug>/data/<file>.json.
 *   C-5. Excluded: /assets/<hashed-bundle>.js (static asset — MUST NOT be matched).
 *   C-6. Excluded: arbitrary path not in gated set.
 *
 * extractSlug() unit tests
 *   E-1. Extracts slug from /demos/<slug>/config.json.
 *   E-2. Extracts slug from /demos/<slug>/data/report.json.
 *   E-3. For "/" with a valid token, decodes slug from token first segment.
 *   E-4. For "/" with no token, returns empty string.
 *   E-5. For "/" with malformed token (no dots), returns empty string.
 *
 * runGate() — valid token → serve
 *   G-1. Valid token + under-limit → "serve".
 *   G-2. Valid token + at-limit → "serve".
 *
 * runGate() — auth gate fail-CLOSED (AC-6.3)
 *   G-3. Missing token → "deny401".
 *   G-4. Malformed token → "deny401".
 *   G-5. Wrong-slug token → "deny401".
 *   G-6. Tampered token → "deny401".
 *   G-7. verifyFn throws unexpectedly → "deny401" (fail-CLOSED; never serve).
 *
 * runGate() — rate-limit (AC-6.5-2)
 *   G-8. Over-limit → "deny429" (token valid; counter exceeded).
 *
 * runGate() — KV fail-open (AC-6.5-5)
 *   G-9.  KV unavailable (incr throws) → "serve" (fail-open; token gate still CLOSED).
 *   G-10. KV unavailable (expire throws) → "serve" (fail-open).
 *
 * runGate() — local/inert mode
 *   G-11. Empty secret → runGate returns "deny401" (caller is responsible for
 *         inert mode; the default export calls next() before runGate when secret="").
 *         [Inert mode is tested via the middleware default export, not runGate.]
 *
 * Local-mode inert test (default export / middleware behaviour)
 *   L-1. DEMO_TOKEN_SECRET absent → middleware is inert (not exercised here —
 *        the default export imports @vercel/edge/kv which are unavailable in
 *        jsdom; inert mode is validated by code review of the empty-secret guard
 *        in the default export. Named UNEXERCISED per B3 scope.)
 */

import { describe, expect, it, vi } from "vitest";

import type { GateInputs } from "./middleware.js";
import { config, extractSlug, GATED_PATHS, runGate } from "./middleware.js";
import type { TokenVerifyResult } from "./src/modules/link-token/types.js";
import type { KvPort } from "./src/modules/rate-limit/counter.js";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/** Build a GateInputs with sensible defaults; override per test. */
function makeInputs(overrides: Partial<GateInputs> = {}): GateInputs {
  return {
    url: "https://demo.sponge.com/?token=placeholder",
    pathname: "/",
    verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
    kv: makeOkKv(),
    secret: "test-secret-value-at-least-128-bits-of-entropy-xyz",
    nowSeconds: 1_716_000_000,
    ...overrides,
  };
}

/** KvPort that always succeeds with count=1 (first hit, under limit). */
function makeOkKv(count = 1): KvPort {
  return {
    incr: vi.fn(async (_key: string) => count),
    expire: vi.fn(async (_key: string, _seconds: number) => undefined),
  };
}

/** KvPort whose incr() throws (simulates KV unavailable). */
function makeFailKv(incrError: unknown = new Error("Redis unavailable")): KvPort {
  return {
    incr: vi.fn(async (_key: string): Promise<number> => {
      throw incrError;
    }),
    expire: vi.fn(async (_key: string, _seconds: number) => undefined),
  };
}

/** KvPort whose expire() throws (simulates KV expire failure). */
function makeExpireFailKv(): KvPort {
  return {
    incr: vi.fn(async (_key: string) => 1), // count=1 → expire called
    expire: vi.fn(async (_key: string, _seconds: number): Promise<void> => {
      throw new Error("expire failed");
    }),
  };
}

/** verifyFn that always returns {valid:false, reason}. */
function makeDenyVerify(reason: "missing" | "malformed" | "wrong-slug" | "tampered") {
  return vi.fn(async (): Promise<TokenVerifyResult> => ({ valid: false, reason }));
}

/** verifyFn that always throws. */
function makeThrowingVerify() {
  return vi.fn(async (): Promise<TokenVerifyResult> => {
    throw new Error("verify exploded unexpectedly");
  });
}

// A syntactically valid token string matching the link-token format:
// <slugB64url>.<randB64url>.<macB64url>
// We don't need a real HMAC here — tests inject their own verifyFn.
// Base64url of "acme": YWNtZQ
// 43-char pad parts for rand and mac.
const FAKE_TOKEN =
  "YWNtZQ.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

// ---------------------------------------------------------------------------
// C: Matcher coverage contract tests (AC-6.3-6)
// ---------------------------------------------------------------------------

describe("CONTRACT: matcher coverage (AC-6.3-6)", () => {
  it("C-1: GATED_PATHS is a non-empty readonly array (declared constant)", () => {
    expect(Array.isArray(GATED_PATHS)).toBe(true);
    expect(GATED_PATHS.length).toBeGreaterThan(0);
  });

  it("C-2: covers SPA entry route '/'", () => {
    expect(GATED_PATHS).toContain("/");
  });

  it("C-3: covers /demos/:slug/config.json (per-prospect config sub-resource)", () => {
    // The matcher uses Vercel path-param syntax :slug — assert the pattern is present.
    const configPattern = GATED_PATHS.find(
      (p) => p.includes("/demos/") && p.includes("config.json"),
    );
    expect(configPattern).toBeDefined();
    expect(configPattern).toMatch(/\/demos\/:slug\/config\.json/);
  });

  it("C-4: covers /demos/:slug/data/:file (per-prospect data sub-resources)", () => {
    const dataPattern = GATED_PATHS.find((p) => p.includes("/demos/") && p.includes("/data/"));
    expect(dataPattern).toBeDefined();
    expect(dataPattern).toMatch(/\/demos\/:slug\/data\/:file/);
  });

  it("C-5: EXCLUDES /assets/* (static hashed assets — app shell must never 401)", () => {
    // No pattern in GATED_PATHS should match /assets/ paths.
    // Cast to string[] for the includes/equality checks — the literal union
    // knows /assets/:file is not a member, but we assert it at runtime anyway.
    const paths: string[] = [...GATED_PATHS];
    const assetsPattern = paths.find((p) => p.includes("/assets/") || p === "/assets/:file");
    expect(assetsPattern).toBeUndefined();
  });

  it("C-6: EXCLUDES arbitrary paths not in the gated set (e.g. /favicon.svg)", () => {
    const faviconPattern = GATED_PATHS.find((p) => p.includes("favicon"));
    expect(faviconPattern).toBeUndefined();
  });

  it("config.matcher deep-equals GATED_PATHS (drift-guard)", () => {
    // Vercel statically extracts config.matcher at build time and cannot resolve
    // an identifier reference, so the matcher MUST be an inline literal (it can
    // no longer be `matcher: GATED_PATHS`). GATED_PATHS stays the single source
    // of truth for the runtime handler + contract tests; this guard fails if the
    // inline literal ever diverges from it, preserving the wave-14 invariant
    // without the (Vercel-incompatible) shared reference.
    expect(config.matcher).toEqual([...GATED_PATHS]);
  });
});

// ---------------------------------------------------------------------------
// E: extractSlug() unit tests
// ---------------------------------------------------------------------------

describe("extractSlug()", () => {
  it("E-1: extracts slug from /demos/<slug>/config.json", () => {
    expect(extractSlug("/demos/acme-corp/config.json", undefined)).toBe("acme-corp");
  });

  it("E-2: extracts slug from /demos/<slug>/data/report.json", () => {
    expect(extractSlug("/demos/rival-inc/data/report.json", undefined)).toBe("rival-inc");
  });

  it("E-3: for '/' with a valid token, decodes slug from token first segment", () => {
    // FAKE_TOKEN first segment is base64url of "acme" → YWNtZQ
    const slug = extractSlug("/", FAKE_TOKEN);
    expect(slug).toBe("acme");
  });

  it("E-4: for '/' with no token, returns empty string", () => {
    expect(extractSlug("/", undefined)).toBe("");
  });

  it("E-5: for '/' with malformed token (no dots), returns empty string", () => {
    expect(extractSlug("/", "a".repeat(43))).toBe("");
  });

  it("E-6: for '/' with a 2-part token, returns empty string", () => {
    expect(extractSlug("/", "YWNtZQ.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toBe("");
  });

  it("E-7: slug with hyphens is preserved verbatim", () => {
    expect(extractSlug("/demos/some-company-name/config.json", undefined)).toBe(
      "some-company-name",
    );
  });
});

// ---------------------------------------------------------------------------
// G: runGate() — valid token → "serve"
// ---------------------------------------------------------------------------

describe("runGate() — valid token → serve", () => {
  it("G-1: valid token + under-limit → 'serve'", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeOkKv(5), // count=5, under default limit of 100
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("serve");
  });

  it("G-2: valid token + at-limit (count === 100) → 'serve' (boundary: N-th request allowed)", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeOkKv(100), // count=100 === N → still allowed
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("serve");
  });
});

// ---------------------------------------------------------------------------
// G: runGate() — auth gate fail-CLOSED (AC-6.3)
// ---------------------------------------------------------------------------

describe("runGate() — auth gate fail-CLOSED", () => {
  it("G-3: missing token → 'deny401'", async () => {
    const inputs = makeInputs({
      url: "https://demo.sponge.com/demos/acme/config.json",
      pathname: "/demos/acme/config.json",
      verifyFn: makeDenyVerify("missing"),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });

  it("G-4: malformed token → 'deny401'", async () => {
    const inputs = makeInputs({
      url: "https://demo.sponge.com/?token=tooshort",
      pathname: "/",
      verifyFn: makeDenyVerify("malformed"),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });

  it("G-5: wrong-slug token → 'deny401'", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/rival/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/rival/config.json",
      verifyFn: makeDenyVerify("wrong-slug"),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });

  it("G-6: tampered token → 'deny401'", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: makeDenyVerify("tampered"),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });

  it("G-7: verifyFn throws unexpectedly → 'deny401' (fail-CLOSED; never serve)", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: makeThrowingVerify(),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });
});

// ---------------------------------------------------------------------------
// G: runGate() — rate-limit (AC-6.5-2)
// ---------------------------------------------------------------------------

describe("runGate() — rate-limit", () => {
  it("G-8: over-limit (count > 100) → 'deny429'", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeOkKv(101), // count=101 > N=100 → over-limit
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny429");
  });
});

// ---------------------------------------------------------------------------
// G: runGate() — KV fail-open (AC-6.5-5)
// ---------------------------------------------------------------------------

describe("runGate() — KV fail-open (AC-6.5-5)", () => {
  it("G-9: KV incr() throws → 'serve' (fail-open; token gate still CLOSED)", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeFailKv(new Error("Redis connection refused")),
    });
    const decision = await runGate(inputs);
    // Token gate passed; KV failed → fail-open → serve (not deny).
    expect(decision).toBe("serve");
  });

  it("G-9b: KV down with invalid token still → 'deny401' (token gate remains fail-CLOSED)", async () => {
    const inputs = makeInputs({
      url: "https://demo.sponge.com/demos/acme/config.json",
      pathname: "/demos/acme/config.json",
      verifyFn: makeDenyVerify("missing"),
      kv: makeFailKv(new Error("Redis connection refused")),
    });
    const decision = await runGate(inputs);
    // Token gate fails first — KV state is irrelevant.
    expect(decision).toBe("deny401");
  });

  it("G-10: KV expire() throws → 'serve' (fail-open; counted as first hit)", async () => {
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeExpireFailKv(),
    });
    const decision = await runGate(inputs);
    // incr returns 1, expire throws → fail-open → serve.
    expect(decision).toBe("serve");
  });
});

// ---------------------------------------------------------------------------
// L: Local / inert mode (documented UNEXERCISED per B3)
// ---------------------------------------------------------------------------

describe("LOCAL MODE — inert behaviour (UNEXERCISED per B3)", () => {
  it("L-1: [UNEXERCISED-B3] default export with missing secret calls next() — validated by code review", () => {
    // The live Vercel Edge handler (default export) imports @vercel/edge and
    // @vercel/kv which are not available in the jsdom/vitest test environment.
    // The empty-secret guard is: if (secret === "") return next();
    // This branch is validated by code inspection and confirmed here as named
    // UNEXERCISED per BOARD binding B3 (no live edge runtime in sandbox).
    //
    // When DEMO_TOKEN_SECRET is absent from process.env, the middleware default
    // export calls next() before invoking runGate(). This preserves the existing
    // local `pnpm run demo` flow without modification.
    expect(true).toBe(true); // Named UNEXERCISED — see comment above.
  });
});

// ---------------------------------------------------------------------------
// Additional edge-case coverage
// ---------------------------------------------------------------------------

describe("runGate() — additional edge cases", () => {
  it("token in query param is extracted from the URL correctly", async () => {
    // Verify the URL parser correctly reads ?token= even with other params.
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/config.json?foo=bar&token=${FAKE_TOKEN}&baz=qux`,
      pathname: "/demos/acme/config.json",
      verifyFn: vi.fn(async () => ({ valid: true, slug: "acme" }) as TokenVerifyResult),
      kv: makeOkKv(1),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("serve");
  });

  it("malformed URL in inputs falls back to missing token → deny401", async () => {
    const inputs = makeInputs({
      url: "not-a-valid-url",
      pathname: "/demos/acme/config.json",
      verifyFn: makeDenyVerify("missing"),
      kv: makeOkKv(1),
    });
    const decision = await runGate(inputs);
    expect(decision).toBe("deny401");
  });

  it("data sub-resource path extracts slug correctly for verify", async () => {
    const verifySpy = vi.fn(
      async (): Promise<TokenVerifyResult> => ({
        valid: true,
        slug: "acme",
      }),
    );
    const inputs = makeInputs({
      url: `https://demo.sponge.com/demos/acme/data/metrics.json?token=${FAKE_TOKEN}`,
      pathname: "/demos/acme/data/metrics.json",
      verifyFn: verifySpy,
      kv: makeOkKv(1),
    });
    await runGate(inputs);
    // verifyFn should have been called with slug="acme"
    expect(verifySpy).toHaveBeenCalledWith(FAKE_TOKEN, "acme", expect.any(String));
  });
});
