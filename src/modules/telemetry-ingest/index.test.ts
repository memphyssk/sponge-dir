/**
 * telemetry-ingest/index.test.ts — unit tests for the module barrel.
 *
 * Test surface:
 *   (1) slugFromToken — decodes a real minted token's slug; malformed/empty/null → null.
 *   (2) resolveAttribution — token-bearing search → slug; empty search → 'local';
 *       undecodable token → null.
 *   (3) Raw token never appears in any thrown error or console output (AC-6.6-3).
 *   (4) Fire-and-forget: a rejected/4xx/timeout fetch does NOT throw or reject out of
 *       emitSceneEnter / emitSceneExit; the emit call resolves/returns normally.
 *
 * NOTE: mint() is used IN THIS TEST ONLY as a fixture factory for realism (AC directive).
 * link-token internals are never imported into index.ts itself.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mint } from "../link-token/index";
import { emitSceneEnter, emitSceneExit, resolveAttribution, slugFromToken } from "./index";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** hand-build a token with the same structural format: <slugB64url>.<rand>.<mac> */
function makeToken(slug: string): string {
  // base64url of UTF-8 slug
  const bytes = new TextEncoder().encode(slug);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] as number);
  }
  const slugB64url = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  return `${slugB64url}.fakerand.fakemac`;
}

// ---------------------------------------------------------------------------
// (1) slugFromToken
// ---------------------------------------------------------------------------

describe("slugFromToken", () => {
  it("decodes the correct slug from a hand-built token", () => {
    const token = makeToken("acme");
    expect(slugFromToken(token)).toBe("acme");
  });

  it("decodes a slug with hyphens (typical link slug shape)", () => {
    const token = makeToken("acme-corp");
    expect(slugFromToken(token)).toBe("acme-corp");
  });

  it("decodes a slug from a real mint()-produced token", async () => {
    // mint() is used here as a fixture factory only; never imported in index.ts.
    const secret = "test-secret-for-fixture-only";
    const token = await mint({ slug: "acme" }, secret);
    const decoded = slugFromToken(token);
    expect(decoded).toBe("acme");
  });

  it("returns null for an empty string", () => {
    expect(slugFromToken("")).toBeNull();
  });

  it("returns null for a token with no dots (no segments)", () => {
    expect(slugFromToken("nodotsinanywhere")).toBeNull();
  });

  it("returns null when the first segment is empty (leading dot)", () => {
    expect(slugFromToken(".rand.mac")).toBeNull();
  });

  it("returns null for a non-base64url first segment", () => {
    // "!!!" is not valid base64url
    expect(slugFromToken("!!!.rand.mac")).toBeNull();
  });

  it("returns null for a token with only one segment", () => {
    // No dot → no segments split
    expect(slugFromToken("onlyone")).toBeNull();
  });

  it("never throws for any input", () => {
    const inputs = ["", "a", "...", "   ", "\x00\x01", "a.b.c.d.e"];
    for (const input of inputs) {
      expect(() => slugFromToken(input)).not.toThrow();
    }
  });

  // Fix A hardening: fatal UTF-8 decode — invalid byte sequences yield null.
  // Without { fatal: true } a malformed UTF-8 base64url first segment silently
  // produces a U+FFFD-bearing slug that wrongly passes the length > 0 guard.
  // With fatal:true the TextDecoder throws → catch returns null (per JSDoc).
  it("returns null for a base64url segment that decodes to invalid UTF-8 bytes (Fix A — fatal decode)", () => {
    // Craft a base64 segment whose decoded bytes are not valid UTF-8.
    // 0xFF is a lone byte that is illegal in UTF-8 (never a valid start/continuation).
    const invalidUtf8 = new Uint8Array([0xff, 0xfe]);
    let binary = "";
    for (let i = 0; i < invalidUtf8.length; i++) {
      binary += String.fromCharCode(invalidUtf8[i] as number);
    }
    const b64url = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const token = `${b64url}.fakerand.fakemac`;
    // fatal TextDecoder throws on invalid UTF-8 → catch returns null
    expect(slugFromToken(token)).toBeNull();
  });

  it("returns a valid slug (not null) for correct UTF-8 base64url segment (Fix A — valid path unchanged)", () => {
    // Confirm the happy path is unaffected by the fatal flag.
    const token = makeToken("valid-slug");
    expect(slugFromToken(token)).toBe("valid-slug");
  });
});

// ---------------------------------------------------------------------------
// (2) resolveAttribution
// ---------------------------------------------------------------------------

