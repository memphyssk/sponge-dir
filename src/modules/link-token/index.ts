/**
 * link-token — sole public barrel (single-own-surface discipline).
 *
 * Implements per-link token mint + verify for the Wave-14 Vercel token-gated
 * link sharing system (AC-6.3-1, AC-6.3-2, AC-6.3-4).
 *
 * SECURITY CONSTRAINTS (non-negotiable):
 *   - Edge Runtime only: NO node:crypto, NO fs, NO net. Web Crypto API throughout
 *     (crypto.subtle for HMAC; crypto.getRandomValues for CSPRNG entropy).
 *   - HMAC comparison is timing-safe: uses crypto.subtle.verify (constant-time
 *     by spec) — NOT a short-circuiting string/buffer equality.
 *   - DEMO_TOKEN_SECRET is NEVER read from env here. Both mint() and verify()
 *     receive `secret` as a parameter so the functions are pure and fully
 *     unit-testable without real env. The env read happens at the call site
 *     (S7 middleware.ts), which injects process.env.DEMO_TOKEN_SECRET.
 *   - The raw token and the secret are NEVER logged or echoed.
 *
 * Token format (URL-safe, opaque to callers):
 *   <slugB64url>.<randB64url>.<macB64url>
 *
 *   - slugB64url  : base64url-encoded slug (binds token to customer; extracted
 *                   by verify() so slug can be confirmed without out-of-band state)
 *   - randB64url  : base64url of 32 CSPRNG bytes = 256-bit entropy (≥128-bit AC-6.3-1)
 *   - macB64url   : base64url of HMAC-SHA256( slug + ":" + randB64url, secret )
 *                   Covers both slug and the random nonce; any tampering of slug,
 *                   nonce, or MAC fails verification. Cross-slug tokens fail because
 *                   HMAC includes the slug in the signed message.
 *
 * EXPORTS (this module's own API surface only):
 *   mint   — async; returns Promise<TokenString>
 *   verify — async; returns Promise<TokenVerifyResult>
 *
 * Cross-module re-exports: NONE (single-own-surface discipline).
 * Consumed by: S7 middleware.ts (Edge Runtime).
 *
 * WD-W14: zero network / LLM / SDK / node built-ins / console.log of secrets.
 */

import type { TokenMintInput, TokenString, TokenVerifyResult } from "./types.js";
import { TokenStringSchema } from "./types.js";

// ---------------------------------------------------------------------------
// Internal Web Crypto helpers (Edge-Runtime-safe; no node:crypto)
// ---------------------------------------------------------------------------

/** Encode raw bytes to base64url (URL-safe, no padding). */
function toBase64url(bytes: Uint8Array): string {
  // btoa requires a binary string; convert bytes → latin-1 chars first.
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] as number);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/** Decode base64url string to raw bytes. Returns null on invalid input. */
function fromBase64url(s: string): Uint8Array<ArrayBuffer> | null {
  try {
    // Re-add padding and convert from URL-safe alphabet.
    const padded = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - (padded.length % 4)) % 4;
    const b64 = padded + "=".repeat(pad);
    const binary = atob(b64);
    // Allocate an explicit ArrayBuffer so the Uint8Array's .buffer is
    // ArrayBuffer (not SharedArrayBuffer) — required by crypto.subtle APIs.
    const buf = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** Import a UTF-8 secret string as a CryptoKey for HMAC-SHA256. */
async function importSecret(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false, // not extractable
    ["sign", "verify"],
  );
}

/**
 * Compute HMAC-SHA256 over `message` bytes using the given CryptoKey.
 * Returns the raw MAC bytes (32 bytes = 256 bits).
 */
async function hmacSign(key: CryptoKey, message: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return new Uint8Array(sig);
}

/**
 * Constant-time verify: re-sign `message` and compare via crypto.subtle.verify.
 * crypto.subtle.verify is constant-time by Web Crypto spec — no short-circuit.
 * Returns true iff the provided `macBytes` match the expected MAC.
 */
async function hmacVerifyConstantTime(
  key: CryptoKey,
  message: string,
  macBytes: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  const encoder = new TextEncoder();
  return crypto.subtle.verify("HMAC", key, macBytes, encoder.encode(message));
}

// ---------------------------------------------------------------------------
// mint — AC-6.3-1
// ---------------------------------------------------------------------------

