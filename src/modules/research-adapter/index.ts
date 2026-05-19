/**
 * research-adapter — sole public barrel (modules.md:52).
 *
 * Exports ONLY this module's own public surface. No cross-module re-exports.
 *
 * 4.2 CONFORMER: takes a raw research payload and a ProviderCallFn injected by the
 * host-side skill → emits a ResearchInput that ResearchInputSchema.parse() accepts
 * with __researchInputVersion === RESEARCH_INPUT_VERSION (WD-W8-3).
 *
 * Provider SDK (@google/genai) is HOST-SIDE only — never imported here (sdks.md:7).
 */

// Core adapt function
export { adapt } from "./adapter.js";

// Cache — exposed so callers (tests / skill) can clear between runs
export { buildCacheKey, moduleCache, SimpleCache } from "./cache.js";

// Cost-ceiling utilities
export {
  checkCostCeiling,
  DEFAULT_CEILING_CENTS,
  DEFAULT_ESTIMATED_CALL_COST_CENTS,
  resolveCostCeilingConfig,
} from "./cost-ceiling.js";

// Types
export type {
  AdaptCostCeilingAbort,
  AdaptMalformedResponse,
  AdaptOptions,
  AdaptProviderFailure,
  AdaptResult,
  AdaptSuccess,
  CostCeilingConfig,
  ProviderCallFn,
  RawResearchPayload,
} from "./types.js";
