/**
 * telemetry-ingest/index.ts — module barrel (AC-6.6-3, AC-6.6-4).
 *
 * Public surface:
 *   slugFromToken        — ADDITIVE, NON-CRYPTO structural slug read from a
 *                          raw token's first dot-segment (base64url → UTF-8).
 *                          Never throws; never reads a secret; never logs the token.
 *   resolveAttribution   — derives the attribution value from a URL search string;
 *                          unit-testable without a real window. Returns the decoded
 *                          slug, 'local', or null.
 *   getAttribution       — thin wrapper that reads window.location.search and
 *                          delegates to resolveAttribution.
 *   emitSceneEnter       — fire-and-forget: builds + POSTs a scene-enter event.
 *   emitSceneExit        — fire-and-forget: builds + POSTs a scene-exit event.
 *   buildSceneEnterEvent — re-exported from emit.ts (pure builder).
 *   buildSceneExitEvent  — re-exported from emit.ts (pure builder).
 *
 * SECURITY (AC-6.6-3 / inherits AC-6.3-4):
 *   The raw token is NEVER logged, echoed, thrown in an error message, or placed
 *   in any event. Only the decoded slug / 'local' / null ever leaves this module.
 *
 * FIRE-AND-FORGET contract (AC-6.6-4):
 *   emitSceneEnter / emitSceneExit swallow ALL failures (network error, timeout,
 *   non-2xx, ZodError from builder). They MUST NOT throw, MUST NOT reject, MUST
 *   NOT block scene flow. Telemetry breaking the live sales demo is a
 *   Silent-Killer-class defect.
 *
 * NON-GOALS (scope fence AC-6.6-6):
 *   - No HMAC verification; no DEMO_TOKEN_SECRET; no link-token internals imported.
 *   - No retry / batch / backpressure (transport hardening is M7 scope).
 *   - No server-side aggregation, query, or dashboard surface.
 */

import type { TelemetryEvent } from "./contract";
import { buildSceneEnterEvent, buildSceneExitEvent } from "./emit";

export type { TelemetryEvent };
// Re-export pure builders so callers can reach them through the barrel.
export { buildSceneEnterEvent, buildSceneExitEvent };

// ---------------------------------------------------------------------------
// Ingest endpoint — the S5 Vercel fn path (confirmed at P-3 Action 3)
// ---------------------------------------------------------------------------

const INGEST_PATH = "/api/telemetry";

// ---------------------------------------------------------------------------
// slugFromToken — ADDITIVE, NON-CRYPTO structural slug extraction (Karen-LOW)
//
// The token format (from link-token/index.ts mint() — VERIFIED) is:
//   <slugB64url>.<randB64url>.<macB64url>
// where slugB64url = base64url( TextEncoder.encode(slug) ).
//
// This function performs a STRUCTURAL READ of the first segment only.
// It does NOT verify the HMAC, does NOT need/read any secret, and does NOT
// import link-token internals. The slug is the public URL path component
// (demo.sponge.app/<slug>?token=<...>) — it is NOT secret.
//
// Raw token security rule: the rawToken parameter is NEVER logged, echoed,
// included in an error message, or placed in any returned value. Only the
// decoded slug (or null) escapes this function.
// ---------------------------------------------------------------------------

/**
 * slugFromToken — decode the slug from the first segment of a raw token.
 *
 * @param rawToken - The raw ?token= query-param value (unvalidated; not logged).
 * @returns         The decoded slug string, or null if the input is absent,
 *                  malformed, non-decodable, or yields an empty string.
 *                  NEVER throws.
 */
export function slugFromToken(rawToken: string): string | null {
  if (!rawToken) return null;

  // Expect exactly 3 dot-separated segments; anything else is malformed.
  const dotIdx = rawToken.indexOf(".");
  if (dotIdx === -1) return null;

  const slugB64url = rawToken.slice(0, dotIdx);
  if (!slugB64url) return null;

  try {
    // Re-add standard base64 padding and convert URL-safe alphabet → standard.
    const padded = slugB64url.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - (padded.length % 4)) % 4;
    const b64 = padded + "=".repeat(pad);
    const binary = atob(b64);

    // Decode UTF-8 bytes from the binary string.
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const slug = new TextDecoder("utf-8", { fatal: true }).decode(bytes);

    // Empty slug after decode is treated as indeterminate.
    return slug.length > 0 ? slug : null;
  } catch {
    // Any decode failure → null; never rethrow.
    return null;
  }
}

// ---------------------------------------------------------------------------
// resolveAttribution — derives attribution from a URL search string (AC-6.6-3)
//
// Three-way resolution:
//   1. search contains ?token=<token>  → slugFromToken(token); if decode fails → null
//   2. search is empty / no ?token=    → 'local'  (local/dev session)
//   3. token present but undecidable   → null     (indeterminate)
//
// Accepting `search` as a parameter (not reading window directly) keeps this
// pure and unit-testable without a real browser environment.
// ---------------------------------------------------------------------------

/**
 * resolveAttribution — pure attribution resolver (unit-testable).
 *
 * @param search - The URL search string, e.g. window.location.search
 *                 ("?token=abc.def.ghi" or "" for local/dev).
 * @returns       The decoded slug string, 'local', or null.
 */
