/**
 * scene-catalog/schema.ts — SD-1 BOARD-V-2-grade shared runtime↔skill contract.
 *
 * This module is the single source of truth for the value-moment scene catalog
 * consumed by BOTH the demo runtime (config-loader scenes[] resolution) AND the
 * future customer-config skill (M4 vendored copy). Every field carries a JSDoc
 * annotation naming at least one real consumer so drift creep is auditable.
 *
 * CATALOG_VERSION is the change-safety mechanism mirroring DATA_SCHEMA_VERSION
 * in data-schema/index.ts. Consumers (runtime + skill) assert this literal at
 * runtime to detect drift between in-repo and vendored copies.
 *
 * Route literals are cross-checked against src/router.tsx at build time via the
 * companion route-guard test (scene-catalog.test.ts). Every entry whose route is
 * not registered in the router is caught before demo day.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Version literal — mirrors DATA_SCHEMA_VERSION discipline (BOARD-V-2 grade)
// ---------------------------------------------------------------------------

/** Bump when any field is added, removed, or renamed. */
export const CATALOG_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// ICP shape — the three prospect archetypes + "neither"
// ---------------------------------------------------------------------------

/**
 * IcpShapeSchema — the four ICP classifications produced by the icp-classifier
 * module and consumed by the skill's value-moment selector.
 *
 * Consumer: customer-config skill (M4) uses this to filter icpShapes[] on each
 * scene entry and select 1–3 appropriate scenes for the prospect.
 */
export const IcpShapeSchema = z.enum([
  "A-rollup",
  "B-complex-enterprise",
  "C-multi-client-agency",
  "neither",
]);

/** Inferred TypeScript type for ICP shape. */
export type IcpShape = z.infer<typeof IcpShapeSchema>;

// ---------------------------------------------------------------------------
// Route literals — cross-checked against src/router.tsx (11 M2 scenes)
// ---------------------------------------------------------------------------

/**
 * SceneRouteSchema — exhaustive union of every registered route path in
 * src/router.tsx (excluding __boot and * catch-all which are not scene routes).
 *
 * Consumer (runtime): config-loader resolves a CustomerConfig.scenes[].id to a
 * catalog entry and navigates to its route. A bad route is a dead curation.
 * Consumer (skill, M4): skill writes scenes[].id values; the catalog's route
 * field lets the skill surface the path without re-deriving it.
 *
 * NOTE: "/entity/:id" uses the parameter form as a route pattern. The runtime
 * substitutes a concrete entity ID when navigating — the catalog carries the
 * pattern so consumers know this route requires an id parameter.
 */
export const SceneRouteSchema = z.union([
  z.literal("/"),
  z.literal("/portfolio"),
  z.literal("/risks"),
  z.literal("/entity/:id"),
  z.literal("/tasks"),
  z.literal("/agents"),
  z.literal("/processes"),
  z.literal("/decisions"),
  z.literal("/integrations/slack"),
  z.literal("/integrations/email"),
  z.literal("/integrations/crm"),
]);

/** Inferred TypeScript type for the registered scene route paths. */
export type SceneRoute = z.infer<typeof SceneRouteSchema>;

// ---------------------------------------------------------------------------
// Integration affinity — which integration mocks pair with a scene
// ---------------------------------------------------------------------------

/**
 * IntegrationAffinitySchema — integrations that naturally pair with a scene.
 *
 * Consumer (skill, M4): value-moment selector uses this to prefer scenes that
 * pair with integrations the prospect already uses (detected from their site).
 * Consumer (runtime): Launcher card may surface an integration badge.
 */
export const IntegrationAffinitySchema = z.enum(["slack", "email", "crm", "none"]);

/** Inferred TypeScript type for integration affinity values. */
export type IntegrationAffinity = z.infer<typeof IntegrationAffinitySchema>;

// ---------------------------------------------------------------------------
// Per-ICP metadata — skill curation signal per scene
// ---------------------------------------------------------------------------

/**
 * IcpMetaSchema — per-ICP-shape metadata attached to each scene entry.
 *
 * Consumer (skill, M4): icp-classifier returns an IcpShape; the skill uses
 * icpShapes[] to filter candidate scenes and curationPriority to rank them.
 * Consumer (runtime): may surface a "why this scene" tooltip keyed to shape.
 *
 * Every field is justified:
 *   - icpShapes[]: skill filtering — without this the skill cannot know which
 *     scenes to offer for a given prospect archetype.
 *   - curationPriority: skill ranking — when multiple scenes fit a shape the
 *     skill needs a signal for which to prefer; explicit beats ad-hoc.
 *   - curatorNote: skill human-readable reasoning — lets the config-skill output
 *     a coherent rationale for why this scene was chosen (improves trust review).
 */
export const IcpMetaSchema = z.object({
  /**
   * Which ICP shapes this scene is appropriate for.
   * A scene may fit multiple shapes or none (empty = narrator-only, skip in auto-curation).
   */
  icpShapes: z.array(IcpShapeSchema),

  /**
   * Curation priority within this scene's icpShapes — lower = higher priority.
   * Used by the skill's value-moment selector to pick the best 1–3 scenes.
   * Range: 1 (show first) to 10 (show last / rarely).
   */
  curationPriority: z.number().int().min(1).max(10),

  /**
   * Human-readable note for the skill's rationale output and human spot-check.
   * Not rendered in the demo UI — skill-side only.
   */
  curatorNote: z.string().min(1),
});

