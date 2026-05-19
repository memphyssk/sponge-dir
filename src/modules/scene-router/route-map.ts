/**
 * scene-router/route-map.ts — buildRouteMap() implementation.
 *
 * PD-W6-ROUTING-1: this function is the SOLE producer of the scene route table.
 * router.tsx spreads the result as dynamic scene children — zero retained
 * hardcoded scene path literals.
 *
 * B-3 react-specialist implementation against the locked B-1 signature.
 */

import {
  assertNoDuplicateIds,
  getRegisteredRoutes,
  SCENE_CATALOG,
} from "../scene-catalog/index.js";
import type { BuildRouteMap, RouteMap } from "./index.js";
import { RouteMapSchema } from "./schema.js";

/**
 * buildRouteMap — iterates SCENE_CATALOG.entries and produces one RouteMapEntry
 * per catalog entry. Calls assertNoDuplicateIds() first, then validates the
 * result with RouteMapSchema.parse() to catch structural violations at load time.
 *
 * @returns RouteMap — validated non-empty array of RouteMapEntry.
 * @throws if catalog contains duplicates, an unregistered route, or if the
 *         resulting array fails RouteMapSchema validation.
 */
export const buildRouteMap: BuildRouteMap = (): RouteMap => {
  assertNoDuplicateIds();

  const registeredRoutes = getRegisteredRoutes();

  const entries = SCENE_CATALOG.entries.map((entry) => {
    if (!registeredRoutes.has(entry.route)) {
      throw new Error(
        `buildRouteMap: scene "${entry.id}" has route "${entry.route}" which is not in SceneRouteSchema. ` +
          "Update scene-catalog or SceneRouteSchema.",
      );
    }
    return {
      sceneId: entry.id,
      route: entry.route,
      requiresEntityId: entry.requiresEntityId,
      title: entry.title,
    };
  });

  return RouteMapSchema.parse(entries);
};
