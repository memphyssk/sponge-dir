/**
 * link-token/types.ts — typed contracts for the demo link-token subsystem (AC-6.3).
 *
 * Scope (B-1 contracts only): Zod schemas + z.infer types that define the
 * mint/verify surface. NO implementation logic — mint() and verify() impls
 * live in link-token/index.ts (B-2/B-3). Tests for entropy and correctness
 * live alongside the impl (B-2).
 *
 * Security note (AC-6.3 / wave-14 security-scope tightened gate):
 *   An invalid or missing token MUST be a representable, non-throwing typed
 *   outcome. TokenVerifyResult models this as a discriminated union so callers
 *   can exhaustively branch without try/catch. No `any`, no unsafe cast.
 *
 * Consumers:
 *   - S3 / link-token/index.ts (B-2): mints and verifies tokens; must satisfy
 *     these shapes as return/input types.
 *   - S7 / middleware.ts (B-3): verifies incoming request tokens and branches on
 *     TokenVerifyResult to allow or reject the request.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// TokenMintInput — input to the mint() function (AC-6.3-1)
// ---------------------------------------------------------------------------

/**
 * TokenMintInputSchema — Zod schema for the argument passed to mint().
 *
 * Fields:
 *   - slug: the customer slug the token is bound to. Non-empty string.
 *           The impl HMAC-signs this slug with DEMO_TOKEN_SECRET so the token
 *           is cryptographically bound — verifying with a different slug fails.
 *
 * Extension note: if future minting needs additional inputs (e.g. expiry) they
 * are additive fields here. AC-6.3-1 specifies slug as the required minimum.
 */
export const TokenMintInputSchema = z.object({
  /**
   * The customer slug this token is bound to.
   * Must be non-empty; the impl validates it further (path-safe slug rules).
   *
   * Consumer: mint() encodes this slug into the HMAC payload so verify() can
   * re-derive the expected MAC and compare (AC-6.3-1 "bound to slug").
   */
  slug: z.string().min(1),
});

/** Inferred TypeScript type for the mint input. */
export type TokenMintInput = z.infer<typeof TokenMintInputSchema>;

// ---------------------------------------------------------------------------
// TokenString — the opaque minted token (AC-6.3-1)
// ---------------------------------------------------------------------------

/**
 * Token string shape contract (shape/length only; entropy is the impl's concern):
 *
 *   - Minimum length 43 characters: covers a 256-bit HMAC-SHA256 hex (64 chars)
 *     or a URL-safe base64url of 32 random bytes (43 chars) — either common
 *     encoding satisfies the ≥128-bit CSPRNG requirement at AC-6.3-1.
 *   - Maximum length 512 characters: prevents pathological inputs from
 *     consuming unbounded memory in the verifier.
 *
 * The entropy assertion ("≥128-bit CSPRNG") is the S3 impl's unit-test concern —
 * a Zod string schema cannot assert randomness. This schema guards shape only.
 *
 * Branded type: `TokenString` is a branded opaque type so the TS type system
 * distinguishes a validated token from a plain string at compile time. Callers
 * cannot accidentally pass an arbitrary string where a TokenString is required
 * without an explicit brand assertion (which only the impl provides post-mint).
 */
declare const TOKEN_STRING_BRAND: unique symbol;

/**
 * TokenString — branded opaque type for a minted link token.
 *
 * The brand ensures the type system distinguishes a validated mint output from
 * a plain string — consumers cannot manufacture a TokenString without going
 * through mint() (which applies the brand) or an explicit cast (which is only
 * done by the impl and the middleware adapter after shape-validation).
 *
 * Consumer: mint() returns this type; verify() accepts it (or a plain string
 * from the HTTP layer that passes TokenStringSchema validation before casting).
 */
export type TokenString = string & { readonly [TOKEN_STRING_BRAND]: true };

/**
 * TokenStringSchema — Zod schema for shape/length validation of an incoming
 * token string (e.g. from a query param or Authorization header).
 *
 * Does NOT assert entropy or cryptographic validity — those are verified by
 * the HMAC check in the impl's verify() function. This schema is the first
 * gate: reject obviously malformed tokens (too short, too long) before doing
 * any cryptographic work.
 *
 * Consumer: middleware.ts uses this to pre-validate the raw token from the
 * request before calling verify(). A parse failure yields TokenVerifyResult
 * { valid: false, reason: "malformed" } without touching the HMAC logic.
 */
