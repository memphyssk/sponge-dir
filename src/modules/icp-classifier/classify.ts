/**
 * icp-classifier/classify.ts — pure deterministic ICP shape classifier.
 *
 * Implements `classifyIcp(input: ResearchInput) => IcpClassification`.
 *
 * PURITY CONTRACT (WD-W7-3):
 *   - No Date, Math.random, network, LLM, SDK, or any non-deterministic call.
 *   - Same ResearchInput always produces identical output.
 *   - All branches are closed-form arithmetic over the typed input fields.
 *
 * DISCRIMINATOR HEURISTICS (encoded as documented weights):
 *
 *   A-rollup (score A):
 *     Primary: estimatedEntityCount ≥ ENTITY_COUNT_ROLLUP_THRESHOLD (+3)
 *     Support: headcount in SMB-to-mid ("1-10"|"11-50"|"51-200") while
 *              entity count is elevated (+1)
 *     Support: primaryVertical or subVerticals contain rollup-language keywords
 *              ("rollup","portfolio","franchise","property","franchise","holding",
 *               "multi-location") (+1 per match, capped at +2)
 *     Support: presenterContext.notes contains rollup-language keyword (+1)
 *
 *   B-complex-enterprise (score B):
 *     Primary: hasIntegrationsPage = true (+2)
 *     Support: detectedTools length ≥ TOOLS_ENTERPRISE_THRESHOLD (+2)
 *     Support: headcountBand in large range ("201-500"|"500+") (+2)
 *     Support: hasDedicatedOpsRoles = true (+1)
 *     Support: presenterContext.notes contains enterprise-language keyword
 *              ("enterprise","compliance","governance","ops","operations") (+1, cap +1)
 *
 *   C-multi-client-agency (score C):
 *     Primary: isMultiClientOperator = true (+3)
 *     Support: servesExternalClients = true (+2)
 *     Support: primaryVertical or subVerticals contain agency-language keywords
 *              ("agency","consulting","managed-service","outsourcing") (+1 per match, cap +2)
 *     Support: presenterContext.notes contains agency-language keyword (+1)
 *
 * SIGNAL SUFFICIENCY THRESHOLD:
 *   The winner shape's score must reach MIN_SHAPE_SCORE (= 2) to qualify.
 *   Below this threshold the result is "neither" with a low confidence floor.
 *
 * CONFIDENCE DERIVATION (0..1, purely arithmetic):
 *   winner_score / MAX_SCORE where MAX_SCORE = 8 (max achievable for any shape).
 *   Clamped to [0, 1]. "neither" confidence = winner_score / MAX_SCORE clamped,
 *   which naturally stays near CONFIDENCE_FLOOR when signals are sparse.
 *
 * CONFIDENCE FLOOR:
 *   CONFIDENCE_FLOOR = 0.05 — the documented minimum confidence emitted when no
 *   shape reaches MIN_SHAPE_SCORE. "neither" outputs always use
 *   Math.max(CONFIDENCE_FLOOR, rawConfidence) so callers always receive a non-zero
 *   number that clearly signals "low confidence, human review needed."
 *   NOTE: Math.max is a pure arithmetic combinator; it does not introduce randomness.
 *
 * TIE-BREAK RULE (deterministic, documented):
 *   When two or more shapes share the highest score AND that score ≥ MIN_SHAPE_SCORE:
 *     Priority order: C > A > B.
 *   Rationale: C (agency) is the most operationally distinct archetype and
 *   the cross-entity-process value-moment is strongest there; A (rollup) is
 *   the second most distinct archetype; B (enterprise) is the residual default
 *   because complexity signals are the most ambiguous.
 *   The rationale string always names both candidate shapes when a tie occurs.
 *
 * CROSS-ENTITY-PROCESS VALUE-MOMENT PROTECTION (BOARD-V-3):
 *   All three non-"neither" shapes (A, B, C) have cross-entity-process relevance.
 *   The discriminators are tuned so that real rollup/agency/enterprise prospects
 *   with even moderate public signal reach MIN_SHAPE_SCORE and resolve to a
 *   concrete shape — the taxonomy does NOT structurally collapse to "neither."
 */

