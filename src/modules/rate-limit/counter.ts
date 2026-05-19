/**
 * rate-limit/counter.ts — coarse fixed-window per-token request counter.
 *
 * AC-6.5-2 [BOARD binding B2]: ONE coarse FIXED-WINDOW per-token counter.
 * Key shape: `rl:<tokenHash>:<window>`. Token over N requests per fixed window
 * W → CounterResult with allowed=false; under limit → allowed=true.
 *
 * AC-6.5-3 [B3]: live Vercel KV is NOT exercised here. Counter logic is pure
 * and unit-tested against a MOCK KvPort (deterministic).
 *
 * AC-6.5-5: FAIL-OPEN. If the KvPort throws/rejects (KV unavailable), this
 * module does NOT throw out — it returns allowed=true with kvError set. The
 * caller is responsible for logging kvError. No raw token appears in any key
 * or result field.
 *
 * DEV-W14-1 adapter-agnostic: this module NEVER imports @vercel/kv or any
 * concrete KV client. It operates over the injected KvPort interface. The
 * concrete adapter binding (@vercel/kv vs Upstash) is decided at S7/S10 and
 * this module is unaffected by that choice or by the @vercel/kv@3.0.0
 * deprecation, precisely because it never names the concrete client.
 *
 * Token hygiene: the raw token MUST NOT appear in KV keys or logs. Callers
 * MUST pass an already-hashed token id (see hashToken() below), or derive the
 * hash themselves using the same Web Crypto approach (edge-runtime-safe, V8
 * isolate, no node:crypto).
 *
 * Pure module. Zero network / LLM / SDK imports.
 */

// ---------------------------------------------------------------------------
// Config constants — AC-6.5-2 (N requests per W-second window)
// ---------------------------------------------------------------------------

/**
 * RATE_LIMIT_MAX_REQUESTS — max requests allowed per fixed window (N).
 * Adjust at deploy time via environment if needed; module default is
 * intentionally conservative for a sales-demo token-gated surface.
 */
export const RATE_LIMIT_MAX_REQUESTS = 100;

/**
 * RATE_LIMIT_WINDOW_SECONDS — fixed window duration in seconds (W).
 * Default: 3600 s (1 hour). The counter resets automatically when the KV
 * key expires; no manual rollover is required.
 */
export const RATE_LIMIT_WINDOW_SECONDS = 3600;

// ---------------------------------------------------------------------------
// KvPort — minimal injected interface (DEV-W14-1 adapter-agnostic)
// ---------------------------------------------------------------------------

/**
 * KvPort — the minimal interface this counter requires from a key-value store.
 *
 * Concrete adapters (Vercel KV, Upstash Redis, in-memory mock) implement this
 * interface independently. This module never imports any concrete client.
 *
 *   incr(key)         — atomically increment the integer stored at key by 1
 *                       and return the new value. If the key does not exist,
 *                       initialize it to 1 and return 1.
 *   expire(key, sec)  — set the key's TTL to `sec` seconds. Called only once
 *                       per window (when count === 1, i.e. first request in
 *                       a new window) to avoid resetting the TTL on every hit.
 */
export interface KvPort {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<void>;
}

// ---------------------------------------------------------------------------
// Types — CounterKey, CounterResult
// ---------------------------------------------------------------------------

/**
 * CounterKey — the opaque KV key used for a single token × window pair.
 *
 * Shape: `rl:<tokenHash>:<window>` where
 *   - tokenHash is a short hex derived from the token (Web Crypto SHA-256;
 *     first 16 hex chars are sufficient for collision resistance at this scale)
 *   - window is the integer quotient Math.floor(unixSeconds / W), giving a
 *     stable identifier for the current fixed window
 *
 * The raw token NEVER appears in this key.
 */
export type CounterKey = `rl:${string}:${number}`;

/**
 * CounterResult — typed result from incrementCounter().
 *
 * Discriminated on `allowed`:
 *   allowed=true  — request may proceed (count is within limit, or KV failed
 *                   and we are failing open per AC-6.5-5).
 *   allowed=false — request should be rejected (HTTP 429 at middleware layer).
 *
 * `count`    — the current window count after this request (0 if KV failed).
 * `kvError`  — present when KV threw; caller MUST log this; never swallowed.
 * `failOpen` — true when allowed=true was granted due to a KV failure (caller
 *              may emit a metric/alert on this field).
 */
export type CounterResult =
  | {
      readonly allowed: true;
      readonly count: number;
      readonly key: CounterKey;
      readonly kvError?: undefined;
      readonly failOpen?: undefined;
    }
  | {
      readonly allowed: false;
      readonly count: number;
      readonly key: CounterKey;
      readonly kvError?: undefined;
      readonly failOpen?: undefined;
    }
  | {
      /** Fail-open: KV was unavailable; request proceeds; caller must log kvError. */
      readonly allowed: true;
      readonly count: 0;
      readonly key: CounterKey;
      readonly kvError: unknown;
      readonly failOpen: true;
    };

