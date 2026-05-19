/**
 * hosting-glue/types.ts — typed contracts for the hosted-mode config-fetch
 * subsystem (AC-6.2).
 *
 * Scope (B-1 contracts only): Zod schemas + z.infer types for the HTTP loader
 * result surface. NO fetch/network implementation — the actual HTTP GET +
 * token-append logic lives in hosting-glue/index.ts (S5/B-4).
 *
 * CustomerConfig reuse (AC-6.2-5 "CustomerConfig Zod contract unchanged"):
 *   The `ok` variant carries the EXISTING CustomerConfig type and
 *   CustomerConfigSchema imported from config-loader/types.ts — the canonical
 *   location. DO NOT re-declare or fork the schema here.
 *
 * Failure taxonomy (AC-6.2-4: not-found vs transport distinguishable):
 *   "ok"           — HTTP 200; body parsed as valid CustomerConfig.
 *   "not-found"    — HTTP 404; the slug is unknown on the hosting side.
 *   "transport"    — Any non-2xx response OTHER than 404 (including 401 from
 *                    tokenless/invalid-token sub-resource fetch per AC-6.2-6),
 *                    OR a network-level error (no response received).
 *   "parse-error"  — HTTP 2xx but body is not valid JSON or fails CustomerConfig
 *                    Zod parsing (server bug / schema drift).
 *
 * AC-6.2-6 mapping: a tokenless or invalid-token sub-resource fetch returns 401.
 *   This is a non-2xx, non-404 response → `transport` variant with
 *   statusCode: 401. The middleware (S7) and the UI surface this as the
 *   AC-6.2-4 typed transport/auth error — NOT a blank screen.
 *
 * Consumers:
 *   - S5 / hosting-glue/index.ts (B-4): implements fetchCustomerConfig(); must
 *     return LoaderResult from this module.
 *   - S7 / middleware.ts (B-3): inspects LoaderResult to gate sub-resource
 *     responses and surface typed auth errors.
 */

import { z } from "zod";

import { type CustomerConfig, CustomerConfigSchema } from "../config-loader/types.js";

// Re-export the re-used types so consumers of this module can reference them
// without a separate import from config-loader (single import surface).
export type { CustomerConfig };
export { CustomerConfigSchema };

// ---------------------------------------------------------------------------
// LoaderResult — discriminated union over hosted-mode fetch outcomes (AC-6.2-1/-4)
// ---------------------------------------------------------------------------

/**
 * LoaderResultSchema — Zod discriminated union for the HTTP config-fetch result.
 *
 * Discriminant field: `kind` (string literal per variant).
 *
 * All four variants are required to cover the complete failure surface so that
 * callers can exhaustively branch (TypeScript narrows `kind` to `never` in a
 * default/fallthrough branch — no silent unhandled case).
 */
