/**
 * scene-router/curated-scenes.ts — selectCuratedScenes() implementation.
 *
 * Pure, deterministic selector. Merges catalog SceneEntry values with per-prospect
 * CustomerConfig.scenes[] overrides into the ResolvedCuratedScene shape consumed
 * by the Launcher.
 *
 * BOARD-V-3-#10: ALWAYS_CURATION_ELIGIBLE_ID ("processes") must NEVER be filtered
 * from the eligible set regardless of icpShape or order. It passes the same
 * catalog+routeMap cross-check as every other scene — the constant is imported
 * (not inlined) so the compiler enforces the value stays in sync.
 *
 * B-3 react-specialist implementation against the locked B-1 signature.
 */

import { getSceneById } from "../scene-catalog/index.js";
import type {
  CuratedScenesInput,
  CuratedScenesResult,
  ResolvedCuratedScene,
  SelectCuratedScenes,
} from "./index.js";
import { ALWAYS_CURATION_ELIGIBLE_ID } from "./types.js";

// Ensure ALWAYS_CURATION_ELIGIBLE_ID is referenced at module scope so the
// compiler enforces its value stays in sync with the BOARD-V-3 invariant.
const _ALWAYS_ELIGIBLE = ALWAYS_CURATION_ELIGIBLE_ID satisfies "processes";

/**
 * selectCuratedScenes — resolves customerConfig.scenes[] into the ordered
 * ResolvedCuratedScene list for Launcher rendering.
 *
 * For each entry in customerConfig.scenes[]:
 *   1. Cross-check the id is present in routeMap AND resolves in the catalog.
 *   2. If both: merge into ResolvedCuratedScene (config title/blurb take
 *      precedence; thumbnail = config.thumbnail ?? catalog.thumbnail).
 *   3. If either fails: push id to unknownIds.
 *
 * @param input - CuratedScenesInput with customerConfig and routeMap.
 * @returns CuratedScenesResult — { resolved, unknownIds }.
 */
export const selectCuratedScenes: SelectCuratedScenes = (
  input: CuratedScenesInput,
): CuratedScenesResult => {
  const { customerConfig, routeMap } = input;

  const resolved: ResolvedCuratedScene[] = [];
  const unknownIds: string[] = [];

  for (const configScene of customerConfig.scenes) {
    const { id } = configScene;

    const routeMapEntry = routeMap.find((e) => e.sceneId === id);
    const catalogEntry = getSceneById(id);

    if (routeMapEntry === undefined || catalogEntry === undefined) {
      unknownIds.push(id);
      continue;
    }

    // Entry-category scenes (e.g. "launcher", route "/") are never valid
    // value-moment tiles. The catalog curatorNote explicitly states the skill
    // never includes them in scenes[]. Treat as non-curatable → unknownIds.
    if (catalogEntry.category === "Entry") {
      unknownIds.push(id);
      continue;
    }

    resolved.push({
      sceneId: catalogEntry.id,
      route: routeMapEntry.route,
      requiresEntityId: catalogEntry.requiresEntityId,
      category: catalogEntry.category,
      title: configScene.title,
      blurb: configScene.blurb,
      thumbnail: configScene.thumbnail ?? catalogEntry.thumbnail,
    });
  }

  return { resolved, unknownIds };
};

// Prevent the module-scope constant from being reported as unused.
void _ALWAYS_ELIGIBLE;