describe("resolveAttribution", () => {
  it("returns 'local' for an empty search string", () => {
    expect(resolveAttribution("")).toBe("local");
  });

  it("returns 'local' when there is no ?token= param", () => {
    expect(resolveAttribution("?foo=bar")).toBe("local");
  });

  it("returns the decoded slug for a token-bearing search string", () => {
    const token = makeToken("acme-corp");
    const result = resolveAttribution(`?token=${token}`);
    expect(result).toBe("acme-corp");
  });

  it("returns the decoded slug from a real mint()-produced token in the search", async () => {
    const secret = "test-secret-for-fixture-only";
    const token = await mint({ slug: "prospect-42" }, secret);
    const result = resolveAttribution(`?token=${token}&other=val`);
    expect(result).toBe("prospect-42");
  });

  it("returns null (not 'local') when the token is undecodable", () => {
    // Token present but first segment is garbage → slugFromToken returns null
    const result = resolveAttribution("?token=!!!.rand.mac");
    expect(result).toBeNull();
  });

  it("returns null (not 'local') when ?token= is present but empty", () => {
    // ?token= with no value
    const result = resolveAttribution("?token=");
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// (3) Raw token NEVER appears in thrown errors or console output (AC-6.6-3)
// ---------------------------------------------------------------------------

describe("AC-6.6-3 — raw token never leaks", () => {
  const RAW_TOKEN = makeToken("secret-slug");

  it("slugFromToken does not log the raw token to console", () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    slugFromToken(RAW_TOKEN);

    for (const call of consoleSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }
    for (const call of warnSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }
    for (const call of errorSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }

    consoleSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("resolveAttribution does not log the raw token to console", () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    resolveAttribution(`?token=${RAW_TOKEN}`);

    for (const call of consoleSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }
    for (const call of warnSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }
    for (const call of errorSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(RAW_TOKEN);
    }

    consoleSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("slugFromToken does not include the raw token in any thrown error message", () => {
    // Pass a near-valid but decode-failing token to exercise the catch path.
    const BAD_TOKEN = "!!!notbase64.rand.mac";
    // Must not throw (contract), but if it did the message must not contain the token.
    try {
      slugFromToken(BAD_TOKEN);
    } catch (err) {
      // Should never reach here per contract, but guard defensively.
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain(BAD_TOKEN);
    }
  });
});

// ---------------------------------------------------------------------------
// (4) Transport gate — no fetch in non-hosted runtime (default, no VITE_DEMO_HOSTED)
//
// VITE_DEMO_HOSTED is a Vite build-time constant; it is unset in the test
// environment by default. postEvents() must early-return without calling fetch
// — this is the fix for the E2E zero-console-error scene contract violation:
// an unconditional fetch to /api/telemetry in local/E2E runtime returns 404
// and emits a browser console.error that trips scene-navigation invariants.
// ---------------------------------------------------------------------------

describe("transport gate — fetch NOT called in non-hosted runtime (default)", () => {
  const SCENE_ID = "scene-entity-portfolio";
  const ENTERED_AT = "2026-05-18T12:00:00.000Z";
  const DWELL_MS = 1200;
  const ATTRIBUTION = "acme-corp";

  beforeEach(() => {
    // VITE_DEMO_HOSTED is intentionally NOT stubbed — default = local/E2E runtime.
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("emitSceneEnter does NOT call fetch when VITE_DEMO_HOSTED is unset", () => {
    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("emitSceneExit does NOT call fetch when VITE_DEMO_HOSTED is unset", () => {
    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, ATTRIBUTION);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("emitSceneEnter does NOT call fetch when attribution is null (non-hosted)", () => {
    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, null);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("emitSceneExit does NOT call fetch when attribution is null (non-hosted)", () => {
    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, null);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("emitSceneEnter swallows a ZodError when sceneId is empty — no fetch (non-hosted)", () => {
    // Empty sceneId triggers a ZodError in buildSceneEnterEvent.
    // The fire-and-forget boundary must swallow it; no fetch occurs in non-hosted.
    expect(() => {
      emitSceneEnter("", ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("emitSceneExit swallows a ZodError when dwellMs is negative — no fetch (non-hosted)", () => {
    // Negative dwellMs triggers a ZodError in buildSceneExitEvent.
    expect(() => {
      emitSceneExit(SCENE_ID, -1, ATTRIBUTION);
    }).not.toThrow();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// (5) Fire-and-forget — a rejected/4xx/timeout fetch never surfaces (AC-6.6-4)
//     Hosted runtime only: VITE_DEMO_HOSTED="true" (vi.stubEnv idiom from
//     config-loader-hosted.test.tsx lines ~93-99).
// ---------------------------------------------------------------------------

describe("fire-and-forget — fetch failures are swallowed (hosted runtime)", () => {
  const SCENE_ID = "scene-entity-portfolio";
  const ENTERED_AT = "2026-05-18T12:00:00.000Z";
  const DWELL_MS = 1200;
  const ATTRIBUTION = "acme-corp";

  beforeEach(() => {
    vi.stubEnv("VITE_DEMO_HOSTED", "true");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("emitSceneEnter does not throw when fetch rejects with a network error", () => {
    vi.mocked(fetch).mockRejectedValue(new Error("Network error"));

    // Must not throw synchronously
    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();
  });

  it("emitSceneExit does not throw when fetch rejects with a network error", () => {
    vi.mocked(fetch).mockRejectedValue(new Error("Network error"));

    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, ATTRIBUTION);
    }).not.toThrow();
  });

  it("emitSceneEnter does not throw when fetch returns a 4xx response", () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: "Bad Request" }), { status: 400 }),
    );

    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();
  });

  it("emitSceneExit does not throw when fetch returns a 4xx response", () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: "Bad Request" }), { status: 400 }),
    );

    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, ATTRIBUTION);
    }).not.toThrow();
  });

  it("emitSceneEnter does not throw when fetch simulates an AbortError (timeout)", async () => {
    const abortErr = new DOMException("The operation was aborted.", "AbortError");
    vi.mocked(fetch).mockRejectedValue(abortErr);

    // The emit is synchronous (fire-and-forget); the rejection is async.
    // We flush the microtask queue to ensure the .catch() has run.
    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();

    // Allow the async rejection to process — confirm no unhandled rejection.
    await Promise.resolve();
  });

  it("emitSceneExit does not throw when fetch simulates an AbortError (timeout)", async () => {
    const abortErr = new DOMException("The operation was aborted.", "AbortError");
    vi.mocked(fetch).mockRejectedValue(abortErr);

    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, ATTRIBUTION);
    }).not.toThrow();

    await Promise.resolve();
  });

  it("emitSceneEnter does not throw when attribution is null (tokenless session)", () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    expect(() => {
      emitSceneEnter(SCENE_ID, ENTERED_AT, null);
    }).not.toThrow();
  });

  it("emitSceneExit does not throw when attribution is null (tokenless session)", () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    expect(() => {
      emitSceneExit(SCENE_ID, DWELL_MS, null);
    }).not.toThrow();
  });

  it("emitSceneEnter swallows a ZodError when sceneId is empty (bad args)", () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    // Empty sceneId triggers a ZodError in buildSceneEnterEvent.
    // The fire-and-forget boundary must swallow it — no throw to caller.
    expect(() => {
      emitSceneEnter("", ENTERED_AT, ATTRIBUTION);
    }).not.toThrow();
  });

  it("emitSceneExit swallows a ZodError when dwellMs is negative (bad args)", () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    // Negative dwellMs triggers a ZodError in buildSceneExitEvent.
    expect(() => {
      emitSceneExit(SCENE_ID, -1, ATTRIBUTION);
    }).not.toThrow();
  });

  // Fix B hardening: body serialization hoisted before AbortController/timer.
  // The internal postEvents() now calls JSON.stringify(events) as its FIRST
  // statement (after the hosted guard) so a stringify throw propagates
  // synchronously before any timer is allocated. Since TelemetryEvent[] is
  // always serializable in practice, we verify the observable guarantee:
  // fetch is called with the pre-computed body string (not an in-place
  // JSON.stringify call inside the fetch options). We confirm fetch receives
  // a string body (not a raw object) and that the existing abort-signal/5s
  // contract is still in place.
  it("fetch is called with a string body (Fix B — body serialized before timer)", async () => {
    let capturedBody: unknown;
    vi.mocked(fetch).mockImplementation(((_url: RequestInfo | URL, init?: RequestInit) => {
      capturedBody = init?.body;
      return Promise.resolve(new Response(null, { status: 202 }));
    }) as typeof fetch);

    emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    await Promise.resolve(); // flush microtasks

    // The body must be a pre-serialized string, not a live object
    expect(typeof capturedBody).toBe("string");
    // Must be valid JSON
    expect(() => JSON.parse(capturedBody as string)).not.toThrow();
  });

  it("fetch is called with an AbortSignal (Fix B — timer/AbortController still in place)", async () => {
    let capturedSignal: unknown;
    vi.mocked(fetch).mockImplementation(((_url: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal;
      return Promise.resolve(new Response(null, { status: 202 }));
    }) as typeof fetch);

    emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    await Promise.resolve();

    expect(capturedSignal).toBeInstanceOf(AbortSignal);
  });

  it("fetch IS called with the validated event body (hosted runtime — transport active)", async () => {
    let capturedUrl: unknown;
    let capturedBody: unknown;
    vi.mocked(fetch).mockImplementation(((url: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = url;
      capturedBody = init?.body;
      return Promise.resolve(new Response(null, { status: 202 }));
    }) as typeof fetch);

    emitSceneEnter(SCENE_ID, ENTERED_AT, ATTRIBUTION);
    await Promise.resolve();

    expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
    expect(capturedUrl).toBe("/api/telemetry");
    // Body must be a JSON array containing a scene-enter event with correct fields.
    const parsed = JSON.parse(capturedBody as string) as unknown[];
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(1);
    const evt = parsed[0] as Record<string, unknown>;
    // The discriminant field in the wire contract is `kind` (contract.ts).
    expect(evt.kind).toBe("scene-enter");
    expect(evt.sceneId).toBe(SCENE_ID);
    expect(evt.attribution).toBe(ATTRIBUTION);
  });
});
