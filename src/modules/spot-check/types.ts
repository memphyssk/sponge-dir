/**
 * spot-check/types.ts — internal types for the spot-check CLI module.
 *
 * No cross-module re-exports. The public API lives in index.ts.
 * All error shapes use discriminated unions so callers exhaustively branch
 * without relying on exception control flow.
 */

// ---------------------------------------------------------------------------
// Domain summary types — human-readable aggregate for one emitted slug
// ---------------------------------------------------------------------------

/**
 * EntitySummary — counts and key fields from demos/<slug>/data/entities.json.
 */
export type EntitySummary = {
  readonly count: number;
  readonly byType: Readonly<Record<string, number>>;
  readonly byStatus: Readonly<Record<string, number>>;
  readonly byTrajectory: Readonly<Record<string, number>>;
};

/**
 * ExhaustSummary — counts and key fields from demos/<slug>/data/exhaust.json.
 */
export type ExhaustSummary = {
  readonly count: number;
  readonly bySource: Readonly<Record<string, number>>;
};

/**
 * SceneSummary — count and titles from demos/<slug>/config.json scenes[].
 */
export type SceneSummary = {
  readonly count: number;
  readonly ids: readonly string[];
  readonly titles: readonly string[];
};

/**
 * DomainCounts — record counts for all 8 data domains.
 */
export type DomainCounts = {
  readonly entities: number;
  readonly exhaust: number;
  readonly risks: number;
  readonly decisions: number;
  readonly tasks: number;
  readonly agents: number;
  readonly playbooks: number;
  readonly lineage: number;
};

/**
 * SpotCheckSummary — the full human-readable aggregate for a valid emitted slug.
 * Returned by buildSummary() and printed by the CLI.
 */
export type SpotCheckSummary = {
  readonly slug: string;
  readonly customerName: string;
  readonly framingLine: string;
  readonly icpShape: string | undefined;
  readonly scenes: SceneSummary;
  readonly domains: DomainCounts;
  readonly entities: EntitySummary;
  readonly exhaust: ExhaustSummary;
};

// ---------------------------------------------------------------------------
// Error types — friendly typed errors; never a raw stack trace
// ---------------------------------------------------------------------------

/**
 * SpotCheckErrorKind — all failure modes for the spot-check CLI.
 *
 *   "slug-missing"       — no slug argument supplied
 *   "dir-not-found"      — demos/<slug>/ directory does not exist
 *   "config-not-found"   — config.json absent under demos/<slug>/
 *   "config-invalid"     — config.json present but fails Zod validation
 *   "data-invalid"       — a demos/<slug>/data/*.json fails domain validation
 *   "json-parse-error"   — a file is not valid JSON (partially-written slug)
 */
export type SpotCheckErrorKind =
  | "slug-missing"
  | "dir-not-found"
  | "config-not-found"
  | "config-invalid"
  | "data-invalid"
  | "json-parse-error";

/**
 * SpotCheckError — typed friendly error (no raw stack trace exposed).
 * The CLI renders this as a human-readable message and exits non-zero.
 */
export type SpotCheckError = {
  readonly kind: SpotCheckErrorKind;
  readonly message: string;
};

/**
 * SpotCheckResult — discriminated union: success (summary) or error.
 */
export type SpotCheckResult =
  | { readonly status: "success"; readonly summary: SpotCheckSummary }
  | { readonly status: "error"; readonly error: SpotCheckError };
