/**
 * scene-router — contract barrel (B-1).
 *
 * Single source-of-truth export surface for the scene-router module.
 *
 * B-1 scope: types + Zod schemas ONLY. The implementation (buildRouteMap,
 * selectCuratedScenes, useActiveScene hook, React provider) lands at B-3
 * (react-specialist). Consumers import ONLY from this barrel — no direct
 * imports from schema.ts or types.ts.
 *
 * No dual-barrel: this file is the only barrel (wave-5 B-6 #1 lesson).
 * Do NOT create an index.tsx alongside this file.
 *
 * PD-W6-ROUTING-1: scene-router is the SOLE scene-route registrar. The route
 * map produced by buildRouteMap() (B-3) is the only source of scene path
 * children spread into react-router-dom's createBrowserRouter call. No shape
 * exported here invites a parallel hardcoded route array.
 *
 * Consumed-not-modified (BOARD-V-2 frozen):
 *   - data-schema v2: via config-loader's CustomerData / z.infer domains
 *   - config-loader: CustomerConfig, ConfigLoadResult, ConfigLoadSuccess
 *   - scene-catalog: SceneEntry, SceneRoute, SCENE_CATALOG, getSceneById,
 *     resolveCuratedScenes, getRegisteredRoutes
 */

// ---------------------------------------------------------------------------
// Zod schemas — RouteMapEntry, RouteMap, ActiveSceneParam
// ---------------------------------------------------------------------------

export type {
  ActiveSceneParam,
  RouteMap,
  RouteMapEntry,
} from "./schema.js";
export {
  ActiveSceneParamSchema,
  RouteMapEntrySchema,
  RouteMapSchema,
} from "./schema.js";

// ---------------------------------------------------------------------------
// Pure TypeScript contracts — signatures B-3 implements against
// ---------------------------------------------------------------------------

export type {
  ActiveSceneState,
  AlwaysCurationEligibleId,
  BuildRouteMap,
  CuratedScenesInput,
  CuratedScenesResult,
  ResolvedCuratedScene,
  SelectCuratedScenes,
  UseActiveScene,
} from "./types.js";
export { ALWAYS_CURATION_ELIGIBLE_ID } from "./types.js";

// ---------------------------------------------------------------------------
// B-3 implementation values — buildRouteMap, selectCuratedScenes, useActiveScene
// ---------------------------------------------------------------------------

export { selectCuratedScenes } from "./curated-scenes.js";
export { buildRouteMap } from "./route-map.js";
export { useActiveScene } from "./use-active-scene.js";
