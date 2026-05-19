/**
 * rate-limit/counter.test.ts — deterministic unit tests for the fixed-window
 * per-token counter (AC-6.5-2, AC-6.5-3, AC-6.5-5).
 *
 * All tests use a MOCK KvPort — no live KV, no network, no Date.now().
 * The mock gives full control over incr() return values and error injection.
 *
 * Test inventory:
 *   1. Under-limit → allowed=true
 *   2. At-limit (count === N) → allowed=true (boundary: N is still allowed)
 *   3. Over-limit (count === N+1) → allowed=false (HTTP 429 signal)
 *   4. Window rollover → new key, counter resets to 1 → allowed=true
 *   5. KvPort incr() throws → FAIL-OPEN: allowed=true, kvError set, not thrown
 *   6. KvPort expire() throws → FAIL-OPEN: allowed=true, kvError set, not thrown
 *   7. Key-shape assertion: `rl:<hash>:<window>`
 *   8. N and W config constants are honored (injectable overrides)
 *   9. expire() called only on first hit (count===1), not on subsequent hits
 *  10. hashToken() is Web-Crypto-based and never echoes the raw token
 *  11. buildKey() + currentWindow() unit tests
 */

import { describe, expect, it, vi } from "vitest";

import type { CounterResult, KvPort } from "./counter.js";
import {
  buildKey,
  currentWindow,
  hashToken,
  incrementCounter,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_SECONDS,
} from "./counter.js";

// ---------------------------------------------------------------------------
// Mock KvPort factory
// ---------------------------------------------------------------------------

/**
 * makeMockKv — construct a mock KvPort with injectable behavior.
 *
 * `incrValues`: queue of values returned by sequential incr() calls.
 *   Each call pops the front. If the queue is exhausted, throws an error.
 * `incrError`:  if set, incr() throws this value (simulates KV failure).
 * `expireError`: if set, expire() throws this value.
 * `expireCalls`: captures all (key, seconds) pairs passed to expire().
 */
function makeMockKv(opts: {
  incrValues?: number[];
  incrError?: unknown;
  expireError?: unknown;
}): KvPort & { expireCalls: Array<{ key: string; seconds: number }> } {
  const queue = [...(opts.incrValues ?? [])];
  const expireCalls: Array<{ key: string; seconds: number }> = [];

  return {
    expireCalls,
    incr: vi.fn(async (_key: string): Promise<number> => {
      if (opts.incrError !== undefined) throw opts.incrError;
      const val = queue.shift();
      if (val === undefined) throw new Error("MockKv: incr queue exhausted");
      return val;
    }),
    expire: vi.fn(async (key: string, seconds: number): Promise<void> => {
      if (opts.expireError !== undefined) throw opts.expireError;
      expireCalls.push({ key, seconds });
    }),
  };
}

// Deterministic test constants
const TEST_HASH = "abcd1234ef567890";
const TEST_NOW_SECONDS = 1_716_000_000; // arbitrary fixed Unix timestamp
// TEST_WINDOW is not used directly in tests — window index is verified per-case.
const TEST_N = 10; // small N for fast tests
const TEST_W = 60; // small W for fast tests

// ---------------------------------------------------------------------------
// 1. Under-limit → allowed=true
// ---------------------------------------------------------------------------

