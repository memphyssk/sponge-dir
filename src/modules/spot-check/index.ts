/**
 * spot-check — single-own-surface barrel.
 *
 * Exports only this module's API. No cross-module re-exports.
 *
 * Public API:
 *   buildSummary()   — pure reader: loads + validates an emitted demos/<slug>/
 *                      via config-loader + data-schema; returns SpotCheckResult.
 *   formatSummary()  — pure renderer: SpotCheckSummary → human-readable string.
 *   parseSlugArg()   — pure parser: argv → slug | undefined.
 *   run()            — CLI entry point (argv, demosDir?) → exit code.
 *
 * Types:
 *   SpotCheckResult, SpotCheckSummary, SpotCheckError, SpotCheckErrorKind,
 *   EntitySummary, ExhaustSummary, SceneSummary, DomainCounts.
 */

export { formatSummary, parseSlugArg, run } from "./cli.js";
export { buildSummary } from "./reader.js";

export type {
  DomainCounts,
  EntitySummary,
  ExhaustSummary,
  SceneSummary,
  SpotCheckError,
  SpotCheckErrorKind,
  SpotCheckResult,
  SpotCheckSummary,
} from "./types.js";
