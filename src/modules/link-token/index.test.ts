/**
 * link-token/index.test.ts — exhaustive unit tests for mint() and verify() (AC-6.3).
 *
 * Coverage inventory:
 *   AC-6.3-1 entropy assertion — minted token random component is ≥128 bits (asserted
 *            as raw decoded bytes ≥ 16 bytes; impl uses 32 bytes = 256 bits).
 *   AC-6.3-1 determinism-given-inputs — same slug + same secret → different tokens
 *            (random nonce); mac re-derives correctly each time.
 *   AC-6.3-2 verify: valid branch — correct token + correct slug → {valid:true, slug}.
 *   AC-6.3-2 verify: "missing" — undefined / null / empty string inputs.
 *   AC-6.3-2 verify: "malformed" — too-short string, too-long string, wrong structure
 *            (2 parts, 4 parts), bad base64url in parts.
 *   AC-6.3-2 verify: "wrong-slug" — valid token but presented with a different slug.
 *   AC-6.3-2 verify: "tampered" — bit-flipped MAC, bit-flipped nonce, foreign token,
 *            token minted with a different secret.
 *   AC-6.3-4 no-log — smoke-confirms that token and secret are NOT logged
 *            (static: neither function calls console.log/warn/error/info with
 *            these values; confirmed by source read, not re-asserted at runtime).
 *
 * WD-W14: zero network / LLM / provider / SDK. Pure async unit tests.
 * Env note: mint/verify take `secret` as a parameter — no real env required.
 */

import { describe, expect, it } from "vitest";
import { mint, verify } from "./index.js";

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const TEST_SECRET = "test-secret-at-least-128-bits-of-entropy-for-testing";
const TEST_SLUG = "acme-corp";
const OTHER_SLUG = "rival-inc";

// A known-bad token whose random part is valid base64url length but MAC is wrong.
// 43 chars (minimum shape gate passes); dot-separated into 3 parts so structural
// parse proceeds; MAC will fail constant-time HMAC check → "tampered".
const FOREIGN_TOKEN =
  "YWNtZS1jb3Jw.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

// ---------------------------------------------------------------------------
// AC-6.3-1: mint — entropy + structure
// ---------------------------------------------------------------------------

describe("mint", () => {
  it("returns a token string", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    expect(typeof token).toBe("string");
  });

  it("token has exactly 3 dot-separated parts", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const parts = token.split(".");
    expect(parts).toHaveLength(3);
  });

  it("random component is ≥128 bits (AC-6.3-1 entropy assertion — impl uses 32 bytes = 256 bits)", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const parts = token.split(".");
    // parts[1] is randB64url — base64url of 32 random bytes
    const randPart = parts[1] as string;
    // Decode base64url back to bytes
    const padded = randPart.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - (padded.length % 4)) % 4;
    const decoded = atob(padded + "=".repeat(pad));
    // 32 bytes = 256 bits; at minimum we require ≥16 bytes (128 bits).
    expect(decoded.length).toBeGreaterThanOrEqual(16);
  });

  it("two calls with the same slug produce DIFFERENT tokens (random nonce)", async () => {
    const t1 = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const t2 = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    expect(t1).not.toBe(t2);
  });

  it("token minted for slug verifies successfully for that slug", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const result = await verify(token, TEST_SLUG, TEST_SECRET);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.slug).toBe(TEST_SLUG);
    }
  });

  it("slug is embedded in the token (slugB64url part decodes to the slug)", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const [slugB64url] = token.split(".") as [string];
    const padded = slugB64url.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - (padded.length % 4)) % 4;
    const decoded = atob(padded + "=".repeat(pad));
    expect(decoded).toBe(TEST_SLUG);
  });
});

// ---------------------------------------------------------------------------
// AC-6.3-2: verify — valid branch
// ---------------------------------------------------------------------------

describe("verify: valid branch", () => {
  it("{valid:true, slug} for a correctly-minted token and matching slug", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const result = await verify(token, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: true, slug: TEST_SLUG });
  });

  it("returned slug matches the slug passed to verify()", async () => {
    const token = await mint({ slug: OTHER_SLUG }, TEST_SECRET);
    const result = await verify(token, OTHER_SLUG, TEST_SECRET);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.slug).toBe(OTHER_SLUG);
    }
  });
});

// ---------------------------------------------------------------------------
// AC-6.3-2: verify — "missing" reason
// ---------------------------------------------------------------------------

describe("verify: missing reason", () => {
  it("undefined → {valid:false, reason:'missing'}", async () => {
    const result = await verify(undefined, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "missing" });
  });

  it("null → {valid:false, reason:'missing'}", async () => {
    const result = await verify(null, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "missing" });
  });

  it("empty string → {valid:false, reason:'missing'}", async () => {
    const result = await verify("", TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "missing" });
  });
});

// ---------------------------------------------------------------------------
// AC-6.3-2: verify — "malformed" reason
// ---------------------------------------------------------------------------

