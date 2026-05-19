/**
 * scene-router/types.ts — pure TypeScript type contracts for the scene-router
 * public API surface. B-3 (react-specialist) implements against these locked
 * signatures.
 *
 * B-1 scope: signatures ONLY — no implementation, no React imports.
 *
 * Sources of truth consumed here (BOARD-V-2 frozen — no hand-redeclare):
 *   - config-loader: CustomerConfig, ConfigLoadSuccess (z.infer off CustomerConfigSchema)
 *   - scene-catalog: SceneEntry, SceneRoute (z.infer off SceneEntrySchema / SceneRouteSchema)
 *   - schema.ts: RouteMap, RouteMapEntry, ActiveSceneParam (this module's own Zod)
 *
 * PD-W6-ROUTING-1: scene-router is the SOLE scene-route registrar.
 *   - buildRouteMap() is the only function that produces the route table.
 *   - No shape here invites a parallel hardcoded route array.
 *
 * BOARD-V-3 7/7: the cross-entity-process value-moment ("processes" scene id)
 * is always curation-eligible. This is encoded as a branded constant below so
 * the contract is machine-checkable, not a comment.
 */

import type { CustomerConfig } from "../config-loader/index.js";
import type { SceneEntry, SceneRoute } from "../scene-catalog/index.js";
import type { RouteMap } from "./schema.js";

// (No re-exports from schema.ts — consumers use the single barrel index.ts only.)

// ---------------------------------------------------------------------------
// ALWAYS_CURATION_ELIGIBLE_ID — BOARD-V-3 7/7 typed constant
// ---------------------------------------------------------------------------

/**
 * ALWAYS_CURATION_ELIGIBLE_ID — the scene id that is always curation-eligible
 * regardless of ICP shape, per BOARD-V-3 unanimous vote (7/7).
 *
 * Encoded as a branded const (not a comment) so B-3's curated-scenes-selector
 * implementation can import this literal and assert it is always included in
 * the eligible set before applying the customerConfig.scenes[] filter.
 *
 * Value: "processes" (cross-entity-process scene, Write-Side).
 *
 * Consumer: B-3 selectCuratedScenes() must treat this id as always-eligible.
 * Consumer: B-5 test-automator asserts this id is never filtered out.
 */
export const ALWAYS_CURATION_ELIGIBLE_ID = "processes" as const;

/** Branded type for the always-eligible scene id. */
export type AlwaysCurationEligibleId = typeof ALWAYS_CURATION_ELIGIBLE_ID;

// ---------------------------------------------------------------------------
// buildRouteMap — factory signature (PD-W6-ROUTING-1 sole-registrar contract)
// ---------------------------------------------------------------------------

/**
 * buildRouteMap — builds the SOLE scene-router route table from the scene-catalog.
 *
 * PD-W6-ROUTING-1 contract: this function is the only source of scene route
 * entries consumed by router.tsx. Its return value is spread as the dynamic
 * scene children of createBrowserRouter — no hardcoded scene path children
 * survive in router.tsx after B-4 wiring.
 *
 * Compile/load-time completeness guarantee:
 *   The function iterates SCENE_CATALOG.entries (the Zod-validated singleton)
 *   and maps each entry to a RouteMapEntry. Because SCENE_CATALOG is parsed at
 *   module load (SceneCatalogSchema.parse in lookup.ts), any catalog entry with
 *   an unregistered route is caught as a Zod/TypeScript error before this
 *   function is ever called — no curated scene id can lack a registered route.
 *
 * Implementation contract (B-3):
 *   - Must call assertNoDuplicateIds() before mapping (scene-catalog barrel exports it).
 *   - Must return one RouteMapEntry per SCENE_CATALOG.entries item.
 *   - Must validate the result with RouteMapSchema.parse() to surface any
 *     structural violations at load time (not silently at render time).
 *
 * @returns RouteMap — array of RouteMapEntry (one per scene-catalog entry).
 * @throws Error if SCENE_CATALOG contains duplicate ids or an unregistered route.
 *
 * Consumer: router.tsx calls buildRouteMap() once at startup and spreads
 * the result as the scene path children inside createBrowserRouter.
 */
export type BuildRouteMap = () => RouteMap;

// ---------------------------------------------------------------------------
// selectCuratedScenes — curated-scenes-selector contract (WD-2 / BOARD-V-3-#10)
// ---------------------------------------------------------------------------

/**
 * CuratedScenesInput — the typed input to selectCuratedScenes().
 *
 * Consumes CustomerConfig directly (z.infer off CustomerConfigSchema — no hand-
 * redeclare). The selector reads customerConfig.scenes[] (curated 1–3 ids + titles
 * + blurbs), resolves each against the scene-catalog, and returns an ordered list
 * of resolved SceneEntry values for the Launcher.
 *
 * The `routeMap` parameter ensures the selector can verify every resolved scene
 * has a registered route before returning it — a defense-in-depth check that
 * mirrors the compile-time guarantee at the signature level.
 */