export const TokenStringSchema = z
  .string()
  .min(43, "token too short — minimum 43 characters")
  .max(512, "token too long — maximum 512 characters");

// ---------------------------------------------------------------------------
// TokenVerifyInvalidReason — enumerated failure reasons
// ---------------------------------------------------------------------------

/**
 * TokenVerifyInvalidReason — all distinct reasons a token can fail verification.
 *
 * Exhaustive enumeration (AC-6.3-2 "pure, exhaustively unit-tested"):
 *
 *   "malformed"    — the raw input does not pass TokenStringSchema shape check
 *                    (too short, too long, or structurally unparseable). The
 *                    HMAC is never computed for malformed inputs (fail-fast).
 *
 *   "wrong-slug"   — the token's embedded slug does not match the slug argument
 *                    passed to verify(). Correctly minted but for a different slug.
 *
 *   "tampered"     — the HMAC verification failed: the token bytes have been
 *                    modified after minting, or were crafted without the correct
 *                    DEMO_TOKEN_SECRET (covers foreign tokens and tampering).
 *
 *   "missing"      — no token was supplied at all (the caller passed undefined /
 *                    an empty value). Distinct from "malformed" so middleware can
 *                    return 401 with an appropriate WWW-Authenticate header
 *                    ("missing" → missing credentials; "malformed" → bad format).
 *
 * Security: all four reasons collapse to the same HTTP 401 in practice — the
 * distinction is for typed internal routing and precise error logging, not for
 * client-visible error messages (which must not leak HMAC details).
 */
export type TokenVerifyInvalidReason = "malformed" | "wrong-slug" | "tampered" | "missing";

// ---------------------------------------------------------------------------
// TokenVerifyResult — discriminated union (AC-6.3-2)
// ---------------------------------------------------------------------------

/**
 * TokenVerifyResultSchema — Zod discriminated union for the result of verify().
 *
 * Two variants (AC-6.3-2 "verify(token, slug) → typed {valid, slug} | {invalid, reason}"):
 *
 *   ok branch   — { valid: true; slug: string }
 *                 The token is cryptographically valid and bound to this slug.
 *                 `slug` echoes back the verified slug (impl extracts + confirms it).
 *
 *   fail branch — { valid: false; reason: TokenVerifyInvalidReason }
 *                 The token failed for a named reason. `reason` is one of the
 *                 four enumerated values; the impl never throws — it always
 *                 returns this variant for any failure mode.
 *
 * Security design (wave-14 fail-CLOSED contract):
 *   The TYPE guarantees a non-throwing typed outcome for every failure mode.
 *   The IMPL (S3) enforces fail-closed by catching all errors internally and
 *   mapping them to the `{ valid: false, reason }` branch — never letting an
 *   exception propagate to the caller with a potentially truthy `valid`.
 */
export const TokenVerifyResultSchema = z.discriminatedUnion("valid", [
  z.object({
    /**
     * Discriminant: true when verification succeeded.
     */
    valid: z.literal(true),

    /**
     * The verified slug — echoed from the token's embedded payload after HMAC
     * confirmation. Always matches the `slug` argument passed to verify().
     *
     * Consumer: middleware.ts may use this to confirm which customer's resources
     * the bearer is authorised to access.
     */
    slug: z.string().min(1),
  }),

  z.object({
    /**
     * Discriminant: false when verification failed for any reason.
     */
    valid: z.literal(false),

    /**
     * Enumerated reason for the failure. Callers can exhaustively switch on this
     * without a default fallthrough (TypeScript narrows the union fully).
     *
     * Consumer: middleware.ts branches on reason to select the correct
     * WWW-Authenticate challenge and response body (AC-6.2-6: 401 surfaced as
     * typed transport/auth error, NOT a blank screen).
     */
    reason: z.enum(["malformed", "wrong-slug", "tampered", "missing"]),
  }),
]);

/** Inferred TypeScript type for the verify() return value. */
export type TokenVerifyResult = z.infer<typeof TokenVerifyResultSchema>;