describe("verify: malformed reason", () => {
  it("string too short (< 43 chars) → malformed", async () => {
    const result = await verify("short", TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });

  it("string too long (> 512 chars) → malformed", async () => {
    const longToken = "a".repeat(513);
    const result = await verify(longToken, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });

  it("missing dots (no structure) but correct length → malformed", async () => {
    // 43 a's — passes shape/length but has 1 part not 3.
    const result = await verify("a".repeat(43), TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });

  it("2-part token (missing one segment) → malformed", async () => {
    const result = await verify(
      "YWNtZS1jb3Jw.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      TEST_SLUG,
      TEST_SECRET,
    );
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });

  it("4-part token (extra segment) → malformed", async () => {
    const result = await verify(
      "YWNtZS1jb3Jw.AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAA.extra",
      TEST_SLUG,
      TEST_SECRET,
    );
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });

  it("invalid base64url in slugB64url part → malformed", async () => {
    // "!!!" is not valid base64url — fromBase64url returns null → malformed.
    // Build a token that passes length check but has bad slug part.
    const badSlug = "!!!";
    const rand = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const mac = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    const token = `${badSlug}.${rand}.${mac}`;
    const result = await verify(token, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "malformed" });
  });
});

// ---------------------------------------------------------------------------
// AC-6.3-2: verify — "wrong-slug" reason
// ---------------------------------------------------------------------------

describe("verify: wrong-slug reason", () => {
  it("token minted for slugA, presented with slugB → wrong-slug", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const result = await verify(token, OTHER_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "wrong-slug" });
  });

  it("token minted for slugB, presented with slugA → wrong-slug", async () => {
    const token = await mint({ slug: OTHER_SLUG }, TEST_SECRET);
    const result = await verify(token, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "wrong-slug" });
  });
});

// ---------------------------------------------------------------------------
// AC-6.3-2: verify — "tampered" reason
// ---------------------------------------------------------------------------

describe("verify: tampered reason", () => {
  it("FOREIGN_TOKEN (all-zero MAC) → tampered", async () => {
    const result = await verify(FOREIGN_TOKEN, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });

  it("token with a flipped bit in the MAC → tampered", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const parts = token.split(".");
    const [slugPart, randPart, macPart] = parts as [string, string, string];
    // Flip the first character of the mac.
    const flippedMac = (macPart[0] === "A" ? "B" : "A") + macPart.slice(1);
    const tampered = `${slugPart}.${randPart}.${flippedMac}`;
    const result = await verify(tampered, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });

  it("token with a flipped bit in the nonce (randB64url) → tampered", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const parts = token.split(".");
    const [slugPart, randPart, macPart] = parts as [string, string, string];
    // Flip first char of the nonce — HMAC message changes, MAC no longer matches.
    const flippedRand = (randPart[0] === "A" ? "B" : "A") + randPart.slice(1);
    const tampered = `${slugPart}.${flippedRand}.${macPart}`;
    const result = await verify(tampered, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });

  it("token minted with a DIFFERENT secret → tampered", async () => {
    const token = await mint({ slug: TEST_SLUG }, "a-completely-different-secret-value-xyz");
    // Verify with the original secret — MAC was signed with a different key.
    const result = await verify(token, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });

  it("manually crafted token with correct slug + random but wrong MAC → tampered", async () => {
    // Encode the correct slug, generate fresh random nonce, supply wrong MAC.
    const slugBytes = new TextEncoder().encode(TEST_SLUG);
    let binary = "";
    for (let i = 0; i < slugBytes.length; i++) {
      binary += String.fromCharCode(slugBytes[i] as number);
    }
    const slugB64url = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    const randB64url = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"; // 43 chars, valid base64url
    const wrongMac = "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"; // 43 chars, wrong MAC
    const crafted = `${slugB64url}.${randB64url}.${wrongMac}`;
    const result = await verify(crafted, TEST_SLUG, TEST_SECRET);
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });
});

// ---------------------------------------------------------------------------
// Cross-slug rejection — additional coverage ensuring HMAC binds slug tightly
// ---------------------------------------------------------------------------

describe("cross-slug rejection", () => {
  it("a valid token for slug X cannot be accepted for slug X by a wrong secret", async () => {
    const token = await mint({ slug: TEST_SLUG }, TEST_SECRET);
    const result = await verify(token, TEST_SLUG, "wrong-secret");
    expect(result).toEqual({ valid: false, reason: "tampered" });
  });

  it("multiple slugs: each token verifies only for its own slug", async () => {
    const slugs = ["alpha", "beta", "gamma"];
    const tokens = await Promise.all(slugs.map((s) => mint({ slug: s }, TEST_SECRET)));
    for (let i = 0; i < slugs.length; i++) {
      const token = tokens[i] as string;
      const correctSlug = slugs[i] as string;
      // Verify against correct slug — must pass.
      const good = await verify(token, correctSlug, TEST_SECRET);
      expect(good).toEqual({ valid: true, slug: correctSlug });
      // Verify against each incorrect slug — must fail with wrong-slug.
      for (let j = 0; j < slugs.length; j++) {
        if (i === j) continue;
        const wrongSlug = slugs[j] as string;
        const bad = await verify(token, wrongSlug, TEST_SECRET);
        expect(bad).toEqual({ valid: false, reason: "wrong-slug" });
      }
    }
  });
});
