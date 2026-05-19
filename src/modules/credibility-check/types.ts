/**
 * credibility-check/types.ts — typed shapes for the detector API.
 *
 * No cross-module re-exports. Public surface lives in index.ts.
 */

// ---------------------------------------------------------------------------
// OffendingField — one flagged narrative field
// ---------------------------------------------------------------------------

/**
 * OffendingField — a narrative field whose full value matched a
 * CREDIBLE_PLACEHOLDER_LITERALS member in a scanned demos/<slug>/ emit.
 *
 * Reported by detectPooledNarrative() for every non-blocklisted hit.
 * All four fields are required so callers can produce a precise error message
 * (slug + family + path + value) per AC-21.4-2.
 */
export type OffendingField = {
  /** The demos/<slug> being scanned. */
  readonly slug: string;
  /** The field-family name (e.g. "entity-name", "exhaust-title"). */
  readonly family: string;
  /** JSON-pointer-style path within the domain file (e.g. "entities[0].name"). */
  readonly path: string;
  /** The exact string value that matched a registry member. */
  readonly value: string;
};

// ---------------------------------------------------------------------------
// NarrativeCheck result
// ---------------------------------------------------------------------------

/**
 * NarrativeCheckResult — discriminated union from detectPooledNarrative().
 *
 *   "pass" — zero offending fields found in the scanned slug set.
 *   "fail" — one or more offending fields found; offenses listed.
 */
export type NarrativeCheckResult =
  | { readonly status: "pass" }
  | { readonly status: "fail"; readonly offenses: readonly OffendingField[] };
