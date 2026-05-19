/**
 * hosting-glue — sole public barrel + implementation (single-own-surface
 * discipline, modules.md:52).
 *
 * This module provides the HOSTED-MODE config resolver (AC-6.2-1): when the
 * SPA runs under `VITE_DEMO_HOSTED`, it fetches `/demos/<slug>/config.json`
 * from the edge origin via HTTP GET instead of the local `import.meta.glob`
 * filesystem path (which stays untouched in config-loader, switched at S6).
 *
 * Local mode contract (AC-6.2-2):
 *   This module does NOT touch `import.meta.glob`. The local glob path lives
 *   exclusively in config-loader/index.tsx and is byte-for-byte unchanged.
 *   S6 adds the mode switch at the config-loader call site.
 *
 * Token-append contract (AC-6.2-6, Option A — pure fn):
 *   `appendLinkToken(path, locationSearch)` is a PURE function of its two
 *   arguments. The caller (S6/config-loader) is responsible for passing
 *   `window.location.search` — this function NEVER reads `window` directly,
 *   making it deterministically unit-testable without DOM globals.
 *
 * Failure taxonomy (AC-6.2-4):
 *   ok           — HTTP 2xx, body passes CustomerConfigSchema.
 *   not-found    — HTTP 404, unknown slug.
 *   transport    — any other non-2xx response OR fetch() network throw.
 *                  statusCode=0 for network-level failures; 401 for tokenless
 *                  sub-resource fetches (AC-6.2-6 typed auth error, never blank).
 *   parse-error  — HTTP 2xx but body is not JSON or fails Zod parsing.
 *
 * Fetch injection (testability):
 *   `fetchCustomerConfig` accepts an optional `fetchImpl` parameter that
 *   defaults to the platform `fetch`. Tests inject a stub; no live network.
 *
 * EXPORTS (this module's own surface only):
 *   fetchCustomerConfig — hosted-mode HTTP config resolver
 *   appendLinkToken     — pure token-append helper for sub-resource URLs
 *
 * Types re-exported from types.ts (single import surface for consumers):
 *   LoaderResult, LoaderOk, LoaderNotFound, LoaderTransport, LoaderParseError,
 *   CustomerConfig, CustomerConfigSchema, LoaderResultSchema
 */

import {
  type CustomerConfig,
  CustomerConfigSchema,
  type LoaderNotFound,
  type LoaderOk,
  type LoaderParseError,
  type LoaderResult,
  type LoaderResultSchema,
  type LoaderTransport,
} from "./types.js";

// Re-export the full surface so consumers need only one import line.
export type {
  CustomerConfig,
  LoaderNotFound,
  LoaderOk,
  LoaderParseError,
  LoaderResult,
  LoaderResultSchema,
  LoaderTransport,
};
export { CustomerConfigSchema };

// ---------------------------------------------------------------------------
// appendLinkToken — pure sub-resource URL token-append helper (AC-6.2-6)
// ---------------------------------------------------------------------------

/**
 * Appends the `?token=` value from the given location-search string to `path`
 * as a query parameter, so the edge middleware gates the sub-resource
 * fail-CLOSED (AC-6.2-6, Option A token-bearing fetch).
 *
 * PURE FUNCTION CONTRACT:
 *   - Arguments only. No `window`, no `document`, no side-effects.
 *   - The caller (S6 / config-loader call site) passes `window.location.search`.
 *   - If no `token` param is found in `locationSearch`, the path is returned
 *     unchanged (the middleware will respond 401 → `transport` with statusCode:
 *     401 — fail-CLOSED, never a blank screen per AC-6.2-6).
 *   - Existing query params on `path` are preserved (append with `&`).
 *
 * @param path           - The URL path to fetch (e.g. `/demos/acme/config.json`).
 * @param locationSearch - The raw `window.location.search` string supplied by
 *                         the caller (e.g. `"?token=abc123&foo=bar"`).
 * @returns The path with `?token=<value>` appended if a token was present,
 *          otherwise the original path unchanged.
 *
 * @example
 *   appendLinkToken("/demos/acme/config.json", "?token=abc&ref=1")
 *   // → "/demos/acme/config.json?token=abc"
 *
 *   appendLinkToken("/demos/acme/config.json?v=2", "?token=abc")
 *   // → "/demos/acme/config.json?v=2&token=abc"
 *
 *   appendLinkToken("/demos/acme/config.json", "")
 *   // → "/demos/acme/config.json"  (no token → middleware will 401 → transport)
 */
