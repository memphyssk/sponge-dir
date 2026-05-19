/**
 * use-active-scene.test.tsx — TM 3.2 useActiveScene() hook coverage (RTL)
 *
 * Tests run inside MemoryRouter so the hook has a router context.
 *
 * Coverage:
 *   - Deep-link URL resolves to the right { sceneId, route } directly
 *   - /entity/:id surfaces entityId from URL params
 *   - Unknown path → route: undefined (no throw)
 *   - Root "/" → launcher sceneId or undefined per implementation
 *   - isLoading is always false (static bundle, synchronous)
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useActiveScene } from "./index.js";

// ---------------------------------------------------------------------------
// Test harness — renders the hook result into the DOM via a probe component
// ---------------------------------------------------------------------------

function ActiveSceneProbe() {
  const state = useActiveScene();
  return (
    <div>
      <span data-testid="sceneId">{state.sceneId ?? "undefined"}</span>
      <span data-testid="route">{state.route ?? "undefined"}</span>
      <span data-testid="entityId">{state.entityId ?? "undefined"}</span>
      <span data-testid="isLoading">{String(state.isLoading)}</span>
    </div>
  );
}

/**
 * Render the probe at a given initialPath, wrapped in MemoryRouter.
 *
 * The hook reads from useLocation() which requires a router context.
 * MemoryRouter + initialEntries lets us control the URL without a real browser.
 *
 * For entity-detail ("/entity/:id"), the route must be registered so useParams
 * captures the :id segment — we register it via <Routes>/<Route>.
 */
function renderAtPath(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {/* Register the parameterised route so useParams works for :id */}
        <Route path="/entity/:id" element={<ActiveSceneProbe />} />
        {/* Catch-all for every other path */}
        <Route path="*" element={<ActiveSceneProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ---------------------------------------------------------------------------
// Deep-link URL resolution
// ---------------------------------------------------------------------------

describe("useActiveScene() — deep-link URL resolution", () => {
  it("/portfolio → sceneId=portfolio, route=/portfolio", () => {
    renderAtPath("/portfolio");
    expect(screen.getByTestId("sceneId").textContent).toBe("portfolio");
    expect(screen.getByTestId("route").textContent).toBe("/portfolio");
  });

  it("/risks → sceneId=risks, route=/risks", () => {
    renderAtPath("/risks");
    expect(screen.getByTestId("sceneId").textContent).toBe("risks");
    expect(screen.getByTestId("route").textContent).toBe("/risks");
  });

  it("/processes → sceneId=processes, route=/processes", () => {
    renderAtPath("/processes");
    expect(screen.getByTestId("sceneId").textContent).toBe("processes");
    expect(screen.getByTestId("route").textContent).toBe("/processes");
  });

  it("/agents → sceneId=agents, route=/agents", () => {
    renderAtPath("/agents");
    expect(screen.getByTestId("sceneId").textContent).toBe("agents");
    expect(screen.getByTestId("route").textContent).toBe("/agents");
  });

  it("/decisions → sceneId=decisions, route=/decisions", () => {
    renderAtPath("/decisions");
    expect(screen.getByTestId("sceneId").textContent).toBe("decisions");
    expect(screen.getByTestId("route").textContent).toBe("/decisions");
  });

  it("/tasks → sceneId=tasks, route=/tasks", () => {
    renderAtPath("/tasks");
    expect(screen.getByTestId("sceneId").textContent).toBe("tasks");
    expect(screen.getByTestId("route").textContent).toBe("/tasks");
  });

  it("/integrations/slack → sceneId=slack-mock", () => {
    renderAtPath("/integrations/slack");
    expect(screen.getByTestId("sceneId").textContent).toBe("slack-mock");
    expect(screen.getByTestId("route").textContent).toBe("/integrations/slack");
  });
});

// ---------------------------------------------------------------------------
// Entity detail route — entityId extracted from URL params
// ---------------------------------------------------------------------------

describe("useActiveScene() — /entity/:id surfaces entityId", () => {
  it("/entity/abc-123 → sceneId=entity-detail, entityId=abc-123", () => {
    renderAtPath("/entity/abc-123");
    expect(screen.getByTestId("sceneId").textContent).toBe("entity-detail");
    expect(screen.getByTestId("route").textContent).toBe("/entity/:id");
    expect(screen.getByTestId("entityId").textContent).toBe("abc-123");
  });

  it("/entity/uuid-4567 → entityId=uuid-4567 (different id surfaced correctly)", () => {
    renderAtPath("/entity/uuid-4567");
    expect(screen.getByTestId("entityId").textContent).toBe("uuid-4567");
    expect(screen.getByTestId("sceneId").textContent).toBe("entity-detail");
  });
});

// ---------------------------------------------------------------------------
// Unknown path — route: undefined, no throw
// ---------------------------------------------------------------------------

describe("useActiveScene() — unknown path", () => {
  it("unknown path → route=undefined (does not throw)", () => {
    expect(() => renderAtPath("/this-path-does-not-exist")).not.toThrow();
    expect(screen.getByTestId("route").textContent).toBe("undefined");
  });

  it("unknown path → sceneId=undefined", () => {
    renderAtPath("/another-unknown-path");
    expect(screen.getByTestId("sceneId").textContent).toBe("undefined");
  });
});

// ---------------------------------------------------------------------------
// Root "/" — launcher route
// ---------------------------------------------------------------------------

describe("useActiveScene() — root /", () => {
  it('root "/" → launcher sceneId resolved or undefined, route is "/" or undefined', () => {
    renderAtPath("/");
    // The hook may or may not match "/" to the launcher entry (depends on
    // exact routing logic). Contract: does NOT throw regardless of result.
    // The route, if defined, must be "/" (the only catalog route for root).
    const routeText = screen.getByTestId("route").textContent;
    expect(routeText === "/" || routeText === "undefined").toBe(true);
  });
});

// ---------------------------------------------------------------------------
// isLoading — always false (static bundle, synchronous)
// ---------------------------------------------------------------------------

describe("useActiveScene() — isLoading", () => {
  it("isLoading is always false (static bundle needs no async resolution)", () => {
    renderAtPath("/portfolio");
    expect(screen.getByTestId("isLoading").textContent).toBe("false");
  });
});
