/**
 * Launcher.test.tsx — WD-2 data-driven contract (Wave-6 B-5 Verify rewrite)
 *
 * The WD-2 rewrite replaced the old hardcoded Launcher (seed imports,
 * SCENE_CONFIGS, fixture-bound titles) with a data-driven component that
 * reads customerConfig.scenes[] from useCustomerConfig(). This test file
 * covers the NEW contract.
 *
 * Isolation strategy: mock "@/modules/config-loader" so useCustomerConfig()
 * returns a controlled ConfigLoadResult. This avoids real Vite import.meta.glob
 * resolution (which is empty in the test environment) and makes all assertions
 * deterministic.
 *
 * Coverage:
 *   - Loaded (success): tiles come from customerConfig.scenes[], NOT from seed
 *   - Loaded: title/blurb are the config's per-prospect overrides
 *   - Loaded: 1–3 tiles rendered per scenes[] length
 *   - Error: friendly placeholder rendered, no crash, message surfaced
 *   - Click: onNavigate called with the scene's route from the route map
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { ConfigLoadResult } from "@/modules/config-loader";

// ---------------------------------------------------------------------------
// Mock @/modules/config-loader — return controlled ConfigLoadResult
// ---------------------------------------------------------------------------

vi.mock("@/modules/config-loader", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/modules/config-loader")>();
  return {
    ...original,
    useCustomerConfig: vi.fn(),
  };
});

// Import AFTER mock registration so the mock is in place
import { useCustomerConfig } from "@/modules/config-loader";
import Launcher from "./Launcher";

// ---------------------------------------------------------------------------
// Fixtures — controlled ConfigLoadResult values
// ---------------------------------------------------------------------------

/** Minimal valid entity fixture (EntitiesSchema v2) */
const SEED_ENTITY = {
  __schemaVersion: 2 as const,
  id: "00000000-0000-0000-0000-000000000001",
  name: "Acme Deal 1",
  type: "deal" as const,
  status: "active" as const,
  trajectory: "stable" as const,
  ownerId: "00000000-0000-0000-0000-000000000099",
  tags: [],
  metadata: {},
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
};

const SUCCESS_ONE_SCENE: ConfigLoadResult = {
  status: "success",
  config: {
    __configVersion: 1,
    customerName: "Acme Corp",
    framingLine: "Here's Sponge for Acme Corp.",
    scenes: [
      {
        id: "portfolio",
        title: "Acme portfolio title",
        blurb: "Acme-specific portfolio blurb.",
      },
    ],
    slug: "acme",
  },
  data: {
    entities: [],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  },
};

const SUCCESS_THREE_SCENES: ConfigLoadResult = {
  status: "success",
  config: {
    __configVersion: 1,
    customerName: "BigCo",
    framingLine: "Here's Sponge for BigCo.",
    scenes: [
      { id: "portfolio", title: "BigCo portfolio title", blurb: "BigCo portfolio blurb." },
      { id: "risks", title: "BigCo risks title", blurb: "BigCo risks blurb." },
      { id: "agents", title: "BigCo agents title", blurb: "BigCo agents blurb." },
    ],
    slug: "bigco",
  },
  data: {
    entities: [],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  },
};

const ERROR_NOT_FOUND: ConfigLoadResult = {
  status: "error",
  errorKind: "not-found",
  message: "config not found for slug=nobody — run customer-config skill first",
  slug: "nobody",
};

const ERROR_SCHEMA_INVALID: ConfigLoadResult = {
  status: "error",
  errorKind: "schema-invalid",
  message: "config.json for slug=bad-slug failed validation — customerName: Required",
  slug: "bad-slug",
};

// ---------------------------------------------------------------------------
// Render helper
// ---------------------------------------------------------------------------

function renderLauncher(result: ConfigLoadResult, onNavigate = vi.fn()) {
  vi.mocked(useCustomerConfig).mockReturnValue(result);
  return render(
    <MemoryRouter>
      <Launcher onNavigate={onNavigate} />
    </MemoryRouter>,
  );
}

// ---------------------------------------------------------------------------
// Loaded state — success path
// ---------------------------------------------------------------------------

