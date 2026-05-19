/**
 * icp-classifier — sole public barrel (modules.md:52 single-own-surface rule).
 *
 * Exports ONLY this module's public API. No cross-module barrel re-exports.
 *
 * Public surface:
 *   classifyIcp    — pure deterministic ICP shape classifier function.
 *   IcpClassification — result type: { shape, confidence, rationale }.
 *   CONFIDENCE_FLOOR  — documented minimum confidence for "neither" results (0.05).
 *
 * Consumption pattern:
 *   import { classifyIcp } from "@/modules/icp-classifier/index.js";
 *   import type { IcpClassification } from "@/modules/icp-classifier/index.js";
 *
 * WD-W7-3: pure function only — no network, LLM, provider, or SDK.
 * BOARD-V-2: shape type is z.infer<IcpShapeSchema> from scene-catalog barrel —
 *   NOT hand-redeclared here (see classify.ts import).
 *
 * @module icp-classifier
 */

export type { IcpClassification } from "./classify.js";
export { CONFIDENCE_FLOOR, classifyIcp } from "./classify.js";