export type CuratedScenesInput = {
  /**
   * The loaded customer config containing scenes[] (curated 1–3 entries).
   *
   * Consumer: selectCuratedScenes reads customerConfig.scenes[].id to resolve
   * catalog entries; reads .title and .blurb for Launcher card overrides.
   */
  readonly customerConfig: CustomerConfig;

  /**
   * The route map built by buildRouteMap() — the sole source of registered routes.
   * Passed here (not imported globally) so the selector is pure / unit-testable
   * without side-effects.
   *
   * Consumer: selectCuratedScenes verifies each resolved scene has an entry in
   * routeMap before including it in the output.
   */
  readonly routeMap: RouteMap;
};

/**
 * ResolvedCuratedScene — a fully resolved scene entry for Launcher rendering.
 *
 * Merges the catalog SceneEntry (route, requiresEntityId, icpMeta, etc.) with
 * the per-prospect overrides from CustomerConfig.scenes[] (title, blurb, thumbnail).
 * The Launcher renders from this merged shape — not directly from SceneEntry or
 * ConfigSceneEntry — so overrides are applied in one place (the selector).
 *
 * Fields sourced from scene-catalog SceneEntry (read-only, catalog defaults):
 *   - sceneId, route, requiresEntityId, category, integrationAffinity, icpMeta
 *
 * Fields that CustomerConfig.scenes[] may override (per-prospect values):
 *   - title: customerConfig.scenes[].title (prospect-specific heading)
 *   - blurb: customerConfig.scenes[].blurb (prospect-specific body copy)
 *   - thumbnail?: customerConfig.scenes[].thumbnail (or catalog default)
 */
export type ResolvedCuratedScene = {
  /**
   * The scene's stable catalog id. Matches SceneEntry.id and RouteMapEntry.sceneId.
   *
   * Consumer: Launcher uses this as the React key and to dispatch navigation.
   */
  readonly sceneId: SceneEntry["id"];

  /**
   * Registered route path from scene-catalog (SceneRoute literal).
   * Sourced from RouteMapEntry.route — not re-derived from the catalog.
   *
   * Consumer: Launcher onNavigate handler passes this to useNavigate().
   */
  readonly route: SceneRoute;

  /**
   * When true the route carries ":id" and the Launcher must resolve a concrete
   * entity id before navigating (mirrors SceneEntry.requiresEntityId).
   *
   * Consumer: Launcher skips or resolves entity param before calling onNavigate.
   */
  readonly requiresEntityId: SceneEntry["requiresEntityId"];

  /**
   * Scene category badge for the Launcher card ("Read-Side" / "Write-Side" / "Entry").
   * Sourced from SceneEntry.category — not overridable per-prospect.
   *
   * Consumer: Launcher card badge rendering.
   */
  readonly category: SceneEntry["category"];

  /**
   * Per-prospect title — CustomerConfig.scenes[].title (prospect-specific heading).
   * Falls back to SceneEntry.title when the config entry has no override
   * (the config schema requires a non-empty title, so this is always present).
   *
   * Consumer: Launcher card heading (launcher.md §Data-consumed: scenes[].title).
   */
  readonly title: string;

  /**
   * Per-prospect blurb — CustomerConfig.scenes[].blurb (prospect-specific copy).
   * Falls back to SceneEntry.blurb (config schema requires a non-empty blurb).
   *
   * Consumer: Launcher card body copy (launcher.md §Data-consumed: scenes[].blurb).
   */
  readonly blurb: string;

  /**
   * Optional thumbnail URL/path — CustomerConfig.scenes[].thumbnail if present,
   * otherwise SceneEntry.thumbnail? (may be absent; Launcher handles gracefully).
   *
   * Consumer: Launcher card image slot (launcher.md §Data-consumed: scenes[].thumbnail).
   */
  readonly thumbnail?: string;
};

/**
 * CuratedScenesResult — result of selectCuratedScenes().
 *
 * Separates resolved scenes (for Launcher rendering) from any unknown ids (for
 * named error surfacing). The Launcher renders from `resolved`; unknown ids
 * surface as a presenter-facing warning (not a crash — config-loader already
 * guards unknown ids at load time, so unknownIds here is a defense-in-depth
 * double-check).
 */
export type CuratedScenesResult = {
  /**
   * Ordered list of resolved, merged scene entries — ready for Launcher rendering.
   * Order matches customerConfig.scenes[] (presenter's curated order preserved).
   * Length: 1–3 (CustomerConfigSchema enforces this upstream; 0 means empty-state
   * tracked as TaskMaster #14, not a crash here).
   *
   * Consumer: Launcher maps this to tiles (one tile per entry).
   */
  readonly resolved: readonly ResolvedCuratedScene[];

  /**
   * Scene ids from customerConfig.scenes[] that did not resolve against the
   * catalog or route map. Named here for presenter-facing diagnostic copy.
   * Defense-in-depth: config-loader already catches these; this is a double-check.
   *
   * Consumer: Launcher (or a parent component) surfaces these as a warning
   * placeholder rather than silently dropping the scene.
   */
  readonly unknownIds: readonly string[];
};

