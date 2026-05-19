/**
 * Central application router — Wave-6 B-3 Wiring (PD-W6-ROUTING-1).
 *
 * PD-W6-ROUTING-1: scene-router is the SOLE scene-route registrar.
 * Scene children are built by iterating buildRouteMap() — ZERO retained
 * hardcoded scene path: string literals for the 11 scenes.
 *
 * Non-scene routes preserved as-is: __boot and * (catch-all).
 *
 * Adapter components bridge scene props to the react-router-dom data API.
 * All adapter behavior is preserved:
 *   - LauncherRoute  (index) — bridges onNavigate to useNavigate
 *   - EntityDetailRoute      — injects :id param + onBack→/portfolio
 *   - PortfolioRoute         — wires onEntityClick→/entity/:id
 *   - RiskFeedRoute          — wires onEntityClick→/entity/:id
 *
 * Wave-15 B-4 (AC-6.6-1): SceneTelemetryBoundary wraps each scene element
 * (ONLY scene elements — __boot and * are NOT scenes). Purely additive;
 * scene flow byte-semantically unchanged.
 */

import { type ReactNode, useEffect } from "react";
import type { RouteObject } from "react-router-dom";
import { createBrowserRouter, useNavigate, useParams } from "react-router-dom";
import { buildRouteMap } from "@/modules/scene-router";
import { emitSceneEnter, emitSceneExit, getAttribution } from "@/modules/telemetry-ingest";
import {
  AgentDispatch,
  CrmSidebarMock,
  CrossEntityProcess,
  DecisionRouting,
  EmailDigestMock,
  EntityDetail,
  Launcher,
  Portfolio,
  RiskFeed,
  SlackMock,
  TaskAssignment,
} from "@/scenes";
import RouteError from "@/scenes/RouteError";
import { App } from "./App";

// ---------------------------------------------------------------------------
// Route adapters — thin; no scene-internal edits required.
// ---------------------------------------------------------------------------

/**
 * LauncherRoute — bridges Launcher's `onNavigate(route: string)` to
 * react-router-dom's `useNavigate`.
 */
function LauncherRoute() {
  const navigate = useNavigate();
  return <Launcher onNavigate={(route) => navigate(route)} />;
}

/**
 * EntityDetailRoute — injects `entityId` from `:id` URL param and provides
 * an `onBack` handler that navigates to Portfolio.
 */
function EntityDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  return <EntityDetail entityId={id ?? ""} onBack={() => navigate("/portfolio")} />;
}

/**
 * PortfolioRoute — wires onEntityClick so entity drill-down navigates
 * to the entity detail route.
 */
function PortfolioRoute() {
  const navigate = useNavigate();
  return <Portfolio onEntityClick={(entityId) => navigate(`/entity/${entityId}`)} />;
}

/**
 * RiskFeedRoute — wires onEntityClick so risk-card clicks navigate to
 * the entity detail route.
 */
function RiskFeedRoute() {
  const navigate = useNavigate();
  return <RiskFeed onEntityClick={(entityId) => navigate(`/entity/${entityId}`)} />;
}

// ---------------------------------------------------------------------------
// SceneTelemetryBoundary — additive scene-enter/exit instrumentation (AC-6.6-1)
//
// Wraps each scene element. On mount: captures attribution + start time and
// calls emitSceneEnter. On unmount (cleanup): calls emitSceneExit with the
// dwell time. Both calls are fire-and-forget (AC-6.6-4 — never throws, never
// blocks scene flow).
//
// Renders children via a React Fragment — ZERO structural/visual/DOM change.
// The same attribution captured at enter is reused at exit (captured in the
// effect closure).
//
// StrictMode note: React 19 dev StrictMode double-invokes effects; enter/exit
// may fire twice in dev. This is ACCEPTABLE — dedup/sessionization is M7 scope
// (AC-6.6-6 negational fence). The wrapper does not crash on double mount/unmount.
//
// NOT applied to __boot or * (catch-all) — those are NOT scenes.
// ---------------------------------------------------------------------------

interface SceneTelemetryBoundaryProps {
  sceneId: string;
  children: ReactNode;
}

export function SceneTelemetryBoundary({ sceneId, children }: SceneTelemetryBoundaryProps) {
  useEffect(() => {
    // Defensive outer try/catch: getAttribution() reads window.location +
    // URLSearchParams + slugFromToken. In an exotic/monkeypatched environment
    // that throws, the error must NOT escape into React's commit phase
    // (that would blank the scene — the Silent-Killer AC-6.6-4 forbids).
    // emitSceneEnter/Exit are already internally hardened; this guard covers
    // everything running before and between them.
    let attribution: string | null = null;
    let start = 0;
    try {
      attribution = getAttribution();
      start = performance.now();
      emitSceneEnter(sceneId, new Date().toISOString(), attribution);
    } catch {
      // telemetry must never surface to the scene
    }
    return () => {
      try {
        emitSceneExit(sceneId, Math.max(0, performance.now() - start), attribution);
      } catch {
        // telemetry must never surface to the scene
      }
    };
  }, [sceneId]); // sceneId is stable per route-mount; attribution captured once at entry (closure)

  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// sceneId → React element dispatch map
//
// The path value for every scene route comes from buildRouteMap().route —
// NOT from a literal here. This map only determines which component renders
// for a given sceneId; the path is owned entirely by the route-map.
// ---------------------------------------------------------------------------

const SCENE_ELEMENT_MAP: Record<string, React.ReactElement> = {
  launcher: <LauncherRoute />,
  portfolio: <PortfolioRoute />,
  risks: <RiskFeedRoute />,
  "entity-detail": <EntityDetailRoute />,
  tasks: <TaskAssignment />,
  agents: <AgentDispatch />,
  processes: <CrossEntityProcess />,
  decisions: <DecisionRouting />,
  "slack-mock": <SlackMock />,
  "email-mock": <EmailDigestMock />,
  "crm-mock": <CrmSidebarMock />,
};

// ---------------------------------------------------------------------------
// Build scene children dynamically from the route map (PD-W6-ROUTING-1)
//
// Each RouteMapEntry provides the `route` (path). The launcher entry (route="/")
// becomes an index route; all others use the path from the route-map entry.
// Zero hardcoded scene path: string literals remain after this construction.
// ---------------------------------------------------------------------------

const routeMap = buildRouteMap();

const sceneChildren: RouteObject[] = routeMap.map((entry) => {
  const element = SCENE_ELEMENT_MAP[entry.sceneId];
  const wrapped = (
    <SceneTelemetryBoundary key={entry.sceneId} sceneId={entry.sceneId}>
      {element}
    </SceneTelemetryBoundary>
  );

  if (entry.route === "/") {
    // Launcher index route
    return { index: true, element: wrapped };
  }

  // Strip leading "/" for react-router-dom relative children
  const relativePath = entry.route.replace(/^\//, "");

  return { path: relativePath, element: wrapped };
});

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const router = createBrowserRouter([
  {
    path: "/",
    errorElement: <RouteError />,
    children: [
      ...sceneChildren,
      // Non-scene routes — __boot and * are NOT scenes; kept as-is.
      { path: "__boot", element: <App /> },
      // Catch-all — any unknown URL renders the branded error fallback.
      { path: "*", element: <RouteError /> },
    ],
  },
]);
