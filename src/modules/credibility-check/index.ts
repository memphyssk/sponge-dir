/**
 * credibility-check — sole public barrel (single-own-surface discipline,
 * modules.md:52).
 *
 * This module is a PURE DETECTOR. It imports CREDIBLE_PLACEHOLDER_LITERALS
 * from entity-exhaust-generator (the single source of truth per AC-21.4-1
 * BOARD binding) and scans emitted demos/<slug>/ narrative fields for pooled
 * placeholder values. It does NOT generate content, call LLMs, or write files.
 *
 * EXPORTS (this module's own API surface only):
 *   detectPooledNarrative — scan a slug dir; returns OffendingField[]
 *   DETECTOR_BLOCKLIST    — the exactly-2 AC-21.1-3 exempt families
 *
 * Types:
 *   OffendingField         — one flagged narrative field {slug,family,path,value}
 *   NarrativeCheckResult   — discriminated union (pass | fail)
 *
 * Cross-module re-exports: NONE (modules.md:52 single-own-surface discipline).
 * Consumed: @/modules/entity-exhaust-generator (CREDIBLE_PLACEHOLDER_LITERALS only).
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 */

export { DETECTOR_BLOCKLIST, detectPooledNarrative } from "./detector.js";
export type { NarrativeCheckResult, OffendingField } from "./types.js";
