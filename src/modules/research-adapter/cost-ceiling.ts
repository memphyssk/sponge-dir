/**
 * research-adapter/cost-ceiling.ts — pre-call cost estimate + ceiling guard.
 *
 * AC-4.2-5: if estimated per-prospect cost > ceiling, return a typed abort
 * BEFORE calling the provider. No partial or charged call is made.
 *
 * Pure / deterministic — no Date, random, or network.
 */

import type { AdaptCostCeilingAbort, CostCeilingConfig } from "./types.js";

export const DEFAULT_CEILING_CENTS = 10;
export const DEFAULT_ESTIMATED_CALL_COST_CENTS = 3;

/** Resolved cost ceiling config with defaults applied. */
export function resolveCostCeilingConfig(
  partial: Partial<CostCeilingConfig> | undefined,
): CostCeilingConfig {
  return {
    ceilingCents: partial?.ceilingCents ?? DEFAULT_CEILING_CENTS,
    estimatedCallCostCents: partial?.estimatedCallCostCents ?? DEFAULT_ESTIMATED_CALL_COST_CENTS,
  };
}

/**
 * Check whether the estimated cost exceeds the ceiling.
 *
 * Returns a typed `cost-ceiling-abort` result when the estimate is strictly
 * greater than the ceiling. Returns null when the call is allowed.
 *
 * "Exactly at ceiling" is allowed (> not >=) — spec edge case: cost exactly
 * at ceiling boundary does NOT trigger the abort.
 */
export function checkCostCeiling(config: CostCeilingConfig): AdaptCostCeilingAbort | null {
  if (config.estimatedCallCostCents > config.ceilingCents) {
    return {
      kind: "cost-ceiling-abort",
      estimatedCostCents: config.estimatedCallCostCents,
      ceilingCents: config.ceilingCents,
    };
  }
  return null;
}
