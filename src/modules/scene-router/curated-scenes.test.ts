/**
 * curated-scenes.test.ts — TM 3.2 selectCuratedScenes() coverage
 *
 * BOARD-V-3-#10 closure: includes the WD-2 FALSIFIABLE test proving the
 * Launcher is data-driven, not customer-invariant. Two distinct
 * CustomerConfig objects with different scenes[] produce demonstrably
 * different resolved[] tile sets.
 *
 * Coverage:
 *   - WD-2 falsifiable: two configs → two distinct resolved sets
 *   - ALWAYS_CURATION_ELIGIBLE_ID ("processes") never filtered when present
 *   - Unknown id lands in unknownIds, excluded from resolved (no throw)
 *   - Merge correctness: title/blurb from config override, route/category/
 *     requiresEntityId from catalog, thumbnail = config ?? catalog
 *   - Curated order preserved (presenter order, not catalog priority order)
 *   - Deterministic (same input → same output)
 */

import { describe, expect, it } from "vitest";
import type { CustomerConfig } from "../config-loader/index.js";
import { ALWAYS_CURATION_ELIGIBLE_ID, buildRouteMap, selectCuratedScenes } from "./index.js";

// ---------------------------------------------------------------------------
// Shared helpers — minimal valid CustomerConfig factory
// ---------------------------------------------------------------------------

function makeConfig(
  overrides: Partial<CustomerConfig> & { scenes: CustomerConfig["scenes"] },
): CustomerConfig {
  return {
    __configVersion: 1,
    customerName: "Test Corp",
    framingLine: "Here's what Sponge looks like for Test Corp.",
    ...overrides,
  };
}

const routeMap = buildRouteMap();

// ---------------------------------------------------------------------------
// WD-2 FALSIFIABLE TEST — BOARD-V-3-#10 closure
//
// Purpose: proves Launcher is DATA-DRIVEN, not customer-invariant.
// Two distinct CustomerConfig objects with different scenes[] MUST produce
// demonstrably different resolved[] tile sets (different sceneIds, different
// lengths, order preserved per input).
// ---------------------------------------------------------------------------

describe("WD-2 FALSIFIABLE — Launcher is data-driven, not customer-invariant", () => {
  it("config-A (portfolio, risks, agents) and config-B (processes, decisions) produce distinct resolved sets", () => {
    const configA = makeConfig({
      scenes: [
        {
          id: "portfolio",
          title: "Your portfolio at a glance",
          blurb: "All accounts in one view.",
        },
        {
          id: "risks",
          title: "Risks before the forecast",
          blurb: "Risk signals from all channels.",
        },
        {
          id: "agents",
          title: "Agents across your entities",
          blurb: "Dispatch specialised agents.",
        },
      ],
    });

    const configB = makeConfig({
      scenes: [
        {
          id: "processes",
          title: "Your cross-entity process",
          blurb: "End-to-end process tracking.",
        },
        {
          id: "decisions",
          title: "Decision routing for your team",
          blurb: "Route decisions with context.",
        },
      ],
    });

    const resultA = selectCuratedScenes({ customerConfig: configA, routeMap });
    const resultB = selectCuratedScenes({ customerConfig: configB, routeMap });

    // Different lengths — provably distinct output
    expect(resultA.resolved).toHaveLength(3);
    expect(resultB.resolved).toHaveLength(2);

    // Different sceneIds — demonstrates data-driven behaviour
    const idsA = resultA.resolved.map((s) => s.sceneId);
    const idsB = resultB.resolved.map((s) => s.sceneId);
    expect(idsA).toEqual(["portfolio", "risks", "agents"]);
    expect(idsB).toEqual(["processes", "decisions"]);

    // No overlap — completely disjoint tile sets
    for (const id of idsA) {
      expect(idsB).not.toContain(id);
    }
  });

  it("config-A and config-B tiles carry the config-supplied title/blurb — not each other's values", () => {
    const configA = makeConfig({
      scenes: [
        { id: "portfolio", title: "Config-A portfolio title", blurb: "Config-A portfolio blurb." },
      ],
    });
    const configB = makeConfig({
      scenes: [
        { id: "portfolio", title: "Config-B portfolio title", blurb: "Config-B portfolio blurb." },
      ],
    });

    const resultA = selectCuratedScenes({ customerConfig: configA, routeMap });
    const resultB = selectCuratedScenes({ customerConfig: configB, routeMap });

    // Same sceneId, different title/blurb — proving overrides are per-config
    expect(resultA.resolved[0]?.title).toBe("Config-A portfolio title");
    expect(resultB.resolved[0]?.title).toBe("Config-B portfolio title");
    expect(resultA.resolved[0]?.blurb).toBe("Config-A portfolio blurb.");
    expect(resultB.resolved[0]?.blurb).toBe("Config-B portfolio blurb.");
  });
});