import type { ResearchInput } from "../research-input/index.js";
import type { IcpShape } from "../scene-catalog/index.js";

type ShapeKey = "A" | "B" | "C";

// ---------------------------------------------------------------------------
// Constants (documented; change here propagates to all logic + JSDoc above)
// ---------------------------------------------------------------------------

/** Minimum entity count to award primary A-rollup score. */
const ENTITY_COUNT_ROLLUP_THRESHOLD = 5;

/** Minimum detected-tools count to award B-enterprise support score. */
const TOOLS_ENTERPRISE_THRESHOLD = 3;

/** Minimum winning score for any shape to be returned (below → "neither"). */
const MIN_SHAPE_SCORE = 2;

/** Maximum achievable score for any single shape (used in confidence derivation). */
const MAX_SCORE = 8;

/**
 * Minimum confidence emitted for "neither" results (and any low-signal result).
 * Callers can use this constant to distinguish "floor confidence" from a
 * genuinely computed low-confidence result.
 */
export const CONFIDENCE_FLOOR = 0.05;

// ---------------------------------------------------------------------------
// Keyword sets (lower-case; matched against lower-cased signal strings)
// ---------------------------------------------------------------------------

const ROLLUP_KEYWORDS = new Set([
  "rollup",
  "roll-up",
  "portfolio",
  "franchise",
  "property",
  "holding",
  "multi-location",
  "multilocation",
  "multi-site",
  "multisite",
  "real-estate",
  "realestate",
]);

const AGENCY_KEYWORDS = new Set([
  "agency",
  "consulting",
  "consultancy",
  "managed-service",
  "managed service",
  "outsourcing",
  "outsource",
  "client services",
  "client-services",
  "professional services",
  "professional-services",
]);

const ENTERPRISE_KEYWORDS = new Set([
  "enterprise",
  "compliance",
  "governance",
  "ops",
  "operations",
  "regulatory",
  "corporate",
]);

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Count how many of the given keywords appear as substrings in `text`
 * (case-insensitive), capped at `cap`.
 */
function countKeywordHits(text: string, keywords: Set<string>, cap: number): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) {
      hits += 1;
      if (hits >= cap) return cap;
    }
  }
  return hits;
}

/**
 * Aggregate all industry-signal text (primaryVertical + subVerticals) into one
 * concatenated string for keyword matching.
 */
function industryText(input: ResearchInput): string {
  const parts: string[] = [];
  const { primaryVertical, subVerticals } = input.industrySignals ?? {};
  if (primaryVertical) parts.push(primaryVertical);
  if (subVerticals) parts.push(...subVerticals);
  return parts.join(" ");
}

/** Headcount bands considered SMB-to-mid-market for A-rollup support. */
const SMB_MID_BANDS = new Set(["1-10", "11-50", "51-200"]);

/** Headcount bands considered large for B-enterprise support. */
const LARGE_BANDS = new Set(["201-500", "500+"]);

// ---------------------------------------------------------------------------
// Score computation
// ---------------------------------------------------------------------------

interface ShapeScores {
  A: number;
  B: number;
  C: number;
  signals: {
    A: string[];
    B: string[];
    C: string[];
  };
}