/**
 * SelectCuratedScenes — typed signature for the curated-scenes-selector.
 *
 * WD-2 / BOARD-V-3-#10 contract:
 *   - Input: CuratedScenesInput (customerConfig + routeMap).
 *   - Output: CuratedScenesResult (resolved scenes + unknownIds).
 *   - ALWAYS_CURATION_ELIGIBLE_ID ("processes") must never be filtered from the
 *     eligible set regardless of ICP shape or config order.
 *   - Pure function: no side effects, deterministic on identical inputs.
 *     B-5 test-automator can call it without React/Vite/mocks.
 *
 * Falsifiable (WD-2): two distinct demos/<slug>/config.json with different
 * scenes[] produce demonstrably different resolved[] from this selector.
 *
 * Implementation contract (B-3):
 *   1. For each entry in customerConfig.scenes[]:
 *      a. Look up sceneId in routeMap (getRegisteredRoutes cross-check).
 *      b. Look up sceneId in SCENE_CATALOG via getSceneById.
 *      c. If both resolve: merge catalog entry + config overrides → ResolvedCuratedScene.
 *      d. If either fails: add sceneId to unknownIds.
 *   2. Return { resolved, unknownIds }.
 *
 * @param input - CuratedScenesInput with customerConfig and routeMap.
 * @returns CuratedScenesResult with resolved scenes and any unknownIds.
 *
 * Consumer: Launcher calls selectCuratedScenes({ customerConfig, routeMap })
 * to get the ordered tile list for rendering.
 */
export type SelectCuratedScenes = (input: CuratedScenesInput) => CuratedScenesResult;

// ---------------------------------------------------------------------------
// useActiveScene — URL-persistence hook signature
// ---------------------------------------------------------------------------

/**
 * ActiveSceneState — the typed state returned by the useActiveScene() hook.
 *
 * The hook reads the current URL (via react-router-dom useLocation/useParams)
 * and resolves it to the active scene id + route. Browser back/forward navigation
 * changes the URL which changes this state; the Launcher and scene views consume
 * it to highlight the active scene.
 *
 * Fields:
 *   - sceneId:     The active scene's catalog id (may be undefined on "/" root).
 *   - route:       The active SceneRoute path literal.
 *   - entityId:    The entity id extracted from URL params (for "/entity/:id").
 *   - isLoading:   True while the URL is being resolved to a scene (edge: deep-link).
 */
export type ActiveSceneState = {
  /**
   * The active scene's catalog id resolved from the current URL.
   * Undefined when on the Launcher root "/" (no scene segment in path).
   *
   * Consumer: Launcher highlights the active tile; scene views read their own id.
   */
  readonly sceneId: string | undefined;

  /**
   * The registered SceneRoute path literal for the current URL, or undefined
   * when the URL does not match any registered route (unknown/not-found path).
   *
   * Consumer: router.tsx uses this for active-route highlighting; deep-link
   * resolution checks this to detect unknown scene paths before rendering.
   */
  readonly route: SceneRoute | undefined;

  /**
   * Entity id extracted from URL params for routes that carry ":id".
   * Undefined for routes that do not require an entity id.
   *
   * Consumer: EntityDetailRoute adapter reads this via useParams; also surfaced
   * here so the Launcher can pre-resolve the entity id for curation display.
   */
  readonly entityId: string | undefined;

  /**
   * True while the route is being matched and scene state resolved.
   * False in the steady state (static bundle; resolution is synchronous).
   * Provided for future async-route support without a signature change.
   *
   * Consumer: Launcher may render a minimal loading indicator when true
   * (per launcher.md §States "Loading: instant (static)" — typically false).
   */
  readonly isLoading: boolean;
};

/**
 * UseActiveScene — typed signature for the URL-persistence hook.
 *
 * B-3 react-specialist implements this hook using react-router-dom's
 * useLocation() + useParams() to:
 *   1. Parse the current pathname into a sceneId + entityId (ActiveSceneParam).
 *   2. Validate the sceneId is in the route map (registered route).
 *   3. Return ActiveSceneState with the resolved fields.
 *
 * Browser back/forward navigation: react-router-dom re-renders when location
 * changes, so the hook naturally reflects history navigation without extra wiring.
 *
 * Deep-link contract: when a direct URL is loaded, useActiveScene() resolves it
 * synchronously from the static bundle (no async fetch needed). If the path does
 * not match a registered route, `route` is undefined and the router renders the
 * catch-all friendly not-found element (per RouteError in router.tsx).
 *
 * Implementation constraints (B-3):
 *   - Must import from 'react-router-dom' (already a dep; no new dep).
 *   - Must NOT import from schema.ts or types.ts of scene-catalog directly;
 *     use the barrel (src/modules/scene-catalog/index.ts).
 *   - Must be called only inside a router context; outside → throw (matches
 *     config-loader's useCustomerConfig pattern for consistency).
 *
 * Consumer: Launcher reads sceneId to highlight active tile;
 * router.tsx may use route for active-link styling.
 */
export type UseActiveScene = () => ActiveSceneState;
