/**
 * scene-catalog/lookup.ts — validated catalog singleton and typed lookup helpers.
 *
 * The catalog data is Zod-parsed once at module load, so any structural
 * inconsistency (e.g., a catalog entry with an invalid route literal) is caught
 * immediately rather than silently at render time.
 *
 * All exported helpers are pure functions — deterministic, no side-effects,
 * unit-testable without mocking.
 */

import { SCENE_CATALOG_DATA } from "./catalog.js";
import { type IcpShape, type SceneCatalog, SceneCatalogSchema, type SceneEntry } from "./schema.js";

// ---------------------------------------------------------------------------
// Validated singleton — parse once at module load
// ---------------------------------------------------------------------------

/**
 * SCENE_CATALOG — the Zod-validated catalog singleton.
 *
 * SceneCatalogSchema.parse() runs at import time so any structural violation
 * (wrong __catalogVersion, missing required field, out-of-range curationPriority)
 * surfaces as a thrown ZodError at startup rather than a silent runtime defect.
 *
 * Consumer: config-loader imports SCENE_CATALOG to resolve scenes[].id.
 * Consumer (skill, M4): skill imports the vendored SCENE_CATALOG to build its
 * value-moment selector.
 */
export const SCENE_CATALOG: SceneCatalog = SceneCatalogSchema.parse(SCENE_CATALOG_DATA);

// ---------------------------------------------------------------------------
// Typed lookup helpers
// ---------------------------------------------------------------------------

/**
 * getSceneById — look up a scene entry by its stable id.
 *
 * Returns `undefined` when the id is not in the catalog. Callers (config-loader)
 * treat an unresolved id as a curation error — an explicit undefined return (not
 * a thrown exception) lets callers surface a named error to the presenter.
 *
 * Consumer: config-loader validates that every CustomerConfig.scenes[].id
 * resolves to a catalog entry; returns undefined for unknown ids (not silent).
 *
 * @param id - The scene id to look up (e.g. "portfolio", "risks").
 * @returns The matching SceneEntry, or undefined if the id is not in the catalog.
 */
export function getSceneById(id: string): SceneEntry | undefined {
  return SCENE_CATALOG.entries.find((entry) => entry.id === id);
}

/**
 * isValidSceneId — type-guard that confirms an id resolves to a catalog entry.
 *
 * Consumer: config-loader's scenes[].id validation loop; config-loader uses
 * this to collect all invalid ids and surface a single named error to the
 * presenter rather than crashing on the first miss.
 *
 * @param id - The scene id to validate.
 * @returns true when the id is present in the catalog.
 */
export function isValidSceneId(id: string): boolean {
  return SCENE_CATALOG.entries.some((entry) => entry.id === id);
}

/**
 * getScenesByIcpShape — return all scene entries appropriate for a given ICP shape.
 *
 * Excludes the Launcher entry (icpShapes[] empty) and any entry that does not
 * include the requested shape. Results are sorted ascending by
 * icpMeta.curationPriority so the first element is the skill's top pick.
 *
 * Consumer: customer-config skill (M4) calls this to get a ranked list of
 * candidate scenes for the classified prospect shape, then picks 1–3.
 *
 * @param shape - The IcpShape to filter by.
 * @returns SceneEntry[] sorted by curationPriority ascending (top pick first).
 */
export function getScenesByIcpShape(shape: IcpShape): SceneEntry[] {
  return SCENE_CATALOG.entries
    .filter((entry) => entry.icpMeta.icpShapes.includes(shape))
    .sort((a, b) => a.icpMeta.curationPriority - b.icpMeta.curationPriority);
}

// ---------------------------------------------------------------------------
// Lookup helpers added at B-3 (scene-catalog-finalize)
// ---------------------------------------------------------------------------

/**
 * ResolveCuratedScenesResult — result of resolving a CustomerConfig.scenes[] list.
 *
 * Separates successfully resolved entries from unknown ids so the config-loader
 * can surface a single named error for all curation mistakes rather than crashing
 * on the first unknown id.
 *
 * Consumer: config-loader (B-3) uses this to validate all scenes[].id values
 * after Zod-parsing config.json; unknown ids surface the "unknown-scene-id"
 * error kind defined in config-loader/types.ts.
 */
export type ResolveCuratedScenesResult = {
  /** Scene entries that resolved successfully — in the same order as the input. */
  readonly resolved: SceneEntry[];
  /** Scene ids that did not resolve to any catalog entry — named curation errors. */
  readonly unknownIds: string[];
};

/**
 * resolveCuratedScenes — resolve a CustomerConfig.scenes[] id list against the catalog.
 *
 * Iterates the supplied scene-config ids and looks each up against the
 * SCENE_CATALOG. Entries that resolve are collected in `resolved` (preserving
 * the presenter's curated order); unresolved ids are collected in `unknownIds`.
 *
 * The caller (config-loader) decides how to handle unknownIds — the spec
 * mandates surfacing a named error, not a silent drop.
 *
 * @param sceneIds - Ordered list of scene ids from CustomerConfig.scenes[].
 * @returns ResolveCuratedScenesResult with resolved entries and unknownIds.
 *
 * @example
 *   const { resolved, unknownIds } = resolveCuratedScenes(["portfolio", "risks", "bad-id"]);
 *   // resolved: [SceneEntry(portfolio), SceneEntry(risks)]
 *   // unknownIds: ["bad-id"]
 */
export function resolveCuratedScenes(sceneIds: readonly string[]): ResolveCuratedScenesResult {
  const resolved: SceneEntry[] = [];
  const unknownIds: string[] = [];

  for (const id of sceneIds) {
    const entry = getSceneById(id);
    if (entry !== undefined) {
      resolved.push(entry);
    } else {
      unknownIds.push(id);
    }
  }

  return { resolved, unknownIds };
}

/**
 * getRegisteredRoutes — return the set of route strings present in the catalog.
 *
 * Used by the route-cross-check test to verify that every catalog entry's
 * route is registered in src/router.tsx. The test compares this set against
 * the actual router's registered paths.
 *
 * Consumer: scene-catalog.test.ts route-cross-check (B-5); also exposed so
 * the skill can enumerate routes without re-parsing the catalog.
 *
 * @returns Set<string> of all route strings in the catalog.
 */
export function getRegisteredRoutes(): Set<string> {
  return new Set(SCENE_CATALOG.entries.map((entry) => entry.route));
}

/**
 * assertNoDuplicateIds — throw if the catalog contains duplicate scene ids.
 *
 * A duplicate id means two entries share the same primary key, which breaks
 * the config-loader's lookup (the first match wins silently). This guard runs
 * at import time via the barrel and is also callable from tests.
 *
 * Consumer: scene-catalog/index.ts calls this at module load;
 * B-5 tests call it explicitly as a contract assertion.
 *
 * @throws Error listing the duplicate ids.
 */
export function assertNoDuplicateIds(): void {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const entry of SCENE_CATALOG.entries) {
    if (seen.has(entry.id)) {
      duplicates.push(entry.id);
    } else {
      seen.add(entry.id);
    }
  }
  if (duplicates.length > 0) {
    throw new Error(
      `scene-catalog: duplicate scene ids detected: ${duplicates.join(", ")}. ` +
        "Each scene entry must have a unique id.",
    );
  }
}