export function appendLinkToken(path: string, locationSearch: string): string {
  const params = new URLSearchParams(locationSearch);
  const token = params.get("token");
  if (token === null) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}token=${encodeURIComponent(token)}`;
}

// ---------------------------------------------------------------------------
// fetchCustomerConfig — hosted-mode HTTP config resolver (AC-6.2-1, AC-6.2-4)
// ---------------------------------------------------------------------------

/**
 * Type alias for the injected fetch implementation (platform fetch signature
 * subset used by this module — avoids importing DOM types in test environments).
 */
type FetchImpl = (
  url: string,
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

/**
 * Fetches the CustomerConfig for `slug` from the hosted origin via HTTP GET
 * to `/demos/<slug>/config.json`.
 *
 * AC-6.2-1: The parsed response body is validated against CustomerConfigSchema
 * (the EXISTING Zod schema — unchanged, imported from hosting-glue/types.ts
 * which re-exports from config-loader/types.ts). No secondary schema is used.
 *
 * AC-6.2-4 HTTP outcome → LoaderResult mapping:
 *   - HTTP 200, valid body    → `{ kind: "ok", config }`
 *   - HTTP 404               → `{ kind: "not-found", slug }`
 *   - HTTP 401 (no token)    → `{ kind: "transport", statusCode: 401, message }`
 *   - Any other non-2xx      → `{ kind: "transport", statusCode, message }`
 *   - fetch() throws         → `{ kind: "transport", statusCode: 0, message }`
 *   - 2xx but invalid JSON   → `{ kind: "parse-error", parseErrors, slug }`
 *   - 2xx but Zod-invalid    → `{ kind: "parse-error", parseErrors, slug }`
 *
 * AC-6.2-6: A 401 from a tokenless/invalid-token sub-resource fetch maps to
 * `transport` with `statusCode: 401` — a typed error, NEVER a blank screen.
 *
 * @param slug        - The customer slug (matches the `demos/<slug>/` directory).
 * @param locationSearch - Raw `window.location.search` string; passed to
 *                         `appendLinkToken` so the token is forwarded to the
 *                         edge middleware (fail-CLOSED per AC-6.2-6).
 * @param fetchImpl   - Optional fetch implementation; defaults to platform
 *                      `fetch`. Inject a stub in tests to avoid live network.
 * @returns A `LoaderResult` discriminated union — never throws.
 */
export async function fetchCustomerConfig(
  slug: string,
  locationSearch: string,
  fetchImpl: FetchImpl = fetch as FetchImpl,
): Promise<LoaderResult> {
  const rawPath = `/demos/${slug}/config.json`;
  const url = appendLinkToken(rawPath, locationSearch);

  let response: { ok: boolean; status: number; text: () => Promise<string> };

  try {
    response = await fetchImpl(url);
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? `network error — fetch failed (${err.message})`
        : "network error — fetch failed (unknown)";
    return { kind: "transport", statusCode: 0, message } satisfies LoaderResult;
  }

  // HTTP 404 → not-found (distinguishable from transport per AC-6.2-4)
  if (response.status === 404) {
    return { kind: "not-found", slug } satisfies LoaderResult;
  }

  // Any other non-2xx (incl 401 per AC-6.2-6) → transport with statusCode
  if (!response.ok) {
    const statusText =
      response.status === 401
        ? "401 Unauthorized — token missing or invalid"
        : `${response.status} — non-2xx response from hosting origin`;
    return {
      kind: "transport",
      statusCode: response.status,
      message: statusText,
    } satisfies LoaderResult;
  }

  // HTTP 2xx — attempt to parse the body
  let rawText: string;
  try {
    rawText = await response.text();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "unknown read error";
    return {
      kind: "parse-error",
      parseErrors: `body read failed: ${msg}`,
      slug,
    } satisfies LoaderResult;
  }

  // Attempt JSON.parse
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "invalid JSON";
    return {
      kind: "parse-error",
      parseErrors: `JSON.parse failed: ${msg}`,
      slug,
    } satisfies LoaderResult;
  }

  // Zod validation against CustomerConfigSchema (AC-6.2-1 — unchanged schema)
  const parsed = CustomerConfigSchema.safeParse(rawJson);
  if (!parsed.success) {
    const parseErrors = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    return {
      kind: "parse-error",
      parseErrors: parseErrors || "Zod validation failed",
      slug,
    } satisfies LoaderResult;
  }

  const config: CustomerConfig = parsed.data;
  return { kind: "ok", config } satisfies LoaderResult;
}
