/**
 * entity-exhaust-generator — sole public barrel (single-own-surface discipline,
 * modules.md:52).
 *
 * This module is the in-repo SYNTHESIS CONFORMER (P-4 SYNTHESIS CONFORMER reframe,
 * P-3 A3). It does NOT generate content or call any LLM. The high-entropy
 * prospect-grounded synthesis is HOST-SIDE (customer-config skill's Gemini call).
 * This module takes the captured synthesis payload and:
 *   - validates its structure (typed ConformError on malformed input — OBS-W7-4)
 *   - maps all fields to data-schema v2 Zod-valid shapes (AC-4.5-1)
 *   - classifies every realism-policy field via classifyField() with provenance (AC-4.5-2)
 *   - enforces exhaust-attribution + decision-thread-body invariant (AC-4.5-3)
 *   - handles thin research → complete valid output (AC-4.5-4)
 *   - is deterministic for fixed inputs (AC-4.5-5)
 *   - consumes VerifiedPublicResearchInput + ResearchInputFields (AC-4.5-6)
 *
 * EXPORTS (this module's own API surface only):
 *   conformSynthesisPayload — the main conformer function
 *   ConformedOutput         — the typed output shape
 *   ConformResult           — discriminated union (ok | conform-error)
 *   ConformError            — typed failure
 *   CapturedSynthesisPayload — private-surface host-side synthesis payload shape
 *
 * Cross-module re-exports: NONE (modules.md:52 single-own-surface discipline).
 * Consumed: @/modules/data-schema, @/modules/realism-policy, @/modules/research-input.
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 */

export {
  CREDIBLE_PLACEHOLDER_LITERALS,
  conformSynthesisPayload,
  FICTIONAL_ENTITY_NAME_POOL,
} from "./conform.js";
export type {
  CapturedSynthesisDecision,
  CapturedSynthesisDecisionThreadEntry,
  CapturedSynthesisEntity,
  CapturedSynthesisExhaust,
  CapturedSynthesisPayload,
  CapturedSynthesisRisk,
  CapturedSynthesisTask,
  ConformError,
  ConformedOutput,
  ConformResult,
  ProvenanceTaggedString,
} from "./types.js";