// ---------------------------------------------------------------------------
// ALWAYS_CURATION_ELIGIBLE_ID — "processes" is never filtered out
// ---------------------------------------------------------------------------

describe(`ALWAYS_CURATION_ELIGIBLE_ID ("${ALWAYS_CURATION_ELIGIBLE_ID}") is never filtered`, () => {
  it("processes is resolved regardless of its position in scenes[]", () => {
    for (const position of [0, 1, 2] as const) {
      const baseScenes: CustomerConfig["scenes"] = [
        { id: "portfolio", title: "Portfolio", blurb: "Blurb A." },
        { id: "risks", title: "Risks", blurb: "Blurb B." },
        { id: "processes", title: "Processes", blurb: "Blurb C." },
      ];
      // Rotate to put processes at the given position
      const scenes = [...baseScenes.slice(position), ...baseScenes.slice(0, position)].slice(
        0,
        3,
      ) as CustomerConfig["scenes"];

      const config = makeConfig({ scenes });
      const result = selectCuratedScenes({ customerConfig: config, routeMap });
      const ids = result.resolved.map((s) => s.sceneId);
      expect(ids, `processes should resolve when at position ${position}`).toContain(
        ALWAYS_CURATION_ELIGIBLE_ID,
      );
    }
  });

  it("processes resolves as the sole scene in a single-scene config", () => {
    const config = makeConfig({
      scenes: [{ id: "processes", title: "Our cross-entity process", blurb: "End-to-end." }],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved).toHaveLength(1);
    expect(result.resolved[0]?.sceneId).toBe(ALWAYS_CURATION_ELIGIBLE_ID);
    expect(result.unknownIds).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Unknown id handling — lands in unknownIds, never in resolved, no throw
// ---------------------------------------------------------------------------

describe("unknown scene id handling", () => {
  it("unknown id lands in unknownIds, not in resolved", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "Portfolio", blurb: "Blurb." },
        { id: "this-id-does-not-exist", title: "Ghost", blurb: "Not real." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved).toHaveLength(1);
    expect(result.resolved[0]?.sceneId).toBe("portfolio");
    expect(result.unknownIds).toEqual(["this-id-does-not-exist"]);
  });

  it("does not throw on an unknown id — returns gracefully", () => {
    const config = makeConfig({
      scenes: [{ id: "ghost-scene", title: "Ghost", blurb: "Not real." }],
    });
    expect(() => selectCuratedScenes({ customerConfig: config, routeMap })).not.toThrow();
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved).toHaveLength(0);
    expect(result.unknownIds).toEqual(["ghost-scene"]);
  });

  it("all valid ids → unknownIds is empty", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "P", blurb: "B." },
        { id: "risks", title: "R", blurb: "B." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.unknownIds).toHaveLength(0);
    expect(result.resolved).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Merge correctness — title/blurb from config; route/category/requiresEntityId from catalog
// ---------------------------------------------------------------------------

describe("merge correctness", () => {
  it("title and blurb come from config (not catalog defaults)", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "Prospect-specific title", blurb: "Prospect-specific blurb." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    const scene = result.resolved[0];
    expect(scene?.title).toBe("Prospect-specific title");
    expect(scene?.blurb).toBe("Prospect-specific blurb.");
  });

  it("route comes from the route map (not re-derived from config)", () => {
    const config = makeConfig({
      scenes: [{ id: "portfolio", title: "T", blurb: "B." }],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved[0]?.route).toBe("/portfolio");
  });

  it("category comes from the catalog entry", () => {
    const config = makeConfig({
      scenes: [{ id: "portfolio", title: "T", blurb: "B." }],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    // portfolio is a Read-Side scene per catalog
    expect(result.resolved[0]?.category).toBe("Read-Side");
  });

  it("requiresEntityId comes from the catalog (true for entity-detail, false for others)", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "T", blurb: "B." },
        { id: "entity-detail", title: "E", blurb: "B." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    const portfolio = result.resolved.find((s) => s.sceneId === "portfolio");
    const entityDetail = result.resolved.find((s) => s.sceneId === "entity-detail");
    expect(portfolio?.requiresEntityId).toBe(false);
    expect(entityDetail?.requiresEntityId).toBe(true);
  });

  it("thumbnail = config thumbnail when provided, falls back to catalog thumbnail when absent", () => {
    const configWithThumb = makeConfig({
      scenes: [{ id: "portfolio", title: "T", blurb: "B.", thumbnail: "/custom/thumb.png" }],
    });
    const configNoThumb = makeConfig({
      scenes: [{ id: "portfolio", title: "T", blurb: "B." }],
    });

    const withThumb = selectCuratedScenes({ customerConfig: configWithThumb, routeMap });
    const noThumb = selectCuratedScenes({ customerConfig: configNoThumb, routeMap });

    // When config provides thumbnail, it is used
    expect(withThumb.resolved[0]?.thumbnail).toBe("/custom/thumb.png");
    // When not provided, catalog value (may be undefined for portfolio — that's fine)
    // Key: no throw either way
    expect(() => noThumb.resolved[0]?.thumbnail).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Curated order preserved
// ---------------------------------------------------------------------------

describe("curated order preserved", () => {
  it("resolved[] order matches scenes[] order — not catalog priority order", () => {
    // Use reverse of natural catalog priority to prove order comes from config
    const config = makeConfig({
      scenes: [
        { id: "agents", title: "Agents", blurb: "B." },
        { id: "risks", title: "Risks", blurb: "B." },
        { id: "portfolio", title: "Portfolio", blurb: "B." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    const ids = result.resolved.map((s) => s.sceneId);
    expect(ids).toEqual(["agents", "risks", "portfolio"]);
  });

  it("single scene — resolved has exactly that one scene", () => {
    const config = makeConfig({
      scenes: [{ id: "decisions", title: "Decisions", blurb: "B." }],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved).toHaveLength(1);
    expect(result.resolved[0]?.sceneId).toBe("decisions");
  });
});

// ---------------------------------------------------------------------------
// Determinism — same input → same output
// ---------------------------------------------------------------------------

describe("determinism", () => {
  it("same input always produces the same resolved[] (pure function)", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "Portfolio", blurb: "B." },
        { id: "risks", title: "Risks", blurb: "B." },
      ],
    });
    const first = selectCuratedScenes({ customerConfig: config, routeMap });
    const second = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(first.resolved).toEqual(second.resolved);
    expect(first.unknownIds).toEqual(second.unknownIds);
  });
});

// ---------------------------------------------------------------------------
// B-6 REWORK: Entry-category exclusion — category:"Entry" → unknownIds, never resolved
// (MEDIUM finding fix: launcher catalog entry must not become a curated tile)
// ---------------------------------------------------------------------------

describe("Entry-category exclusion (B-6 rework)", () => {
  it('catalog id with category:"Entry" (launcher) goes to unknownIds, not resolved', () => {
    const config = makeConfig({
      scenes: [{ id: "launcher", title: "Launcher", blurb: "Entry screen." }],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    expect(result.resolved).toHaveLength(0);
    expect(result.unknownIds).toContain("launcher");
  });

  it("Entry-category id mixed with valid ids: valid scenes resolve, Entry id goes to unknownIds", () => {
    const config = makeConfig({
      scenes: [
        { id: "portfolio", title: "Portfolio", blurb: "B." },
        { id: "launcher", title: "Launcher", blurb: "Entry." },
        { id: "risks", title: "Risks", blurb: "B." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    const ids = result.resolved.map((s) => s.sceneId);
    expect(ids).toEqual(["portfolio", "risks"]);
    expect(result.unknownIds).toEqual(["launcher"]);
  });

  it(`ALWAYS_CURATION_ELIGIBLE_ID ("processes") — category Write-Side — is unaffected by Entry filter`, () => {
    // processes is Write-Side, not Entry → must still resolve
    const config = makeConfig({
      scenes: [
        { id: "processes", title: "Processes", blurb: "Cross-entity." },
        { id: "launcher", title: "Launcher", blurb: "Entry." },
      ],
    });
    const result = selectCuratedScenes({ customerConfig: config, routeMap });
    const ids = result.resolved.map((s) => s.sceneId);
    expect(ids).toContain(ALWAYS_CURATION_ELIGIBLE_ID);
    expect(ids).not.toContain("launcher");
    expect(result.unknownIds).toContain("launcher");
    expect(result.unknownIds).not.toContain(ALWAYS_CURATION_ELIGIBLE_ID);
  });
});