describe("Launcher — Loaded (success config)", () => {
  it("renders the customerName from config, not a hardcoded title", () => {
    renderLauncher(SUCCESS_ONE_SCENE);
    expect(screen.getByText("Acme Corp")).toBeInTheDocument();
  });

  it("renders exactly the tiles from customerConfig.scenes[] (1 tile for 1-scene config)", () => {
    renderLauncher(SUCCESS_ONE_SCENE);
    expect(screen.getByText("Acme portfolio title")).toBeInTheDocument();
  });

  it("tile title is the config per-prospect override — NOT the seed fixture", () => {
    renderLauncher(SUCCESS_ONE_SCENE);
    // Config says "Acme portfolio title", not the catalog default "Portfolio overview"
    expect(screen.getByText("Acme portfolio title")).toBeInTheDocument();
    expect(screen.queryByText("Portfolio overview")).not.toBeInTheDocument();
  });

  it("tile blurb is the config per-prospect override", () => {
    renderLauncher(SUCCESS_ONE_SCENE);
    expect(screen.getByText("Acme-specific portfolio blurb.")).toBeInTheDocument();
  });

  it("renders 3 tiles for a 3-scene config", () => {
    renderLauncher(SUCCESS_THREE_SCENES);
    expect(screen.getByText("BigCo portfolio title")).toBeInTheDocument();
    expect(screen.getByText("BigCo risks title")).toBeInTheDocument();
    expect(screen.getByText("BigCo agents title")).toBeInTheDocument();
  });

  it("tile blurbs are the config per-prospect values across all 3 scenes", () => {
    renderLauncher(SUCCESS_THREE_SCENES);
    expect(screen.getByText("BigCo portfolio blurb.")).toBeInTheDocument();
    expect(screen.getByText("BigCo risks blurb.")).toBeInTheDocument();
    expect(screen.getByText("BigCo agents blurb.")).toBeInTheDocument();
  });

  it("does not render a white screen or throw in success state", () => {
    expect(() => renderLauncher(SUCCESS_ONE_SCENE)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Error state — friendly placeholder, no crash, message surfaced
// ---------------------------------------------------------------------------

describe("Launcher — Error state (config-loader error)", () => {
  it("renders a friendly placeholder — no white screen (not-found error)", () => {
    expect(() => renderLauncher(ERROR_NOT_FOUND)).not.toThrow();
  });

  it("surfaces the error message from ConfigLoadError", () => {
    renderLauncher(ERROR_NOT_FOUND);
    expect(screen.getByText(/config not found for slug=nobody/i)).toBeInTheDocument();
  });

  it("renders error placeholder for schema-invalid error without throwing", () => {
    expect(() => renderLauncher(ERROR_SCHEMA_INVALID)).not.toThrow();
  });

  it("surfaces schema-invalid message text", () => {
    renderLauncher(ERROR_SCHEMA_INVALID);
    expect(
      screen.getByText(/config\.json for slug=bad-slug failed validation/i),
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Click — onNavigate called with the scene's route
// ---------------------------------------------------------------------------

describe("Launcher — card click calls onNavigate with scene route", () => {
  it("clicking a tile calls onNavigate with the route from the route map", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_ONE_SCENE, onNavigate);
    const portfolioCard = screen.getByRole("button", { name: /Open Acme portfolio title scene/i });
    fireEvent.click(portfolioCard);
    // Route comes from buildRouteMap() for "portfolio" → "/portfolio"
    expect(onNavigate).toHaveBeenCalledWith("/portfolio");
  });

  it("clicking the risks tile calls onNavigate with /risks", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_THREE_SCENES, onNavigate);
    const risksCard = screen.getByRole("button", { name: /Open BigCo risks title scene/i });
    fireEvent.click(risksCard);
    expect(onNavigate).toHaveBeenCalledWith("/risks");
  });

  it("clicking the agents tile calls onNavigate with /agents", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_THREE_SCENES, onNavigate);
    const agentsCard = screen.getByRole("button", { name: /Open BigCo agents title scene/i });
    fireEvent.click(agentsCard);
    expect(onNavigate).toHaveBeenCalledWith("/agents");
  });
});

// ---------------------------------------------------------------------------
// B-6 REWORK: requiresEntityId — HIGH contract consumer fix
// entity-detail route must navigate to /entity/<concrete-id>, never /entity/:id
// ---------------------------------------------------------------------------

/** Fixture: entity-detail scene curated, entities loaded (seed entity present) */
const SUCCESS_ENTITY_DETAIL_WITH_ENTITY: ConfigLoadResult = {
  status: "success",
  config: {
    __configVersion: 1,
    customerName: "EntityCo",
    framingLine: "Here's Sponge for EntityCo.",
    scenes: [{ id: "entity-detail", title: "Entity deep-dive", blurb: "See a single entity." }],
    slug: "entityco",
  },
  data: {
    entities: [SEED_ENTITY],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  },
};

/** Fixture: entity-detail scene curated, NO entities loaded */
const SUCCESS_ENTITY_DETAIL_NO_ENTITY: ConfigLoadResult = {
  status: "success",
  config: {
    __configVersion: 1,
    customerName: "EmptyEntityCo",
    framingLine: "Here's Sponge for EmptyEntityCo.",
    scenes: [{ id: "entity-detail", title: "Entity deep-dive", blurb: "See a single entity." }],
    slug: "emptyentityco",
  },
  data: {
    entities: [],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  },
};

/** Fixture: entity-detail mixed with a non-requiresEntityId scene, entities loaded */
const SUCCESS_ENTITY_DETAIL_MIXED: ConfigLoadResult = {
  status: "success",
  config: {
    __configVersion: 1,
    customerName: "MixedCo",
    framingLine: "Here's Sponge for MixedCo.",
    scenes: [
      { id: "portfolio", title: "MixedCo portfolio", blurb: "Portfolio." },
      { id: "entity-detail", title: "MixedCo entity", blurb: "Entity." },
    ],
    slug: "mixedco",
  },
  data: {
    entities: [SEED_ENTITY],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  },
};

describe("Launcher — requiresEntityId: entity-detail navigation (B-6 rework)", () => {
  it("entity-detail tile navigates to /entity/<concrete-id>, NOT /entity/:id", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_ENTITY_DETAIL_WITH_ENTITY, onNavigate);
    const tile = screen.getByRole("button", { name: /Open Entity deep-dive scene/i });
    fireEvent.click(tile);
    expect(onNavigate).toHaveBeenCalledWith(`/entity/${SEED_ENTITY.id}`);
    expect(onNavigate).not.toHaveBeenCalledWith("/entity/:id");
  });

  it("entity-detail tile renders when entities are loaded", () => {
    renderLauncher(SUCCESS_ENTITY_DETAIL_WITH_ENTITY);
    expect(screen.getByText("Entity deep-dive")).toBeInTheDocument();
  });

  it("entity-detail tile is excluded (not rendered) when data.entities is empty", () => {
    renderLauncher(SUCCESS_ENTITY_DETAIL_NO_ENTITY);
    expect(screen.queryByText("Entity deep-dive")).not.toBeInTheDocument();
  });

  it("entity-detail excluded with empty entities surfaces sceneId in presenter note", () => {
    renderLauncher(SUCCESS_ENTITY_DETAIL_NO_ENTITY);
    // The presenter note amber banner must be visible and mention entity-detail
    expect(screen.getByText(/entity-detail/i)).toBeInTheDocument();
  });

  it("does not crash when entity-detail has no entities (no white screen)", () => {
    expect(() => renderLauncher(SUCCESS_ENTITY_DETAIL_NO_ENTITY)).not.toThrow();
  });

  it("non-requiresEntityId tile still navigates verbatim when mixed with entity-detail", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_ENTITY_DETAIL_MIXED, onNavigate);
    const portfolioTile = screen.getByRole("button", { name: /Open MixedCo portfolio scene/i });
    fireEvent.click(portfolioTile);
    expect(onNavigate).toHaveBeenCalledWith("/portfolio");
  });

  it("entity-detail tile in mixed config navigates to concrete entity id", () => {
    const onNavigate = vi.fn();
    renderLauncher(SUCCESS_ENTITY_DETAIL_MIXED, onNavigate);
    const entityTile = screen.getByRole("button", { name: /Open MixedCo entity scene/i });
    fireEvent.click(entityTile);
    expect(onNavigate).toHaveBeenCalledWith(`/entity/${SEED_ENTITY.id}`);
  });
});
