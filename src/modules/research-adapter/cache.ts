/**
 * research-adapter/cache.ts — thin per-(url, context, shape) in-memory cache.
 *
 * AC-4.2-4: a 2nd identical (url, context) call within the cache window returns
 * the cached ResearchInput with no new provider call (mocked call-count == 1 across
 * 2 identical calls).
 *
 * WD-W8-3: thin single-provider cache, NOT a provider-agnostic framework.
 * Pure / deterministic — no Date, random, or locale in the cache key.
 */

import type { ResearchInput } from "@/modules/research-input/index.js";

// ---------------------------------------------------------------------------
// Cache key
// ---------------------------------------------------------------------------

/**
 * Build a deterministic string cache key from the three dimensions.
 * Uses JSON.stringify for stable serialisation; no locale-dependent ops.
 */
export function buildCacheKey(
  prospectUrl: string,
  context: string | undefined,
  icpShapeHint: string | undefined,
): string {
  // Explicit ordering avoids key-order nondeterminism.
  return JSON.stringify([prospectUrl, context ?? "", icpShapeHint ?? ""]);
}

// ---------------------------------------------------------------------------
// Cache store
// ---------------------------------------------------------------------------

/**
 * SimpleCache — an in-process Map-backed cache with an optional TTL in ms.
 *
 * Thin by design (WD-W8-3): one Map, one get, one set, one clear.
 * No LRU, no persistence, no cross-request sharing beyond the singleton.
 */
export class SimpleCache {
  private readonly store = new Map<string, { value: ResearchInput; expiresAt: number }>();
  /** Default TTL: 30 minutes. */
  private readonly defaultTtlMs: number;

  constructor(ttlMs = 30 * 60 * 1000) {
    this.defaultTtlMs = ttlMs;
  }

  /**
   * Return the cached value for key if present and not expired, else undefined.
   *
   * Uses a monotonically-increasing clock substitute (Date.now) only for TTL
   * comparison, never in the cache key itself, preserving cache-key determinism.
   */
  get(key: string): ResearchInput | undefined {
    const entry = this.store.get(key);
    if (entry === undefined) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /** Store a value under key with the default TTL. */
  set(key: string, value: ResearchInput): void {
    this.store.set(key, { value, expiresAt: Date.now() + this.defaultTtlMs });
  }

  /** Evict all entries (useful in tests). */
  clear(): void {
    this.store.clear();
  }
}

/** Module-level singleton used by adapt(). Tests may call clear() between runs. */
export const moduleCache = new SimpleCache();
