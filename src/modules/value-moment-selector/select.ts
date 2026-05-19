/**
 * value-moment-selector/select.ts — pure deterministic scene-id selector.
 *
 * Entry point: selectValueMoments(classification, research) → ValueMomentSelection
 *
 * PURITY CONTRACT (mirrors icp-classifier/classify.ts WD-W7-3):
 *   - No Date, Math.random, network, LLM, SDK, or locale-dependent call.
 *   - No object-key-order dependence (all sorts are over string literals).
 *   - Same (IcpClassification, ResearchInput) → identical result, always (AC-4.4-3).
 *
 * WEDGE INVARIANT (AC-4.4-2 / WD-W8-1):
 *   The catalog id "processes" (route /processes, "Cross-entity process") is the
 *   cross-entity-process wedge scene.  Admissibility encoded exactly per catalog
 *   curatorNote ("Skip for rollups unless presenter has a cross-portfolio process story"):
 *
 *     Shape B (complex-enterprise)  → "processes" MUST be in result (always)
 *     Shape C (multi-client-agency) → "processes" MUST be in result (always)
 *     Shape A (rollup)              → "processes" IFF research carries the cross-
 *                                     portfolio-process signal (see isWedgeAdmissibleForA)
 *     Shape "neither"               → wedge rule still evaluated (AC-4.4-2 edge case);
 *                                     treated as Shape A (conservative, matches the
 *                                     rollup-skip curatorNote default)
 *
 *   The ONLY path that may exclude "processes" is Shape A (or "neither") without
 *   the cross-portfolio-process signal.  That exclusion is an explicitly asserted
 *   branch — not a fallthrough (see wedgeAdmissibility below).
 *
 * SCORING / ORDERING (AC-4.4-4):
 *   Candidates are the entries from SCENE_CATALOG_DATA whose icpMeta.icpShapes
 *   includes the resolved shape.  For "neither" we use a safe minimal default set
 *   (scenes available for all shapes).  The wedge is injected if admissible.
 *   Candidates are sorted by ascending curationPriority (lower number = higher
 *   priority = appears first).  Ties broken by lexicographic id (deterministic).
 *   Top-3 are selected; the wedge is retained within the 3-scene cap.
 *
 * CROSS-PORTFOLIO-PROCESS SIGNAL (AC-4.4-2 / Shape-A wedge condition):
 *   Detected via isWedgeAdmissibleForA(research).  The function checks for:
 *     1. presenterContext.demoAngleHint containing "process" (presenter declared it)
 *     2. presenterContext.notes containing "cross-portfolio process" or
 *        "cross-entity process" (presenter noted it)
 *     3. industrySignals.subVerticals containing any entry with "process"
 *   Any match → signal present → wedge admitted for Shape A.
 *   Absence of all three → signal absent → wedge explicitly excluded for Shape A.
 *   This is a separately testable pure function (goldens at B-5).
 */

import type { IcpClassification } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import { SCENE_CATALOG, type SceneEntry } from "@/modules/scene-catalog/index.js";
import type { ValueMomentSelection } from "./types.js";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** The catalog id of the cross-entity-process wedge scene (AC-4.4-2). */
const WEDGE_ID = "processes" as const;

/** Maximum number of scenes to select (AC-4.4-1). */
const MAX_SCENES = 3;

// ---------------------------------------------------------------------------
// Wedge admissibility — separately testable (AC-4.4-2)
// ---------------------------------------------------------------------------

/**
 * isWedgeAdmissibleForA — pure predicate for the Shape-A wedge condition.
 *
 * Returns true iff the ResearchInput carries a cross-portfolio-process signal.
 * This is the ONLY gate that determines whether the wedge is included for
 * Shape A (rollup) or "neither".  Explicitly returning false is the asserted
 * exclusion path required by AC-4.4-2.
 *
 * Signals checked (any one is sufficient):
 *   - presenterContext.demoAngleHint contains the word "process" (case-insensitive)
 *   - presenterContext.notes contains "cross-portfolio process" OR
 *     "cross-entity process" (case-insensitive)
 *   - industrySignals.subVerticals has any entry containing "process"
 *     (case-insensitive)
 *
 * Separately testable: this function is exported so B-5 test-automator can
 * write targeted goldens without exercising the full selector pipeline.
 */
export function isWedgeAdmissibleForA(research: ResearchInput): boolean {
  const hint = research.presenterContext?.demoAngleHint ?? "";
  if (hint.toLowerCase().includes("process")) {
    return true;
  }

  const notes = research.presenterContext?.notes ?? "";
  const notesLower = notes.toLowerCase();
  if (
    notesLower.includes("cross-portfolio process") ||
    notesLower.includes("cross-entity process")
  ) {
    return true;
  }

  const subVerticals = research.industrySignals?.subVerticals ?? [];
  for (const sv of subVerticals) {
    if (sv.toLowerCase().includes("process")) {
      return true;
    }
  }

  return false;
}

