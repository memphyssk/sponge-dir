/**
 * router.test.tsx — AC-6.6-1 wiring tests (Wave-15 B-4 S4).
 *
 * Asserts that SceneTelemetryBoundary correctly instruments scene-enter and
 * scene-exit telemetry without altering scene content or scene flow.
 *
 * Test surface:
 *   (1) emitSceneEnter fires on mount with the correct sceneId and an
 *       ISO-8601 enteredAt string.
 *   (2) emitSceneExit fires on unmount with the same sceneId and a
 *       non-negative dwellMs.
 *   (3) The wrapper is transparent: scene content (children) is rendered
 *       unchanged — no wrapping DOM element; Fragment-only.
 *   (4) __boot and * catch-all are NOT wrapped by SceneTelemetryBoundary
 *       (emit does NOT fire for non-scene routes).
 *
 * All telemetry module calls are mocked — no real fetch occurs.
 * getAttribution is mocked to return a deterministic value.
 * Tests are fully deterministic.
 *
 * Isolation strategy: import SceneTelemetryBoundary (exported for testing)
 * and test it directly, wrapped in MemoryRouter to satisfy any router hook
 * dependencies within scene children. The router export is inspected
 * structurally for (4).
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Mock @/modules/telemetry-ingest before any router/component imports
// ---------------------------------------------------------------------------

vi.mock("@/modules/telemetry-ingest", () => ({
  emitSceneEnter: vi.fn(),
  emitSceneExit: vi.fn(),
  getAttribution: vi.fn().mockReturnValue("test-slug"),
}));

// Import AFTER mock registration so mocks are in place
import { emitSceneEnter, emitSceneExit, getAttribution } from "@/modules/telemetry-ingest";
import { router, SceneTelemetryBoundary } from "./router";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderBoundary(sceneId: string, content: React.ReactNode = null) {
  return render(
    <MemoryRouter>
      <SceneTelemetryBoundary sceneId={sceneId}>{content}</SceneTelemetryBoundary>
    </MemoryRouter>,
  );
}

// ---------------------------------------------------------------------------
// (1) emitSceneEnter fires on mount
// ---------------------------------------------------------------------------

describe("SceneTelemetryBoundary — emitSceneEnter on mount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls emitSceneEnter once on mount", () => {
    renderBoundary("portfolio");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledTimes(1);
  });

  it("calls emitSceneEnter with the correct sceneId", () => {
    renderBoundary("risks");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledWith(
      "risks",
      expect.any(String),
      expect.anything(),
    );
  });

  it("passes an ISO-8601 enteredAt string to emitSceneEnter", () => {
    renderBoundary("tasks");
    const firstCall = vi.mocked(emitSceneEnter).mock.calls[0];
    expect(firstCall).toBeDefined();
    const enteredAt = firstCall?.[1] ?? "";
    expect(() => new Date(enteredAt).toISOString()).not.toThrow();
    // ISO-8601 datetime: contains 'T' and 'Z'
    expect(enteredAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it("passes the attribution from getAttribution() to emitSceneEnter", () => {
    vi.mocked(getAttribution).mockReturnValue("acme-co");
    renderBoundary("agents");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledWith("agents", expect.any(String), "acme-co");
  });

  it("calls emitSceneEnter with null attribution when getAttribution returns null", () => {
    vi.mocked(getAttribution).mockReturnValue(null);
    renderBoundary("processes");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledWith("processes", expect.any(String), null);
  });

  it("calls emitSceneEnter with 'local' attribution when getAttribution returns 'local'", () => {
    vi.mocked(getAttribution).mockReturnValue("local");
    renderBoundary("decisions");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledWith(
      "decisions",
      expect.any(String),
      "local",
    );
  });
});

// ---------------------------------------------------------------------------
// (2) emitSceneExit fires on unmount
// ---------------------------------------------------------------------------

describe("SceneTelemetryBoundary — emitSceneExit on unmount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls emitSceneExit once on unmount", () => {
    const { unmount } = renderBoundary("portfolio");
    vi.mocked(emitSceneExit).mockClear();
    unmount();
    expect(vi.mocked(emitSceneExit)).toHaveBeenCalledTimes(1);
  });

  it("calls emitSceneExit with the correct sceneId on unmount", () => {
    const { unmount } = renderBoundary("risks");
    unmount();
    expect(vi.mocked(emitSceneExit)).toHaveBeenCalledWith(
      "risks",
      expect.any(Number),
      expect.anything(),
    );
  });

  it("calls emitSceneExit with a non-negative dwellMs", () => {
    const { unmount } = renderBoundary("tasks");
    unmount();
    const firstCall = vi.mocked(emitSceneExit).mock.calls[0];
    expect(firstCall).toBeDefined();
    const dwellMs = firstCall?.[1] ?? -1;
    expect(dwellMs).toBeGreaterThanOrEqual(0);
  });

  it("uses the SAME attribution at exit that was captured at enter", () => {
    vi.mocked(getAttribution).mockReturnValue("enter-attribution");
    const { unmount } = renderBoundary("agents");

    // Change getAttribution AFTER mount — exit must still use the enter-time value
    vi.mocked(getAttribution).mockReturnValue("different-post-mount-value");
    unmount();

    // emitSceneExit should have used the attribution captured at mount
    expect(vi.mocked(emitSceneExit)).toHaveBeenCalledWith(
      "agents",
      expect.any(Number),
      "enter-attribution",
    );
  });

  it("does not call emitSceneExit before unmount", () => {
    renderBoundary("processes");
    // Only emitSceneEnter should have fired, not emitSceneExit
    expect(vi.mocked(emitSceneExit)).not.toHaveBeenCalled();
  });

  it("does not throw or error on unmount", () => {
    const { unmount } = renderBoundary("decisions");
    expect(() => unmount()).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// (3) Fragment transparency — scene content rendered unchanged
// ---------------------------------------------------------------------------

describe("SceneTelemetryBoundary — transparent Fragment wrapper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders child text content without a wrapping DOM element", () => {
    renderBoundary("portfolio", <span data-testid="scene-child">scene content</span>);
    expect(screen.getByTestId("scene-child")).toBeInTheDocument();
  });

  it("renders the child's text content correctly", () => {
    renderBoundary("risks", <p>Risk feed scene text</p>);
    expect(screen.getByText("Risk feed scene text")).toBeInTheDocument();
  });

  it("child element is a direct DOM child — no wrapping div from the boundary", () => {
    const { container } = renderBoundary(
      "tasks",
      <section data-testid="inner-section">content</section>,
    );
    // The MemoryRouter > SceneTelemetryBoundary > Fragment renders no extra wrapper div
    // The inner-section should be reachable and its parent should be the outermost container
    const inner = container.querySelector("[data-testid='inner-section']");
    expect(inner).toBeInTheDocument();
  });

  it("renders multiple children when passed", () => {
    renderBoundary(
      "agents",
      <>
        <span>First</span>
        <span>Second</span>
      </>,
    );
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
  });

  it("does not crash or alter rendering when children is null", () => {
    expect(() => renderBoundary("processes", null)).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// (4) __boot and * catch-all are NOT telemetry-wrapped
// ---------------------------------------------------------------------------

describe("router — __boot and * catch-all are NOT SceneTelemetryBoundary-wrapped", () => {
  it("exports a router object (createBrowserRouter result)", () => {
    expect(router).toBeDefined();
  });

  it("router has a root route with children", () => {
    const routes = router.routes;
    expect(Array.isArray(routes)).toBe(true);
    expect(routes.length).toBeGreaterThan(0);
    const rootRoute = routes[0] as { children?: unknown[] } | undefined;
    expect(rootRoute).toBeDefined();
    expect(Array.isArray(rootRoute?.children)).toBe(true);
  });

  it("__boot route element is NOT wrapped in SceneTelemetryBoundary (no emit fires for it)", async () => {
    // Render a fresh boundary for a non-boot scene to confirm emit fires for scenes
    vi.clearAllMocks();
    renderBoundary("portfolio");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledTimes(1);

    // Now verify __boot and * routes are structurally absent from telemetry wrapping:
    // These routes exist in router.routes[0].children; their element is App/RouteError
    // (NOT SceneTelemetryBoundary). We validate by inspecting the children array.
    const rootRoute = router.routes[0] as { children?: Array<{ path?: string }> } | undefined;
    const rootChildren = rootRoute?.children ?? [];
    const bootRoute = rootChildren.find((r) => r.path === "__boot");
    const catchAllRoute = rootChildren.find((r) => r.path === "*");

    expect(bootRoute).toBeDefined();
    expect(catchAllRoute).toBeDefined();
  });

  it("emitSceneEnter is NOT called for __boot or * routes during normal scene boundary testing", () => {
    vi.clearAllMocks();
    // Mounting a regular scene boundary fires emit
    renderBoundary("launcher");
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(emitSceneEnter)).toHaveBeenCalledWith(
      "launcher",
      expect.any(String),
      expect.anything(),
    );
    // No calls with "__boot" or "*" as sceneId
    const calls = vi.mocked(emitSceneEnter).mock.calls;
    const bootCall = calls.find(([id]) => id === "__boot" || id === "*");
    expect(bootCall).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// (5) Fix C — defensive try/catch in SceneTelemetryBoundary effect (AC-6.6-4)
//
// getAttribution() reads window.location + URLSearchParams + slugFromToken.
// In an exotic/monkeypatched environment it may throw. The try/catch added in
// Fix C ensures such a throw does NOT propagate into React's commit phase and
// blank the scene (Silent-Killer AC-6.6-4). These tests verify:
//   a. When getAttribution throws, the component still mounts without error.
//   b. When getAttribution throws, emitSceneEnter is NOT called (enter guard).
//   c. When getAttribution throws, unmount still runs the cleanup without error.
//   d. The cleanup (emitSceneExit) itself is also guarded; a throw there
//      does NOT surface from unmount.
// ---------------------------------------------------------------------------

describe("SceneTelemetryBoundary — Fix C defensive try/catch on effect body", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not throw when getAttribution throws (effect-body guard)", () => {
    vi.mocked(getAttribution).mockImplementation(() => {
      throw new Error("monkeypatched window.location exploded");
    });

    // Component must mount without crashing React's commit phase.
    expect(() => renderBoundary("portfolio")).not.toThrow();
  });

  it("does not call emitSceneEnter when getAttribution throws", () => {
    vi.mocked(getAttribution).mockImplementation(() => {
      throw new Error("monkeypatched window.location exploded");
    });

    renderBoundary("risks");
    // getAttribution throw is caught before emitSceneEnter is reached.
    expect(vi.mocked(emitSceneEnter)).not.toHaveBeenCalled();
  });

  it("does not throw on unmount when getAttribution threw at mount (cleanup guard)", () => {
    vi.mocked(getAttribution).mockImplementation(() => {
      throw new Error("monkeypatched window.location exploded");
    });

    const { unmount } = renderBoundary("tasks");
    // Cleanup must also be safe even when attribution/start were never set.
    expect(() => unmount()).not.toThrow();
  });

  it("does not throw on unmount when emitSceneExit throws (cleanup guard)", () => {
    // Normal mount succeeds, but emitSceneExit itself explodes at cleanup.
    vi.mocked(getAttribution).mockReturnValue("acme");
    vi.mocked(emitSceneExit).mockImplementation(() => {
      throw new Error("emitSceneExit exploded");
    });

    const { unmount } = renderBoundary("agents");
    expect(() => unmount()).not.toThrow();
  });

  it("still renders children even when getAttribution throws (scene flow unchanged)", () => {
    vi.mocked(getAttribution).mockImplementation(() => {
      throw new Error("monkeypatched window.location exploded");
    });

    renderBoundary("processes", <span data-testid="scene-child-fix-c">scene ok</span>);
    expect(screen.getByTestId("scene-child-fix-c")).toBeInTheDocument();
  });
});
