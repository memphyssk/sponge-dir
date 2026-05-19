/**
 * value-moment-selector/types.ts — own types for this module only.
 *
 * All consumed cross-module types (IcpClassification, ResearchInput, SceneEntry)
 * are imported via their barrels — no hand-redeclare (BOARD-V-2 discipline).
 *
 * modules.md:52: this file is ONLY imported by select.ts and index.ts within
 * this module. No other module imports from here.
 */

/**
 * ValueMomentSelection — the result of selectValueMoments.
 *
 * An ordered list of 1–3 scene ids drawn exclusively from SCENE_CATALOG_DATA.
 * The ordering is deterministic: scene ids appear in ascending curationPriority
 * order with the wedge scene ("processes") forcibly retained when AC-4.4-2
 * admissibility requires it.
 *
 * Invariants (compile-time enforced via branded tuple length, runtime enforced
 * inside selectValueMoments):
 *   - length ∈ [1, 3]  (AC-4.4-1)
 *   - every id ∈ SCENE_CATALOG_DATA.entries[].id  (AC-4.4-1)
 */
export interface ValueMomentSelection {
  /** Ordered scene ids, 1–3 entries, each present in the catalog. */
  readonly sceneIds: readonly [string, ...string[]];
  /**
   * True when the wedge scene ("processes") was forcibly retained because
   * the shape is B or C, or because Shape A carried the cross-portfolio-process
   * signal.  False when the wedge was excluded (the only valid path: Shape A
   * without a cross-portfolio-process signal).
   */
  readonly wedgeIncluded: boolean;
  /**
   * Human-readable rationale string covering which shape drove the selection
   * and whether the wedge was included or explicitly excluded.
   */
  readonly rationale: string;
}