/** Inferred TypeScript type for per-ICP metadata. */
export type IcpMeta = z.infer<typeof IcpMetaSchema>;

// ---------------------------------------------------------------------------
// Scene entry — one entry per M2 value-moment scene
// ---------------------------------------------------------------------------

/**
 * SceneEntrySchema — the full typed shape for one value-moment scene.
 *
 * Every field is justified by a real consumer need:
 *   - id:              runtime resolution (config-loader looks up scenes[].id);
 *                      skill writes scenes[].id values.
 *   - route:           runtime navigation; skill surface (no re-derivation needed).
 *   - title:           Launcher card heading; skill output / spot-check.
 *   - blurb:           Launcher card body copy (one sentence); skill rationale.
 *   - category:        runtime badge ("Read-Side" / "Write-Side") on Launcher cards.
 *   - integrationAffinity: skill integration-preference matching.
 *   - icpMeta:         skill curation + priority ranking (SD-1 BOARD-V-2-grade).
 *   - requiresEntityId: runtime navigation guard — routes like "/entity/:id" need
 *                       a concrete entity id before navigation; consumers must
 *                       substitute it. True = caller must supply an entity id.
 *   - thumbnail?:      Launcher card optional visual; CustomerConfig.scenes[] also
 *                      carries thumbnail? so the skill can override per-prospect.
 */
export const SceneEntrySchema = z.object({
  /**
   * Stable scene identifier — the primary key used by CustomerConfig.scenes[].id
   * to reference a catalog entry. Must be unique across the catalog.
   *
   * Consumer: config-loader validates that every scenes[].id resolves to a
   * catalog entry; skill writes scenes[].id when curating for a prospect.
   */
  id: z.string().min(1),

  /**
   * Registered route path from src/router.tsx.
   * Typed as SceneRoute to catch unregistered routes at compile time.
   *
   * Consumer: runtime navigates to this path on Launcher card click.
   * Consumer (skill): lets the skill expose the path without re-deriving it.
   */
  route: SceneRouteSchema,

  /**
   * Human-readable scene title shown on the Launcher card.
   *
   * Consumer: Launcher UI, CustomerConfig.scenes[].title (skill may override
   * per-prospect but starts from this default).
   */
  title: z.string().min(1),

  /**
   * One-sentence description of what the scene shows. Shown on Launcher card
   * body and in the skill's curator rationale.
   *
   * Consumer: Launcher UI body copy; skill rationale text.
   */
  blurb: z.string().min(1),

  /**
   * Scene category for Launcher card badge.
   *
   * Consumer: Launcher UI renders "Read-Side" / "Write-Side" badge per category.
   */
  category: z.enum(["Read-Side", "Write-Side", "Entry"]),

  /**
   * Which integrations pair naturally with this scene.
   *
   * Consumer: skill prefers scenes whose integrationAffinity matches
   * integrations detected on the prospect's website.
   */
  integrationAffinity: IntegrationAffinitySchema,

  /**
   * Per-ICP metadata driving the skill's curation logic.
   *
   * Consumer: skill filters + ranks scenes by icpShapes/curationPriority;
   * emits curatorNote in its reasoning output.
   */
  icpMeta: IcpMetaSchema,

  /**
   * When true the route contains a parameter (e.g. "/entity/:id") and the
   * runtime must substitute a concrete entity id before navigation.
   *
   * Consumer: runtime navigation guard; Launcher skips or resolves the param.
   */
  requiresEntityId: z.boolean(),

  /**
   * Optional default thumbnail path / URL for the Launcher card.
   * CustomerConfig.scenes[].thumbnail? can override this per-prospect.
   *
   * Consumer: Launcher card image slot; CustomerConfig.scenes[] schema uses
   * the same optional thumbnail? field (BOARD-V-3-#10 field shape parity).
   */
  thumbnail: z.string().optional(),
});

/** Inferred TypeScript type for a single scene catalog entry. */
export type SceneEntry = z.infer<typeof SceneEntrySchema>;

// ---------------------------------------------------------------------------
// Catalog wrapper — versioned, vendorable
// ---------------------------------------------------------------------------

/**
 * SceneCatalogSchema — the versioned wrapper that consumers (runtime + skill)
 * parse to detect drift between in-repo and vendored copies.
 *
 * __catalogVersion mirrors data-schema's __schemaVersion pattern for the same
 * vendoring discipline defined at product-decisions [2026-Q2].
 *
 * Consumer: runtime (config-loader) checks __catalogVersion at startup;
 * skill's vendored copy asserts the same literal so a version bump is caught
 * as a TypeScript error in the vendored file before the skill silently drifts.
 */
export const SceneCatalogSchema = z.object({
  /**
   * Catalog version literal. Bump when SceneEntrySchema changes or entries
   * are added/removed. Mirrors DATA_SCHEMA_VERSION discipline (BOARD-V-2 grade).
   *
   * Consumer: runtime drift-check; skill vendored-copy drift-check (M4).
   */
  __catalogVersion: z.literal(CATALOG_VERSION),

  /**
   * Array of all value-moment scene entries.
   * Minimum 1 entry — an empty catalog is a misconfiguration.
   */
  entries: z.array(SceneEntrySchema).min(1),
});

/** Inferred TypeScript type for the full versioned scene catalog. */
export type SceneCatalog = z.infer<typeof SceneCatalogSchema>;