export const LoaderResultSchema = z.discriminatedUnion("kind", [
  // -------------------------------------------------------------------------
  // ok — HTTP 200; body parsed successfully as CustomerConfig
  // -------------------------------------------------------------------------

  z.object({
    /**
     * Discriminant: "ok" when the fetch succeeded and the body is valid.
     */
    kind: z.literal("ok"),

    /**
     * The validated CustomerConfig — unchanged from the existing Zod contract
     * (AC-6.2-1: "parsed object passes the EXISTING data-schema CustomerConfig
     * Zod schema unchanged", AC-6.2-5: "CustomerConfig Zod contract unchanged").
     *
     * This field uses the imported CustomerConfigSchema for its type; the
     * hosting-glue impl calls CustomerConfigSchema.safeParse() on the HTTP
     * body to populate this field — no secondary schema is introduced.
     *
     * Consumer: S5 impl populates this from CustomerConfigSchema.safeParse().
     * Consumer: S7 middleware reads config.slug to authorise sub-resources.
     */
    config: CustomerConfigSchema,
  }),

  // -------------------------------------------------------------------------
  // not-found — HTTP 404: the slug does not exist on the hosting side
  // -------------------------------------------------------------------------

  z.object({
    /**
     * Discriminant: "not-found" when the hosting origin returns 404.
     *
     * AC-6.2-4: not-found MUST be distinguishable from transport errors so the
     * UI can display "this demo does not exist" rather than "network problem".
     */
    kind: z.literal("not-found"),

    /**
     * The slug that was attempted. Surfaced so the UI can render a helpful
     * "no demo configured for slug=X" message without string-parsing the URL.
     *
     * Consumer: UI / middleware renders presenter-facing "not-found" placeholder.
     */
    slug: z.string().min(1),
  }),

  // -------------------------------------------------------------------------
  // transport — non-2xx / non-404 / network-level failure
  //
  // Covers:
  //   - HTTP 401 from tokenless or invalid-token sub-resource fetch (AC-6.2-6)
  //   - HTTP 5xx from the hosting origin
  //   - Network-level errors (DNS failure, timeout, fetch() rejection)
  //
  // AC-6.2-6: 401 sub-resource → typed transport/auth error (NOT a blank screen).
  // -------------------------------------------------------------------------

  z.object({
    /**
     * Discriminant: "transport" for any non-2xx/non-404 HTTP response or
     * network-level failure (no response received at all).
     */
    kind: z.literal("transport"),

    /**
     * HTTP status code for response-level failures.
     * 0 for network-level errors where no HTTP response was received (DNS, timeout).
     * 401 when the sub-resource fetch lacked a valid token (AC-6.2-6).
     *
     * Consumer: S7 middleware may inspect statusCode to distinguish an auth
     * challenge (401) from a server error (5xx) for logging/retry decisions.
     * The UI MUST NOT expose this code verbatim — it surfaces a typed error
     * message, not a raw status (AC-6.2-6 "NOT a blank screen").
     */
    statusCode: z.number().int().min(0),

    /**
     * Human-readable description of the transport failure.
     * Examples:
     *   "401 Unauthorized — token missing or invalid"
     *   "503 Service Unavailable — hosting origin down"
     *   "network error — fetch failed (DNS resolution failure)"
     *
     * Consumer: presenter-facing error log / diagnostic overlay. Never shown
     * verbatim to end users; the UI wraps it in a friendly placeholder.
     */
    message: z.string().min(1),
  }),

  // -------------------------------------------------------------------------
  // parse-error — HTTP 2xx but body is not valid JSON or fails CustomerConfig
  // -------------------------------------------------------------------------

  z.object({
    /**
     * Discriminant: "parse-error" when the hosting origin returns 2xx but the
     * response body is not valid JSON, or is JSON that does not satisfy the
     * CustomerConfig Zod schema.
     *
     * Distinguished from "transport" because the network layer succeeded (HTTP
     * 2xx) — this is a server-side schema drift or serialisation bug, not a
     * network problem. Callers may want to alert on this separately.
     */
    kind: z.literal("parse-error"),

    /**
     * Zod parse error messages or JSON.parse() error message, joined into a
     * single string for logging.
     *
     * Consumer: diagnostic log / error overlay — helps the operator identify
     * which CustomerConfig fields failed validation after a server deployment.
     */
    parseErrors: z.string().min(1),

    /**
     * The slug that was attempted. Echoed for error-message rendering.
     *
     * Consumer: UI error placeholder copy ("config for slug=X failed to parse").
     */
    slug: z.string().min(1),
  }),
]);

/** Inferred TypeScript type for the hosting-glue loader result. */
export type LoaderResult = z.infer<typeof LoaderResultSchema>;

// ---------------------------------------------------------------------------
// Convenience narrowing type aliases — let callers name the variants explicitly
// ---------------------------------------------------------------------------

/**
 * LoaderOk — the successful variant of LoaderResult.
 * Narrowed via `result.kind === "ok"`.
 */
export type LoaderOk = Extract<LoaderResult, { kind: "ok" }>;

/**
 * LoaderNotFound — the not-found variant of LoaderResult.
 * Narrowed via `result.kind === "not-found"`.
 */
export type LoaderNotFound = Extract<LoaderResult, { kind: "not-found" }>;

/**
 * LoaderTransport — the transport/auth error variant of LoaderResult.
 * Narrowed via `result.kind === "transport"`. Covers AC-6.2-6 401 auth errors.
 */
export type LoaderTransport = Extract<LoaderResult, { kind: "transport" }>;

/**
 * LoaderParseError — the parse-error variant of LoaderResult.
 * Narrowed via `result.kind === "parse-error"`.
 */
export type LoaderParseError = Extract<LoaderResult, { kind: "parse-error" }>;