// ---------------------------------------------------------------------------
// Wedge admissibility dispatch — the AC-4.4-2 gate
// ---------------------------------------------------------------------------

/**
 * wedgeAdmissibility — encodes the full AC-4.4-2 admissibility matrix.
 *
 * Returns an object { admitted, rationale } so every branch is traceable.
 *
 * Shape B → admitted: true  (always — catalog: "Strong for enterprise")
 * Shape C → admitted: true  (always — catalog: "Strong for agencies")
 * Shape A → admitted: iff isWedgeAdmissibleForA(research) (catalog: "Skip for
 *            rollups unless presenter has a cross-portfolio process story")
 * neither → treated as Shape A (conservative rollup-skip default)
 *
 * The false branch for Shape A / neither is explicitly returned here — it is NOT
 * a fallthrough (AC-4.4-2 assertion requirement).
 */
function wedgeAdmissibility(
  shape: IcpClassification["shape"],
  research: ResearchInput,
): { admitted: boolean; rationale: string } {
  switch (shape) {
    case "B-complex-enterprise":
      return {
        admitted: true,
        rationale: "Shape B: processes always admitted (enterprise multi-team deal processes).",
      };

    case "C-multi-client-agency":
      return {
        admitted: true,
        rationale: "Shape C: processes always admitted (agency multi-client project gates).",
      };

    case "A-rollup": {
      // Explicit branch — not a fallthrough.
      const hasSignal = isWedgeAdmissibleForA(research);
      if (hasSignal) {
        return {
          admitted: true,
          rationale:
            "Shape A: processes admitted — research carries cross-portfolio-process signal.",
        };
      }
      // Asserted exclusion: the only valid path that excludes "processes" (AC-4.4-2).
      return {
        admitted: false,
        rationale:
          "Shape A: processes excluded — no cross-portfolio-process signal in research (asserted exclusion, AC-4.4-2).",
      };
    }

    case "neither": {
      // Conservative default: treat "neither" as rollup-skip (same as Shape A).
      // Explicit branch — not a fallthrough.
      const hasSignal = isWedgeAdmissibleForA(research);
      if (hasSignal) {
        return {
          admitted: true,
          rationale:
            "Shape neither: processes admitted — research carries cross-portfolio-process signal (conservative Shape-A rule applied).",
        };
      }
      return {
        admitted: false,
        rationale:
          "Shape neither: processes excluded — no cross-portfolio-process signal in research (asserted exclusion, conservative Shape-A rule).",
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Candidate resolution
// ---------------------------------------------------------------------------

/**
 * candidateEntries — return catalog entries eligible for selection.
 *
 * For a known shape (A/B/C): entries whose icpMeta.icpShapes includes the shape.
 * For "neither": entries available for any shape (icpShapes non-empty), excluding
 * launcher which is never a selectable value-moment.
 */
function candidateEntries(
  allEntries: readonly SceneEntry[],
  shape: IcpClassification["shape"],
): SceneEntry[] {
  if (shape === "neither") {
    return allEntries.filter((e) => e.icpMeta.icpShapes.length > 0);
  }
  return allEntries.filter((e) => e.icpMeta.icpShapes.includes(shape));
}

// ---------------------------------------------------------------------------
// Deterministic sort (AC-4.4-3)
// ---------------------------------------------------------------------------

/**
 * sortCandidates — stable, deterministic sort over SceneEntry[].
 *
 * Primary key: icpMeta.curationPriority ascending (lower = higher priority).
 * Tie-break: lexicographic id ascending (string sort; no locale dependency).
 *
 * This function introduces no Date, Math.random, or locale-dependent comparison.
 */
function sortCandidates(entries: SceneEntry[]): SceneEntry[] {
  return [...entries].sort((a, b) => {
    const pDiff = a.icpMeta.curationPriority - b.icpMeta.curationPriority;
    if (pDiff !== 0) return pDiff;
    // Tie-break: lexicographic id (stable across engines)
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

// ---------------------------------------------------------------------------
// Top-k selection with wedge retention (AC-4.4-1, AC-4.4-2, AC-4.4-4)
// ---------------------------------------------------------------------------

/**
 * selectTopK — select up to MAX_SCENES ids, retaining the wedge if admitted.
 *
 * Algorithm:
 *   1. Sort shape-filtered candidates deterministically.
 *   2. If wedge is admitted and not already in sorted top-k, inject it.
 *      The wedge is looked up from allEntries (full catalog) because its
 *      icpShapes may not include Shape A — yet it must be injectable when
 *      the presenter's cross-portfolio-process signal activates it (AC-4.4-2).
 *      - If top-k has room (< MAX_SCENES), append.
 *      - If top-k is full, replace the last (lowest-priority) entry.
 *      - Then re-sort the retained set to restore priority order.
 *   3. Return the first MAX_SCENES ids.
 *
 * Wedge retention within the cap is deterministic and wedge-safe.
 *
 * @param sorted     — shape-filtered, priority-sorted candidates
 * @param allEntries — full catalog entries (for cross-shape wedge lookup)
 * @param wedgeId    — the catalog id of the wedge scene
 * @param wedgeAdmitted — whether the wedge is admissible per AC-4.4-2 matrix
 */
function selectTopK(
  sorted: SceneEntry[],
  allEntries: readonly SceneEntry[],
  wedgeId: string,
  wedgeAdmitted: boolean,
): string[] {
  // Take the best MAX_SCENES candidates from the sorted list
  const topK = sorted.slice(0, MAX_SCENES);

  const wedgeAlreadyPresent = topK.some((e) => e.id === wedgeId);

  if (wedgeAdmitted && !wedgeAlreadyPresent) {
    // Look up from the FULL catalog — the wedge may not be in shape-filtered sorted
    // (e.g. "processes" has icpShapes:["B","C"] so it is absent from Shape-A candidates,
    //  yet must be injected when the cross-portfolio-process signal is present — AC-4.4-2)
    const wedgeEntry = allEntries.find((e) => e.id === wedgeId);
    if (wedgeEntry !== undefined) {
      if (topK.length < MAX_SCENES) {
        // Room available — append
        topK.push(wedgeEntry);
      } else {
        // Full — replace last (lowest priority after sort)
        topK[MAX_SCENES - 1] = wedgeEntry;
      }
      // Re-sort after injection to restore priority order
      topK.sort((a, b) => {
        const pDiff = a.icpMeta.curationPriority - b.icpMeta.curationPriority;
        if (pDiff !== 0) return pDiff;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
    }
  }

  return topK.map((e) => e.id);
}

// ---------------------------------------------------------------------------
// Public selector
// ---------------------------------------------------------------------------

/**
 * selectValueMoments — pure deterministic selector.
 *
 * Given an IcpClassification + ResearchInput, returns a ValueMomentSelection
 * with an ordered list of 1–3 scene ids drawn from SCENE_CATALOG_DATA.
 *
 * Satisfies:
 *   AC-4.4-1: result length ∈ [1,3]; every id exists in catalog.
 *   AC-4.4-2: wedge ("processes") admitted per wedgeAdmissibility matrix.
 *   AC-4.4-3: no Date/random/locale/key-order — fully deterministic.
 *   AC-4.4-4: candidates filtered by icpMeta.icpShapes; catalog fit honored.
 *
 * @param classification — IcpClassification from icp-classifier
 * @param research       — ResearchInput from research-input (or research-adapter)
 * @returns ValueMomentSelection with ordered sceneIds, wedgeIncluded flag, rationale
 * @throws never — falls back to a safe minimal default if catalog is unexpectedly empty
 */
export function selectValueMoments(
  classification: IcpClassification,
  research: ResearchInput,
): ValueMomentSelection {
  const { shape } = classification;

  // 1. Resolve wedge admissibility (AC-4.4-2)
  const { admitted: wedgeAdmitted, rationale: wedgeRationale } = wedgeAdmissibility(
    shape,
    research,
  );

  // 2. Build candidate list (AC-4.4-4 — catalog fit by shape)
  const allEntries = SCENE_CATALOG.entries;
  const candidates = candidateEntries(allEntries, shape);

  // 3. Deterministic sort (AC-4.4-3)
  const sorted = sortCandidates(candidates);

  // 4. Select top-k with wedge retention (AC-4.4-1, AC-4.4-2)
  //    Pass allEntries so selectTopK can find the wedge even when absent from
  //    shape-filtered candidates (e.g. "processes" icpShapes:["B","C"] is not
  //    in Shape-A candidates but must be injected when the signal fires — AC-4.4-2).
  let ids = selectTopK(sorted, allEntries, WEDGE_ID, wedgeAdmitted);

  // 5. Safety net for misconfigured catalog (unreachable under correct catalog)
  if (ids.length === 0) {
    const fallback = allEntries.find((e) => e.icpMeta.icpShapes.length > 0);
    ids = fallback !== undefined ? [fallback.id] : [WEDGE_ID];
  }

  // 6. Enforce 1–3 bound and cast to non-empty tuple (AC-4.4-1)
  const bounded = ids.slice(0, MAX_SCENES);
  if (bounded.length === 0) {
    throw new Error("value-moment-selector: selection produced 0 scenes (unreachable)");
  }

  const sceneIds = bounded as [string, ...string[]];
  const rationale = `shape=${shape} | ${wedgeRationale} | selected=[${sceneIds.join(",")}]`;

  return { sceneIds, wedgeIncluded: wedgeAdmitted, rationale };
}