describe("under-limit", () => {
  it("returns allowed=true when count < N", async () => {
    const kv = makeMockKv({ incrValues: [5] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(true);
    expect(result.count).toBe(5);
    expect(result.kvError).toBeUndefined();
    expect(result.failOpen).toBeUndefined();
  });

  it("returns allowed=true when count === 1 (first hit in window)", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(true);
    expect(result.count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 2. At-limit (count === N) → allowed=true (inclusive upper boundary)
// ---------------------------------------------------------------------------

describe("at-limit boundary", () => {
  it("returns allowed=true when count === N (N-th request is still allowed)", async () => {
    const kv = makeMockKv({ incrValues: [TEST_N] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(true);
    expect(result.count).toBe(TEST_N);
  });
});

// ---------------------------------------------------------------------------
// 3. Over-limit (count > N) → allowed=false (HTTP 429 signal)
// ---------------------------------------------------------------------------

describe("over-limit", () => {
  it("returns allowed=false when count === N+1", async () => {
    const kv = makeMockKv({ incrValues: [TEST_N + 1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(false);
    expect(result.count).toBe(TEST_N + 1);
    expect(result.kvError).toBeUndefined();
    expect(result.failOpen).toBeUndefined();
  });

  it("returns allowed=false when count is well over N", async () => {
    const kv = makeMockKv({ incrValues: [TEST_N + 50] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(false);
    expect(result.count).toBe(TEST_N + 50);
  });
});

// ---------------------------------------------------------------------------
// 4. Window rollover → new key, counter resets → allowed=true
// ---------------------------------------------------------------------------

describe("window rollover", () => {
  it("uses a different key for a different window and resets to count=1", async () => {
    const window1Now = TEST_NOW_SECONDS;
    const window2Now = TEST_NOW_SECONDS + TEST_W; // advance by one full window

    const kv1 = makeMockKv({ incrValues: [TEST_N + 1] }); // old window is over-limit
    const kv2 = makeMockKv({ incrValues: [1] }); // new window resets

    const result1 = await incrementCounter(kv1, TEST_HASH, window1Now, TEST_N, TEST_W);
    const result2 = await incrementCounter(kv2, TEST_HASH, window2Now, TEST_N, TEST_W);

    expect(result1.allowed).toBe(false);
    expect(result1.count).toBe(TEST_N + 1);

    expect(result2.allowed).toBe(true);
    expect(result2.count).toBe(1);

    // The two keys must differ (different window index)
    expect(result1.key).not.toBe(result2.key);
  });

  it("key encodes the new window index correctly after rollover", async () => {
    const window2Now = TEST_NOW_SECONDS + TEST_W;
    const expectedWindow = Math.floor(window2Now / TEST_W);
    const kv = makeMockKv({ incrValues: [1] });

    const result = await incrementCounter(kv, TEST_HASH, window2Now, TEST_N, TEST_W);
    expect(result.key).toBe(`rl:${TEST_HASH}:${expectedWindow}`);
  });
});

// ---------------------------------------------------------------------------
// 5. KvPort incr() throws → FAIL-OPEN
// ---------------------------------------------------------------------------

describe("fail-open — incr() throws", () => {
  it("returns allowed=true when incr() throws (fail-open, AC-6.5-5)", async () => {
    const kvError = new Error("Redis connection refused");
    const kv = makeMockKv({ incrError: kvError });

    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(true);
    expect(result.failOpen).toBe(true);
    expect(result.count).toBe(0);
  });

  it("kvError is the thrown value (not swallowed, not re-thrown)", async () => {
    const kvError = new Error("Redis connection refused");
    const kv = makeMockKv({ incrError: kvError });

    // Must not throw
    let result: CounterResult;
    await expect(
      (async () => {
        result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
      })(),
    ).resolves.toBeUndefined();

    result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.kvError).toBe(kvError);
  });

  it("does NOT throw when KV is unavailable (caller sees a resolved promise)", async () => {
    const kv = makeMockKv({ incrError: new Error("timeout") });
    await expect(
      incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W),
    ).resolves.toMatchObject({ allowed: true, failOpen: true });
  });
});

// ---------------------------------------------------------------------------
// 6. KvPort expire() throws → FAIL-OPEN (first-hit path)
// ---------------------------------------------------------------------------

describe("fail-open — expire() throws on first hit", () => {
  it("returns allowed=true + kvError when expire() throws (AC-6.5-5)", async () => {
    const expireError = new Error("expire failed");
    // incr returns 1 (first hit), then expire throws
    const kv = makeMockKv({ incrValues: [1], expireError });

    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.allowed).toBe(true);
    expect(result.failOpen).toBe(true);
    expect(result.kvError).toBe(expireError);
  });
});

// ---------------------------------------------------------------------------
// 7. Key-shape assertion: `rl:<hash>:<window>`
// ---------------------------------------------------------------------------

describe("key shape", () => {
  it("key matches the shape rl:<tokenHash>:<window>", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.key).toMatch(/^rl:[a-f0-9]+:\d+$/);
  });

  it("key contains the tokenHash verbatim", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.key).toContain(TEST_HASH);
  });

  it("key starts with 'rl:' prefix", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(result.key.startsWith("rl:")).toBe(true);
  });

  it("buildKey() produces correct shape", () => {
    expect(buildKey("abc123", 42)).toBe("rl:abc123:42");
  });

  it("key is passed to incr() and (on count===1) expire()", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(kv.incr).toHaveBeenCalledWith(result.key);
    expect(kv.expire).toHaveBeenCalledWith(result.key, TEST_W);
  });
});

// ---------------------------------------------------------------------------
// 8. N and W config constants are honored
// ---------------------------------------------------------------------------

describe("config constants", () => {
  it("RATE_LIMIT_MAX_REQUESTS is a positive integer", () => {
    expect(Number.isInteger(RATE_LIMIT_MAX_REQUESTS)).toBe(true);
    expect(RATE_LIMIT_MAX_REQUESTS).toBeGreaterThan(0);
  });

  it("RATE_LIMIT_WINDOW_SECONDS is a positive integer", () => {
    expect(Number.isInteger(RATE_LIMIT_WINDOW_SECONDS)).toBe(true);
    expect(RATE_LIMIT_WINDOW_SECONDS).toBeGreaterThan(0);
  });

  it("custom N is respected — over custom limit returns allowed=false", async () => {
    const customN = 3;
    const kv = makeMockKv({ incrValues: [4] }); // count=4 > N=3
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, customN, TEST_W);
    expect(result.allowed).toBe(false);
  });

  it("custom N is respected — at custom limit returns allowed=true", async () => {
    const customN = 3;
    const kv = makeMockKv({ incrValues: [3] }); // count=3 === N=3
    const result = await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, customN, TEST_W);
    expect(result.allowed).toBe(true);
  });

  it("custom W produces the expected window index", () => {
    const customW = 300; // 5-minute windows
    const nowSecs = 1_716_000_150; // 150s into a 300s window
    const win = currentWindow(nowSecs, customW);
    expect(win).toBe(Math.floor(1_716_000_150 / 300));
  });
});

// ---------------------------------------------------------------------------
// 9. expire() called only on first hit (count===1)
// ---------------------------------------------------------------------------

describe("expire TTL discipline", () => {
  it("expire() is called exactly once when count===1 (first hit)", async () => {
    const kv = makeMockKv({ incrValues: [1] });
    await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(kv.expire).toHaveBeenCalledTimes(1);
    expect(kv.expireCalls).toHaveLength(1);
    expect(kv.expireCalls[0]?.seconds).toBe(TEST_W);
  });

  it("expire() is NOT called when count > 1 (avoids sliding-window conversion)", async () => {
    const kv = makeMockKv({ incrValues: [5] }); // not the first hit
    await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, TEST_W);
    expect(kv.expire).not.toHaveBeenCalled();
  });

  it("expire() passes the window seconds (W) as TTL", async () => {
    const customW = 1800;
    const kv = makeMockKv({ incrValues: [1] });
    await incrementCounter(kv, TEST_HASH, TEST_NOW_SECONDS, TEST_N, customW);
    expect(kv.expireCalls[0]?.seconds).toBe(customW);
  });
});

// ---------------------------------------------------------------------------
// 10. hashToken() — Web Crypto, no raw token echo
// ---------------------------------------------------------------------------

describe("hashToken()", () => {
  it("returns a hex string", async () => {
    const hash = await hashToken("test-token-value");
    expect(/^[0-9a-f]+$/.test(hash)).toBe(true);
  });

  it("returns exactly 16 hex chars", async () => {
    const hash = await hashToken("test-token-value");
    expect(hash).toHaveLength(16);
  });

  it("different tokens produce different hashes", async () => {
    const h1 = await hashToken("token-alpha");
    const h2 = await hashToken("token-beta");
    expect(h1).not.toBe(h2);
  });

  it("same token always produces the same hash (deterministic)", async () => {
    const token = "stable-token-xyz";
    const h1 = await hashToken(token);
    const h2 = await hashToken(token);
    expect(h1).toBe(h2);
  });

  it("hash does NOT contain the raw token string", async () => {
    const rawToken = "super-secret-token-123";
    const hash = await hashToken(rawToken);
    expect(hash).not.toContain(rawToken);
    expect(hash).not.toContain("super-secret");
  });
});

// ---------------------------------------------------------------------------
// 11. buildKey() + currentWindow() unit tests
// ---------------------------------------------------------------------------

describe("buildKey()", () => {
  it("produces rl:<hash>:<window>", () => {
    expect(buildKey("deadbeef12345678", 100)).toBe("rl:deadbeef12345678:100");
  });

  it("window 0 is valid", () => {
    expect(buildKey("aaaa", 0)).toBe("rl:aaaa:0");
  });
});

describe("currentWindow()", () => {
  it("returns Math.floor(nowSeconds / windowSeconds)", () => {
    expect(currentWindow(7200, 3600)).toBe(2);
    expect(currentWindow(7201, 3600)).toBe(2);
    expect(currentWindow(3599, 3600)).toBe(0);
    expect(currentWindow(3600, 3600)).toBe(1);
  });

  it("consecutive timestamps within the same window return the same index", () => {
    const w = currentWindow(TEST_NOW_SECONDS, RATE_LIMIT_WINDOW_SECONDS);
    const wNext = currentWindow(TEST_NOW_SECONDS + 1, RATE_LIMIT_WINDOW_SECONDS);
    // If both are in the same window they must match; if they straddle a
    // boundary they will differ — both behaviours are correct; we just assert
    // they are integers and consistent with Math.floor.
    expect(w).toBe(Math.floor(TEST_NOW_SECONDS / RATE_LIMIT_WINDOW_SECONDS));
    expect(wNext).toBe(Math.floor((TEST_NOW_SECONDS + 1) / RATE_LIMIT_WINDOW_SECONDS));
  });

  it("advances by 1 per W seconds", () => {
    const base = TEST_NOW_SECONDS - (TEST_NOW_SECONDS % TEST_W); // align to window start
    const w0 = currentWindow(base, TEST_W);
    const w1 = currentWindow(base + TEST_W, TEST_W);
    expect(w1).toBe(w0 + 1);
  });
});