function computeScores(input: ResearchInput): ShapeScores {
  // Optional-chain all four signal-group reads so computeScores never throws
  // when called with a structurally-incomplete (hand-built, not-.parse()d) input.
  // An absent group is treated as an empty {} — no signals, no score contribution.
  const scaleSignals = input.scaleSignals ?? {};
  const industrySignals = input.industrySignals ?? {};
  const integrationSignals = input.integrationSignals ?? {};
  const presenterContext = input.presenterContext ?? {};
  const signals: ShapeScores["signals"] = { A: [], B: [], C: [] };
  let scoreA = 0;
  let scoreB = 0;
  let scoreC = 0;

  // ---- A-rollup ----
  const highEntityCount =
    scaleSignals.estimatedEntityCount !== undefined &&
    scaleSignals.estimatedEntityCount >= ENTITY_COUNT_ROLLUP_THRESHOLD;

  if (highEntityCount) {
    scoreA += 3;
    signals.A.push(
      `estimatedEntityCount=${scaleSignals.estimatedEntityCount} (≥${ENTITY_COUNT_ROLLUP_THRESHOLD})`,
    );
    if (scaleSignals.headcountBand !== undefined && SMB_MID_BANDS.has(scaleSignals.headcountBand)) {
      scoreA += 1;
      signals.A.push(
        `headcountBand=${scaleSignals.headcountBand} (SMB-mid + elevated entity count)`,
      );
    }
  }

  const industryStr = industryText(input);
  if (industryStr) {
    const hits = countKeywordHits(industryStr, ROLLUP_KEYWORDS, 2);
    if (hits > 0) {
      scoreA += hits;
      signals.A.push(`industry rollup-language hits=${hits} ("${industryStr.slice(0, 60)}")`);
    }
  }

  if (presenterContext.notes) {
    const hits = countKeywordHits(presenterContext.notes, ROLLUP_KEYWORDS, 1);
    if (hits > 0) {
      scoreA += 1;
      signals.A.push(`presenterContext.notes contains rollup keyword`);
    }
  }

  // ---- B-complex-enterprise ----
  if (integrationSignals.hasIntegrationsPage === true) {
    scoreB += 2;
    signals.B.push("hasIntegrationsPage=true");
  }

  if (
    integrationSignals.detectedTools !== undefined &&
    integrationSignals.detectedTools.length >= TOOLS_ENTERPRISE_THRESHOLD
  ) {
    scoreB += 2;
    signals.B.push(
      `detectedTools.length=${integrationSignals.detectedTools.length} (≥${TOOLS_ENTERPRISE_THRESHOLD})`,
    );
  }

  if (scaleSignals.headcountBand !== undefined && LARGE_BANDS.has(scaleSignals.headcountBand)) {
    scoreB += 2;
    signals.B.push(`headcountBand=${scaleSignals.headcountBand} (large headcount)`);
  }

  if (scaleSignals.hasDedicatedOpsRoles === true) {
    scoreB += 1;
    signals.B.push("hasDedicatedOpsRoles=true");
  }

  if (presenterContext.notes) {
    const hits = countKeywordHits(presenterContext.notes, ENTERPRISE_KEYWORDS, 1);
    if (hits > 0) {
      scoreB += 1;
      signals.B.push("presenterContext.notes contains enterprise keyword");
    }
  }

  // ---- C-multi-client-agency ----
  if (industrySignals.isMultiClientOperator === true) {
    scoreC += 3;
    signals.C.push("isMultiClientOperator=true");
  }

  if (scaleSignals.servesExternalClients === true) {
    scoreC += 2;
    signals.C.push("servesExternalClients=true");
  }

  if (industryStr) {
    const hits = countKeywordHits(industryStr, AGENCY_KEYWORDS, 2);
    if (hits > 0) {
      scoreC += hits;
      signals.C.push(`industry agency-language hits=${hits} ("${industryStr.slice(0, 60)}")`);
    }
  }

  if (presenterContext.notes) {
    const hits = countKeywordHits(presenterContext.notes, AGENCY_KEYWORDS, 1);
    if (hits > 0) {
      scoreC += 1;
      signals.C.push("presenterContext.notes contains agency keyword");
    }
  }

  return { A: scoreA, B: scoreB, C: scoreC, signals };
}

// ---------------------------------------------------------------------------
// Public result type
// ---------------------------------------------------------------------------

/**
 * IcpClassification — the result of `classifyIcp`.
 *
 *   shape:      One of the four ICP shapes from IcpShapeSchema (z.infer —
 *               no hand-redeclare; imported from scene-catalog barrel).
 *   confidence: 0..1 number representing classifier certainty.
 *               Always ≥ CONFIDENCE_FLOOR (= 0.05) for "neither" results.
 *   rationale:  Non-empty human-readable string naming the concrete signals
 *               that drove the shape decision. Used in Flow-1 spot-check.
 *               On ambiguous tie: explicitly names both candidate shapes and
 *               the tie-break rule (C > A > B).
 */