/**
 * mint — produce a new per-link token bound to the given slug.
 *
 * @param input  - TokenMintInput; must contain a non-empty `slug`.
 * @param secret - The HMAC secret (DEMO_TOKEN_SECRET from env at call site).
 *                 Injected as a parameter so the function is pure and testable
 *                 without touching process.env.
 * @returns      - A branded TokenString with ≥256-bit CSPRNG entropy in the
 *                 random component (32 bytes = 256 bits > required 128 bits).
 *
 * Token format: <slugB64url>.<randB64url>.<macB64url>
 * HMAC message: "<slug>:<randB64url>"
 *
 * AC-6.3-4: this function never logs the token or the secret.
 */
export async function mint(input: TokenMintInput, secret: string): Promise<TokenString> {
  const { slug } = input;

  // 32 bytes = 256 bits of CSPRNG entropy (satisfies AC-6.3-1 ≥128-bit requirement).
  const randBytes = new Uint8Array(32);
  crypto.getRandomValues(randBytes);
  const randB64url = toBase64url(randBytes);

  // Encode slug so it survives round-trip through the token string.
  const slugBytes = new TextEncoder().encode(slug);
  const slugB64url = toBase64url(slugBytes);

  // HMAC covers both the slug and the random nonce so both components are
  // cryptographically bound — tampering either invalidates the MAC.
  const hmacMessage = `${slug}:${randB64url}`;
  const key = await importSecret(secret);
  const macBytes = await hmacSign(key, hmacMessage);
  const macB64url = toBase64url(macBytes);

  const token = `${slugB64url}.${randB64url}.${macB64url}` as TokenString;
  return token;
}

// ---------------------------------------------------------------------------
// verify — AC-6.3-2
// ---------------------------------------------------------------------------

/**
 * verify — validate a token against the expected slug.
 *
 * @param rawToken - The raw token string from the HTTP layer (unvalidated).
 * @param slug     - The demo slug the caller expects this token to be bound to.
 * @param secret   - The HMAC secret (DEMO_TOKEN_SECRET from env at call site).
 *                   Injected as a parameter for pure, testable function.
 * @returns        - TokenVerifyResult discriminated union: {valid:true, slug} |
 *                   {valid:false, reason: TokenVerifyInvalidReason}.
 *                   NEVER throws — all error paths return the {valid:false} branch.
 *
 * Failure reasons (AC-6.3-2 exhaustive enumeration):
 *   "missing"    — rawToken is undefined / null / empty string.
 *   "malformed"  — rawToken fails TokenStringSchema or structural parse.
 *   "wrong-slug" — token is cryptographically valid but bound to a different slug.
 *   "tampered"   — HMAC verification failed (modified bytes or wrong secret).
 *
 * Timing safety: MAC comparison uses crypto.subtle.verify (constant-time).
 * AC-6.3-4: this function never logs the token or the secret.
 */
export async function verify(
  rawToken: string | undefined | null,
  slug: string,
  secret: string,
): Promise<TokenVerifyResult> {
  // --- "missing" branch ---
  if (rawToken === undefined || rawToken === null || rawToken === "") {
    return { valid: false, reason: "missing" };
  }

  // --- "malformed" branch (shape/length gate — before any crypto work) ---
  const shapeCheck = TokenStringSchema.safeParse(rawToken);
  if (!shapeCheck.success) {
    return { valid: false, reason: "malformed" };
  }

  // --- Structural parse: expect exactly 3 dot-separated parts ---
  const parts = rawToken.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "malformed" };
  }
  const [slugB64url, randB64url, macB64url] = parts as [string, string, string];

  // Decode slug from the token (present explicitly so verify is stateless).
  const slugBytes = fromBase64url(slugB64url);
  if (slugBytes === null) {
    return { valid: false, reason: "malformed" };
  }
  const tokenSlug = new TextDecoder().decode(slugBytes);

  // Decode MAC bytes (needed for constant-time compare).
  const macBytes = fromBase64url(macB64url);
  if (macBytes === null) {
    return { valid: false, reason: "malformed" };
  }

  // --- Constant-time HMAC verification (covers tampering and wrong secret) ---
  // Re-construct the signed message using the slug embedded in the token.
  // If the MAC doesn't match, the token is tampered or foreign.
  let macValid: boolean;
  try {
    const key = await importSecret(secret);
    const hmacMessage = `${tokenSlug}:${randB64url}`;
    macValid = await hmacVerifyConstantTime(key, hmacMessage, macBytes);
  } catch {
    // Unexpected crypto failure — treat as tampered (fail-closed).
    return { valid: false, reason: "tampered" };
  }

  if (!macValid) {
    return { valid: false, reason: "tampered" };
  }

  // --- "wrong-slug" branch: MAC is valid but for a different slug ---
  if (tokenSlug !== slug) {
    return { valid: false, reason: "wrong-slug" };
  }

  // --- Valid branch ---
  return { valid: true, slug: tokenSlug };
}
