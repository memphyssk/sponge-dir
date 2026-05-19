/**
 * value-moment-selector — sole public barrel (modules.md:52 single-own-surface rule).
 *
 * Exports ONLY this module's public API.  No cross-module barrel re-exports.
 *
 * Public surface:
 *   selectValueMoments   — pure deterministic (IcpClassification, ResearchInput)
 *                          → ValueMomentSelection (ordered 1–3 scene ids).
 *   isWedgeAdmissibleForA — pure predicate for the Shape-A / "neither" wedge
 *                           condition; exported for direct unit-testing (AC-4.4-2
 *                           golden coverage at B-5).
 *   ValueMomentSelection  — result type.
 *
 * Consumption pattern:
 *   import { selectValueMoments } from "@/modules/value-moment-selector/index.js";
 *   import type { ValueMomentSelection } from "@/modules/value-moment-selector/index.js";
 *
 * WD-W8-1: AC-4.4-2 gated wedge invariant — "processes" always in result for
 *   Shape B + C; for Shape A only iff cross-portfolio-process signal detected.
 *   The only admissible exclusion path is Shape A (or neither) without the signal.
 *
 * AC-4.4-3: fully deterministic — no Date/Math.random/locale/key-order dependence.
 *
 * @module value-moment-selector
 */

export { isWedgeAdmissibleForA, selectValueMoments } from "./select.js";
export type { ValueMomentSelection } from "./types.js";