export interface IcpClassification {
  shape: IcpShape;
  confidence: number;
  rationale: string;
}

// ---------------------------------------------------------------------------
// Core classifier
// ---------------------------------------------------------------------------

/**
 * classifyIcp — classify a research input into an ICP shape.
 *
 * Pure and deterministic: same ResearchInput → identical IcpClassification.
 * No Date / Math.random / network / LLM / SDK (WD-W7-3).
 *
 * @param input - The WD-W7-1 ResearchInput contract from ../research-input/index.js
 * @returns IcpClassification with shape, confidence (0..1), and rationale string.
 *
 * Confidence floor: CONFIDENCE_FLOOR = 0.05 — "neither" results always return
 * at least this value so callers can distinguish floor from computed confidence.
 *
 * Tie-break rule (deterministic): when two shapes share the highest score and
 * both reach MIN_SHAPE_SCORE, priority is C > A > B. The rationale always
 * names both candidate shapes when a tie occurs.
 *
 * Empty / sparse input: returns shape="neither", confidence≈CONFIDENCE_FLOOR,
 * and a rationale stating insufficient signal. Never throws.
 */
export function classifyIcp(input: ResearchInput): IcpClassification {
  const { A, B, C, signals } = computeScores(input);

  const companyName = input.identity?.name ?? "(unknown company)";

  // Determine winner via tie-break priority: C > A > B
  const maxScore = Math.max(A, B, C);
  const priorityOrder: ShapeKey[] = ["C", "A", "B"];
  const scoreMap: Record<ShapeKey, number> = { A, B, C };
  const shapeMap: Record<ShapeKey, IcpShape> = {
    A: "A-rollup",
    B: "B-complex-enterprise",
    C: "C-multi-client-agency",
  };

  // Find all shapes tied at maxScore
  const tiedKeys = priorityOrder.filter((k) => scoreMap[k] === maxScore);

  // Neither branch: max score below threshold
  if (maxScore < MIN_SHAPE_SCORE) {
    const allSignals = [...signals.A, ...signals.B, ...signals.C];
    const rawConf = maxScore / MAX_SCORE;
    const confidence = Math.max(CONFIDENCE_FLOOR, rawConf);
    const signalSummary =
      allSignals.length > 0
        ? `Partial signals detected: ${allSignals.join("; ")}.`
        : "No discriminating signals detected in the research input.";
    return {
      shape: "neither",
      confidence,
      rationale:
        `${companyName}: insufficient signal to classify (max shape score=${maxScore}, threshold=${MIN_SHAPE_SCORE}). ` +
        `${signalSummary} Human review required before demo curation.`,
    };
  }

  // Winner is the first key in priority order at maxScore
  // tiedKeys is guaranteed non-empty since maxScore ≥ MIN_SHAPE_SCORE ≥ 0
  const winnerKey = tiedKeys[0] as ShapeKey;
  const winnerShape = shapeMap[winnerKey];
  const winnerSignals = signals[winnerKey];

  const rawConf = Math.min(1, maxScore / MAX_SCORE);

  // Build rationale
  let rationale: string;

  if (tiedKeys.length > 1) {
    // Tie: name both candidates and the tie-break rule
    const candidateShapes = tiedKeys.map((k) => shapeMap[k]).join(" vs ");
    const winnerSignalSummary =
      winnerSignals.length > 0 ? winnerSignals.join("; ") : "no specific signals";
    rationale =
      `${companyName}: ambiguous between ${candidateShapes} (tied score=${maxScore}). ` +
      `Tie-break rule (C > A > B) resolved to ${winnerShape}. ` +
      `Winning signals: ${winnerSignalSummary}.`;
  } else {
    // Clear winner
    const signalSummary =
      winnerSignals.length > 0 ? winnerSignals.join("; ") : "no specific signals";
    rationale = `${companyName}: classified as ${winnerShape} (score=${maxScore}). Signals: ${signalSummary}.`;
  }

  return { shape: winnerShape, confidence: rawConf, rationale };
}