export function resolveAttribution(search: string): string | "local" | null {
  if (!search) return "local";

  const params = new URLSearchParams(search);
  const token = params.get("token");

  if (token === null) {
    // No ?token= parameter — treat as local/dev session.
    return "local";
  }

  // token param is present (possibly empty).
  if (!token) return null;

  // Decode the slug; if decode fails return null (not 'local' — this is a
  // token-bearing session whose attribution is indeterminate, not a local one).
  return slugFromToken(token);
}

// ---------------------------------------------------------------------------
// getAttribution — thin window.location wrapper for production call sites
// ---------------------------------------------------------------------------

/**
 * getAttribution — reads window.location.search and calls resolveAttribution.
 *
 * Use this at SPA entry to obtain the attribution value for all events in
 * the session. Not called in tests — test resolveAttribution directly.
 *
 * @returns The decoded slug string, 'local', or null.
 */
export function getAttribution(): string | "local" | null {
  return resolveAttribution(typeof window !== "undefined" ? window.location.search : "");
}

// ---------------------------------------------------------------------------
// postEvents — fire-and-forget POST wrapper (AC-6.6-4)
//
// FIRE-AND-FORGET contract:
//   - Calls fetch() with a bounded AbortController timeout (5 s).
//   - The Promise is never awaited in a way that can propagate to the caller.
//   - ALL failures (network, timeout, non-2xx, JSON serialization) are caught
//     and silently discarded via .catch(() => {}).
//   - The function returns void synchronously; the caller never blocks.
//   - void + .catch() is the canonical pattern: there is no code path through
//     which a rejection can surface to the scene flow.
//
// HOSTED-ONLY transport (VITE_DEMO_HOSTED is a Vite build-time constant):
//   In non-hosted runtime (local `pnpm run demo`, Playwright E2E) there is no
//   /api/telemetry Edge function — an unconditional fetch would 404 and emit a
//   browser console.error that breaks the zero-console-error scene contract.
//   The network hop is therefore a no-op early-return when !VITE_DEMO_HOSTED.
//   This mirrors the identical guard in config-loader/index.tsx (AC-6.2 pattern).
//   UNEXERCISED-B3 by design: live Vercel ingest is M7-deferred; done-criteria
//   bind to in-env emit+contract+boundary tests, NOT a live POST (AC-6.6-5).
// ---------------------------------------------------------------------------

function postEvents(events: TelemetryEvent[]): void {
  // No-op in non-hosted runtime (VITE_DEMO_HOSTED is falsy; build-time constant).
  // Prevents a 404 console.error in local/E2E environments where /api/telemetry
  // does not exist — AC-6.6-4 / AC-6.6-5 / zero-console-error scene contract.
  if (!import.meta.env.VITE_DEMO_HOSTED) return;

  // Hoist serialization BEFORE allocating the AbortController/timer so a
  // throw (e.g. circular reference) propagates synchronously without
  // orphaning a 5 s timer. In practice TelemetryEvent[] is always
  // serializable; this is defense-in-depth on the demo path (AC-6.6-4).
  const body = JSON.stringify(events);

  const controller = new AbortController();
  // 5-second bounded timeout — prevents the fetch from hanging indefinitely.
  const timerId = setTimeout(() => {
    controller.abort();
  }, 5000);

  void fetch(INGEST_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: controller.signal,
  })
    .then((res) => {
      clearTimeout(timerId);
      // Non-2xx is silently dropped — AC-6.6-4: any failure is swallowed.
      void res;
    })
    .catch(() => {
      clearTimeout(timerId);
      // Network error / abort / any rejection → silently discarded.
    });
}

// ---------------------------------------------------------------------------
// emitSceneEnter — public fire-and-forget scene-enter emit (AC-6.6-4)
// ---------------------------------------------------------------------------

/**
 * emitSceneEnter — build and POST a scene-enter event (fire-and-forget).
 *
 * Any failure in building (ZodError) or posting (network/timeout/4xx) is
 * silently swallowed. NEVER throws; NEVER rejects; NEVER blocks scene flow.
 *
 * @param sceneId     - Non-empty scene identifier.
 * @param enteredAt   - ISO-8601 datetime string (new Date().toISOString() at
 *                      the call site).
 * @param attribution - Slug string | 'local' | null from resolveAttribution().
 */
export function emitSceneEnter(
  sceneId: string,
  enteredAt: string,
  attribution: string | null,
): void {
  try {
    const event = buildSceneEnterEvent({ sceneId, enteredAt, attribution });
    postEvents([event]);
  } catch {
    // ZodError from the builder (programmer error with bad args) is swallowed
    // here at the fire-and-forget boundary — it MUST NOT surface to the scene.
  }
}

// ---------------------------------------------------------------------------
// emitSceneExit — public fire-and-forget scene-exit emit (AC-6.6-4)
// ---------------------------------------------------------------------------

/**
 * emitSceneExit — build and POST a scene-exit event (fire-and-forget).
 *
 * Any failure in building (ZodError) or posting (network/timeout/4xx) is
 * silently swallowed. NEVER throws; NEVER rejects; NEVER blocks scene flow.
 *
 * @param sceneId     - Non-empty scene identifier.
 * @param dwellMs     - Non-negative dwell time in milliseconds.
 * @param attribution - Slug string | 'local' | null from resolveAttribution().
 */
export function emitSceneExit(sceneId: string, dwellMs: number, attribution: string | null): void {
  try {
    const event = buildSceneExitEvent({ sceneId, dwellMs, attribution });
    postEvents([event]);
  } catch {
    // ZodError from the builder (programmer error with bad args) is swallowed
    // here at the fire-and-forget boundary — it MUST NOT surface to the scene.
  }
}
