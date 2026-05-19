/**
 * scene-router/use-active-scene.tsx — useActiveScene() hook implementation.
 *
 * Reads the current URL via react-router-dom useLocation()/useParams() and
 * resolves it to the active scene id, route, and optional entity id.
 *
 * Must be called inside a router context (throws if not, mirroring
 * config-loader's useCustomerConfig() pattern).
 *
 * B-3 react-specialist implementation against the locked B-1 signature.
 */

import { useLocation, useParams } from "react-router-dom";
import type { SceneRoute } from "../scene-catalog/index.js";
import { SCENE_CATALOG } from "../scene-catalog/index.js";
import type { ActiveSceneState, UseActiveScene } from "./index.js";

/**
 * useActiveScene — maps the current URL to ActiveSceneState.
 *
 * Resolution strategy:
 *   1. Read pathname from useLocation() and id param from useParams().
 *   2. Normalize the pathname: strip trailing slash (except "/").
 *   3. Match against SCENE_CATALOG.entries by comparing the route pattern
 *      to the pathname (entity-detail route "/entity/:id" is matched by
 *      prefix "/entity/" + presence of the id param).
 *   4. Return { sceneId, route, entityId, isLoading: false }.
 *   5. Unrecognized paths return { sceneId: undefined, route: undefined, ... }.
 *
 * @throws Error if called outside a router context (react-router-dom throws
 *         from useLocation before this hook body even runs).
 */
export const useActiveScene: UseActiveScene = (): ActiveSceneState => {
  // react-router-dom throws if useLocation is called outside a router context,
  // which satisfies the "must be called inside router context" requirement.
  const location = useLocation();
  const params = useParams<{ id?: string }>();

  const entityId = params.id;

  const pathname = location.pathname;

  // Match the current pathname against catalog entries.
  // For parameterized routes ("/entity/:id"), match by prefix check.
  let matchedSceneId: string | undefined;
  let matchedRoute: SceneRoute | undefined;

  for (const entry of SCENE_CATALOG.entries) {
    if (entry.requiresEntityId) {
      // Pattern: "/entity/:id" — check if pathname starts with the static prefix
      const prefix = entry.route.replace(/:id$/, "");
      if (pathname.startsWith(prefix) && pathname.length > prefix.length) {
        matchedSceneId = entry.id;
        matchedRoute = entry.route;
        break;
      }
    } else {
      // Exact match (normalize: strip trailing slash except for root)
      const normalized = pathname === "/" ? "/" : pathname.replace(/\/$/, "");
      if (entry.route === normalized) {
        matchedSceneId = entry.id;
        matchedRoute = entry.route;
        break;
      }
    }
  }

  return {
    sceneId: matchedSceneId,
    route: matchedRoute,
    entityId,
    isLoading: false,
  };
};
