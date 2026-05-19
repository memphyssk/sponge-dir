/**
 * scene-catalog — vendorable barrel.
 *
 * SD-1 BOARD-V-2-grade: shared runtime↔skill contract for the 11 M2
 * value-moment scenes. Consumed by:
 *   - config-loader (runtime): resolves CustomerConfig.scenes[].id to an entry;
 *     navigates to entry.route; reads entry.requiresEntityId.
 *   - customer-config skill (M4, vendored): filters scenes by icpMeta.icpShapes,
 *     ranks by icpMeta.curationPriority, writes scenes[].id in CustomerConfig.
 *
 * Vendoring discipline (mirrors data-schema/index.ts):
 *   - CATALOG_VERSION is the drift-check token: skill's vendored copy asserts
 *     z.literal(CATALOG_VERSION); a version bump is a compile error in the skill.
 *   - This barrel is the ONLY import surface for consumers — do not import
 *     from schema.ts or catalog.ts directly.
 *
 * M3/M4 boundary note (Action 4, P-3-plan.md): the live drift-check CI job and
 * actual skill-side vendoring land at M4 when the skill exists. W1 makes the
 * contract vendorable (versioned, self-contained); W1 does NOT build the drift-
 * check against a nonexistent skill directory.
 */

// Run catalog integrity checks at module load (catches misconfiguration early)
import { assertNoDuplicateIds } from "./lookup.js";

assertNoDuplicateIds();

export type { ResolveCuratedScenesResult } from "./lookup.js";
// Re-export the validated catalog singleton and lookup helpers
export {
  assertNoDuplicateIds,
  getRegisteredRoutes,
  getSceneById,
  getScenesByIcpShape,
  isValidSceneId,
  resolveCuratedScenes,
  SCENE_CATALOG,
} from "./lookup.js";

export type {
  IcpMeta,
  IcpShape,
  IntegrationAffinity,
  SceneCatalog,
  SceneEntry,
  SceneRoute,
} from "./schema.js";
// Re-export the schema types and Zod schemas (vendorable)
export {
  CATALOG_VERSION,
  IcpMetaSchema,
  IcpShapeSchema,
  IntegrationAffinitySchema,
  SceneCatalogSchema,
  SceneEntrySchema,
  SceneRouteSchema,
} from "./schema.js";
