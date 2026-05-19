/**
 * scene-router/schema.ts — Zod schemas for the route-map and URL-param contracts.
 *
 * B-1 scope: locked typed shapes for B-3 (react-specialist) to implement against.
 * Do NOT add implementation here — types and schemas only.
 *
 * Design constraints (PD-W6-ROUTING-1):
 *   - scene-router is the SOLE route registrar. Every scene-catalog scene has
 *     exactly one entry in the route map; no parallel hardcoded route table exists.
 *   - z.infer off BOARD-V-2 frozen contracts (SceneRoute from scene-catalog).
 *     No hand-redeclared route strings.
 *
 * Consumers:
 *   - B-3 react-specialist: builds RouteMapEntry[] from this + scene-catalog.
 *   - B-3 router.tsx: spreads the dynamic table with ZERO retained hardcoded
 *     scene path children (PD-W6-ROUTING-1 falsifiable constraint).
 */

import { z } from "zod";

import { SceneRouteSchema } from "../scene-catalog/index.js";

// ---------------------------------------------------------------------------
// ActiveSceneParam — URL-persistence param shape (B-3 useParams contract)
// ---------------------------------------------------------------------------

/**
 * ActiveSceneParamSchema — the URL param shape for the active-scene URL-
 * persistence hook. Typed against SceneRoute so the hook surface accepts only
 * registered route literals, not arbitrary strings.
 *
 * Consumer (B-3): react-specialist implements useActiveScene() against this
 * locked param/path type. The hook reads useParams() and coerces to SceneRoute.
 *
 * The `sceneId` field carries the scene's catalog id extracted from the URL,
 * allowing the URL-persistence hook to resolve the active SceneEntry without
 * re-parsing the full path.
 */
export const ActiveSceneParamSchema = z.object({
  /**
   * The scene id extracted from the active URL — matches a SceneEntry.id in the
   * scene catalog. Optional because the root "/" route has no scene-id segment.
   *
   * Consumer: useActiveScene() maps this back to a SceneEntry via getSceneById.
   */
  sceneId: z.string().optional(),

  /**
   * Optional entity id for routes that carry :id (e.g. "/entity/:id").
   * When present, the URL-persistence hook surfaces it alongside the sceneId
   * so router.tsx can substitute it into the route pattern.
   *
   * Consumer: EntityDetailRoute adapter in router.tsx reads this via useParams.
   */
  entityId: z.string().optional(),
});

/** Inferred TypeScript type for the active-scene URL param shape. */
export type ActiveSceneParam = z.infer<typeof ActiveSceneParamSchema>;

// ---------------------------------------------------------------------------
// RouteMapEntry — one entry in the scene-router route table (PD-W6-ROUTING-1)
// ---------------------------------------------------------------------------

/**
 * RouteMapEntrySchema — the typed shape for a single scene-router route entry.
 *
 * Every scene-catalog entry maps to exactly one RouteMapEntry. The route field
 * is typed as SceneRoute (z.infer off scene-catalog — no hand-redeclared
 * string literals). B-3 constructs the route table by iterating SCENE_CATALOG
 * entries and building one RouteMapEntry per scene.
 *
 * PD-W6-ROUTING-1: the array of RouteMapEntry produced by buildRouteMap() is the
 * ONLY source of scene path children spread into router.tsx's createBrowserRouter
 * call. No hardcoded scene path children survive in router.tsx after B-4 wiring.
 *
 * Fields:
 *   - sceneId:           The scene's stable catalog id (SceneEntry.id).
 *   - route:             The registered SceneRoute path literal from scene-catalog.
 *   - requiresEntityId:  When true, the route contains ":id" and B-3 must supply
 *                        a concrete entity id at navigation time.
 *   - title:             Human-readable label for the scene (catalog default).
 *
 * Consumer: B-3 react-specialist builds RouteMapEntry[] via buildRouteMap();
 * router.tsx spreads this as the dynamic scene children (B-4 wiring).
 */
export const RouteMapEntrySchema = z.object({
  /**
   * Stable scene id — primary key. Matches SceneEntry.id in scene-catalog.
   *
   * Consumer: Launcher card click dispatches to this id; the route-map resolves
   * it to the route path for useNavigate().
   */
  sceneId: z.string().min(1),

  /**
   * Registered route path — typed as SceneRoute (z.infer off scene-catalog
   * SceneRouteSchema). A bad route is a TypeScript error at compile time.
   *
   * Consumer: router.tsx uses route as the `path` in the RouteObject children.
   */
  route: SceneRouteSchema,

  /**
   * When true the route carries ":id" and the runtime must substitute a concrete
   * entity id before navigation (mirrors SceneEntry.requiresEntityId).
   *
   * Consumer: Launcher skips or resolves the entity param before navigating;
   * router.tsx uses the EntityDetailRoute adapter for this entry.
   */
  requiresEntityId: z.boolean(),

  /**
   * Human-readable scene title (catalog default; Launcher card heading override
   * from CustomerConfig.scenes[].title takes precedence at render time).
   *
   * Consumer: debug tooling; router.tsx tab-title fallback.
   */
  title: z.string().min(1),
});

/** Inferred TypeScript type for a single route map entry. */
export type RouteMapEntry = z.infer<typeof RouteMapEntrySchema>;

// ---------------------------------------------------------------------------
// RouteMap — the full route map (PD-W6-ROUTING-1 sole-registrar shape)
// ---------------------------------------------------------------------------

/**
 * RouteMapSchema — the complete scene-router route map: a non-empty array of
 * RouteMapEntry values, one per scene-catalog entry.
 *
 * PD-W6-ROUTING-1 invariant (enforced at build/load time by buildRouteMap()):
 *   - Every scene-catalog id has exactly one entry (no missing scene, no duplicate).
 *   - This is the ONLY route table consumed by router.tsx — no parallel hardcoded
 *     scene path array exists in the codebase after B-4 wiring.
 *
 * Consumer: B-3 buildRouteMap() returns RouteMap; B-4 wiring spreads it into
 * createBrowserRouter's children. B-6 gate falsifies by grepping router.tsx for
 * any retained hardcoded scene path literals.
 */
export const RouteMapSchema = z.array(RouteMapEntrySchema).min(1);

/** Inferred TypeScript type for the full route map. */
export type RouteMap = z.infer<typeof RouteMapSchema>;