// ---------------------------------------------------------------------------
// hashToken — Web Crypto SHA-256 (edge-runtime-safe, no node:crypto)
// ---------------------------------------------------------------------------

/**
 * hashToken — derive a short hex token id via Web Crypto SHA-256.
 *
 * Edge-runtime safe: uses only `crypto.subtle` (Web Crypto API), available in
 * V8 isolates (Vercel Edge, Cloudflare Workers). Does NOT import node:crypto.
 *
 * Returns the first 16 hex characters of the SHA-256 digest — 64 bits of
 * collision resistance, sufficient for rate-limiting at demo scale.
 *
 * Contract: callers who already hold a stable hashed token id (e.g. from the
 * S7 edge middleware token-verify step) MAY pass it directly to
 * incrementCounter() as `tokenHash` and skip this call, provided their hash
 * was produced by the same algorithm (SHA-256, first 16 hex chars).
 */
export async function hashToken(rawToken: string): Promise<string> {
  const encoded = new TextEncoder().encode(rawToken);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex.slice(0, 16);
}

// ---------------------------------------------------------------------------
// currentWindow — deterministic window index from wall-clock seconds
// ---------------------------------------------------------------------------

/**
 * currentWindow — returns the integer fixed-window index for a given Unix
 * timestamp in seconds.
 *
 * Exported so tests can supply a deterministic timestamp (no Date.now() inside
 * the counter itself — the caller injects `nowSeconds`).
 */
export function currentWindow(nowSeconds: number, windowSeconds: number): number {
  return Math.floor(nowSeconds / windowSeconds);
}

// ---------------------------------------------------------------------------
// buildKey — key construction (testable)
// ---------------------------------------------------------------------------

/**
 * buildKey — construct the rate-limit KV key from a token hash and window.
 *
 * Key shape: `rl:<tokenHash>:<window>` — AC-6.5-2.
 */
export function buildKey(tokenHash: string, window: number): CounterKey {
  return `rl:${tokenHash}:${window}`;
}

// ---------------------------------------------------------------------------
// incrementCounter — the core fixed-window counter (pure over KvPort)
// ---------------------------------------------------------------------------

/**
 * incrementCounter — FIXED-WINDOW per-token request counter.
 *
 * Algorithm:
 *   1. Compute the current window index (caller supplies nowSeconds for
 *      determinism; use Math.floor(Date.now() / 1000) at the call site).
 *   2. Build the KV key: `rl:<tokenHash>:<window>`.
 *   3. Call kv.incr(key) — atomically increment and get new count.
 *   4. If count === 1 (first hit in this window), call kv.expire(key, W) to
 *      set the TTL. This ensures the key expires automatically at window end.
 *      expire is NOT called on subsequent hits — avoids TTL sliding.
 *   5. If count > N → allowed=false (HTTP 429 signal to middleware).
 *   6. If kv throws at any step → FAIL-OPEN: allowed=true, kvError set.
 *
 * @param kv          — injected KvPort; no concrete client is imported here.
 * @param tokenHash   — hex hash of the token (NOT the raw token; see hashToken).
 * @param nowSeconds  — Unix timestamp in seconds at call time (injectable for tests).
 * @param maxRequests — override the N constant (default: RATE_LIMIT_MAX_REQUESTS).
 * @param windowSecs  — override the W constant (default: RATE_LIMIT_WINDOW_SECONDS).
 */
export async function incrementCounter(
  kv: KvPort,
  tokenHash: string,
  nowSeconds: number,
  maxRequests: number = RATE_LIMIT_MAX_REQUESTS,
  windowSecs: number = RATE_LIMIT_WINDOW_SECONDS,
): Promise<CounterResult> {
  const window = currentWindow(nowSeconds, windowSecs);
  const key = buildKey(tokenHash, window);

  let count: number;
  try {
    count = await kv.incr(key);
    // Set TTL only on the very first hit in this window. Subsequent hits must
    // NOT reset the TTL — that would convert fixed-window into sliding-window.
    if (count === 1) {
      await kv.expire(key, windowSecs);
    }
  } catch (kvError: unknown) {
    // AC-6.5-5 FAIL-OPEN: KV unavailable → pass through; surface error to caller.
    return { allowed: true, count: 0, key, kvError, failOpen: true };
  }

  if (count > maxRequests) {
    return { allowed: false, count, key };
  }

  return { allowed: true, count, key };
}
