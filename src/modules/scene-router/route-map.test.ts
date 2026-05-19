/**
 * route-map.test.ts — TM 3.2 buildRouteMap() coverage
 *
 * Verifies:
 *   - Returns exactly one RouteMapEntry per SCENE_CATALOG.entries (11)
 *   - Result passes RouteMapSchema (non-empty)
 *   - No duplicate sceneId in result
 *   - entity-detail carries requiresEntityId:true and route "/entity/:id"
 *   - launcher carries route "/"
 *   - Every entry has a non-empty sceneId and title
 */

import { describe, expect, it } from "vitest";
import { SCENE_CATALOG } from "../scene-catalog/index.js";
import { buildRouteMap, RouteMapSchema } from "./index.js";

describe("buildRouteMap()", () => {
  it("returns exactly one RouteMapEntry per SCENE_CATALOG.entries (11 entries)", () => {
    const routeMap = buildRouteMap();
    expect(routeMap).toHaveLength(SCENE_CATALOG.entries.length);
    expect(routeMap).toHaveLength(11);
  });

  it("result passes RouteMapSchema (non-empty, all entries valid)", () => {
    const routeMap = buildRouteMap();
    expect(() => RouteMapSchema.parse(routeMap)).not.toThrow();
  });

  it("no duplicate sceneId in result", () => {
    const routeMap = buildRouteMap();
    const ids = routeMap.map((e) => e.sceneId);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it('entity-detail entry carries requiresEntityId:true and route "/entity/:id"', () => {
    const routeMap = buildRouteMap();
    const entry = routeMap.find((e) => e.sceneId === "entity-detail");
    expect(entry).toBeDefined();
    expect(entry?.requiresEntityId).toBe(true);
    expect(entry?.route).toBe("/entity/:id");
  });

  it('launcher entry carries route "/"', () => {
    const routeMap = buildRouteMap();
    const entry = routeMap.find((e) => e.sceneId === "launcher");
    expect(entry).toBeDefined();
    expect(entry?.route).toBe("/");
  });

  it("every entry has a non-empty sceneId and title", () => {
    const routeMap = buildRouteMap();
    for (const entry of routeMap) {
      expect(entry.sceneId.length).toBeGreaterThan(0);
      expect(entry.title.length).toBeGreaterThan(0);
    }
  });

  it("every catalog entry is represented — sceneIds from route map match catalog ids", () => {
    const routeMap = buildRouteMap();
    const routeMapIds = new Set(routeMap.map((e) => e.sceneId));
    for (const entry of SCENE_CATALOG.entries) {
      expect(
        routeMapIds.has(entry.id),
        `catalog entry "${entry.id}" missing from buildRouteMap() result`,
      ).toBe(true);
    }
  });

  it("is deterministic — same result on repeated calls", () => {
    const first = buildRouteMap();
    const second = buildRouteMap();
    expect(first).toEqual(second);
  });
});
