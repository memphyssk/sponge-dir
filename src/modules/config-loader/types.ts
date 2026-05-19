/**
 * config-loader/types.ts — CustomerConfig Zod schema + z.infer type.
 *
 * BOARD-V-3-#10 (SETTLED 7/7): CustomerConfig.scenes[] is the curated 1–3
 * per-prospect value-moment list. Wire it — do NOT reopen the Launcher decision.
 *
 * Field shape is congruent with launcher.md §Data-consumed:
 *   customerConfig.customerName, customerConfig.brandLogo?,
 *   customerConfig.framingLine, customerConfig.scenes[]
 *   (each: id, title, blurb, thumbnail?)
 *
 * Vendoring discipline (mirrors data-schema/index.ts + scene-catalog):
 *   CUSTOMER_CONFIG_VERSION is the drift-check token. Skill's vendored copy
 *   asserts z.literal(CUSTOMER_CONFIG_VERSION); a version bump is a compile
 *   error in the vendored file before the skill silently drifts.
 *
 * B-1 scope: types + Zod only. The React context provider, useCustomerConfig()
 * hook, and import.meta.glob loader are B-3 (config-loader/index.tsx).
 */

import { z } from "zod";

import type {
  AgentsSchema,
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "../data-schema/index.js";

// ---------------------------------------------------------------------------
// Version literal — mirrors DATA_SCHEMA_VERSION discipline (BOARD-V-2 grade)
// ---------------------------------------------------------------------------

/** Bump when any CustomerConfig field is added, removed, or renamed. */
export const CUSTOMER_CONFIG_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// CustomerConfig.scenes[] entry — BOARD-V-3-#10 settled shape
// ---------------------------------------------------------------------------

/**
 * ConfigSceneEntrySchema — one entry in CustomerConfig.scenes[].
 *
 * Field-level justification (every field has a real consumer):
 *   - id:         config-loader resolves this against scene-catalog to get the
 *                 route; an unresolved id is a named curation error (not silent).
 *   - title:      Launcher card heading override — the skill may set a
 *                 prospect-specific title differing from the catalog default.
 *   - blurb:      Launcher card body copy — skill may tailor the one-liner to
 *                 the prospect's own language (e.g., "your 12 portfolio companies"
 *                 instead of the generic catalog blurb).
 *   - thumbnail?: Launcher card visual slot — optional; catalog default is used
 *                 when absent. Matches launcher.md §Data-consumed field shape.
 *
 * Validation constraints:
 *   - id must be a non-empty string (config-loader does the catalog lookup;
 *     the schema does not embed the catalog to avoid a circular dep).
 *   - title and blurb must be non-empty strings (Launcher renders them; empty
 *     strings produce invisible / misleading cards).
 *   - thumbnail is an optional string (URL or relative path; no format check
 *     here — runtime renders it as an <img> src and handles 404 gracefully).
 */
export const ConfigSceneEntrySchema = z.object({
  /**
   * Scene id — must match an id in the scene-catalog.
   *
   * Consumer: config-loader validates this against SCENE_CATALOG after parsing;
   * an unknown id surfaces a named error ("unknown scene id 'X' — check scene-catalog").
   * Consumer (skill): the skill writes this field when curating scenes[] for a prospect.
   */
  id: z.string().min(1),

  /**
   * Scene title for this prospect — shown on the Launcher card heading.
   * The skill may customize this from the catalog default to use the prospect's
   * own vocabulary (e.g., "Your 12 portfolio companies" instead of "Portfolio overview").
   *
   * Consumer: Launcher card heading (launcher.md §Data-consumed: scenes[].title).
   */
  title: z.string().min(1),

  /**
   * One-sentence description shown on the Launcher card body.
   * The skill may tailor this to the prospect's industry/language.
   *
   * Consumer: Launcher card body (launcher.md §Data-consumed: scenes[].blurb).
   */
  blurb: z.string().min(1),

  /**
   * Optional thumbnail URL or relative path for the Launcher card image slot.
   * When absent the runtime falls back to the catalog entry's default thumbnail
   * (or renders the card without an image if the catalog entry also has none).
   *
   * Consumer: Launcher card image slot (launcher.md §Data-consumed: scenes[].thumbnail).
   */
  thumbnail: z.string().optional(),
});

/** Inferred TypeScript type for a single CustomerConfig scene entry. */
export type ConfigSceneEntry = z.infer<typeof ConfigSceneEntrySchema>;

// ---------------------------------------------------------------------------
// CustomerConfig — top-level schema
// ---------------------------------------------------------------------------

/**
 * CustomerConfigSchema — the full typed shape for a per-prospect demo config.
 *
 * This schema is:
 *   1. Validated at runtime by config-loader when it reads config.json.
 *   2. Vendored into the customer-config skill (M4) so the skill's output is
 *      type-checked against the same contract without re-declaring the shape.
 *
 * Field-level justification (every field has a real consumer):
 *   - __configVersion:  drift-check token (mirrors __schemaVersion discipline).
 *   - customerName:     Launcher header banner — displayed as the prospect's name.
 *   - brandLogo?:       Launcher header logo slot — URL/path or absent (text fallback).
 *   - framingLine:      Launcher header subtitle — the one-line orienting frame
 *                       ("Here's what Sponge looks like for goautonomous.io").
 *   - scenes[]:         BOARD-V-3-#10 settled — curated 1–3 per-prospect value-moment
 *                       list; Launcher renders one tile per entry.
 *   - icpShape?:        Optional diagnostic for the presenter and config-loader to
 *                       know which ICP shape the skill classified (not rendered in UI).
 *   - slug?:            The customer slug used to load this config; stored for the
 *                       Launcher's footer diagnostic display.
 *
 * Constraints:
 *   - scenes[] must contain 1–3 entries (BOARD-V-3-#10: curated 1–3).
 *     Zero scenes is a degenerate config (handled by Launcher empty-state; not a crash).
 *     More than 3 scenes is a curation mistake; the schema rejects it loudly.
 */
export const CustomerConfigSchema = z.object({
  /**
   * Config version literal. Bump when CustomerConfigSchema changes.
   * Mirrors data-schema's __schemaVersion pattern for vendoring discipline.
   *
   * Consumer: config-loader drift-check; skill vendored-copy drift-check (M4).
   */
  __configVersion: z.literal(CUSTOMER_CONFIG_VERSION),

  /**
   * The prospect's company name — displayed verbatim in the Launcher header banner.
   *
   * Consumer: Launcher customerConfig.customerName (launcher.md §Data-consumed).
   */
  customerName: z.string().min(1),

  /**
   * Optional URL or relative path for the prospect's brand logo.
   * When absent the Launcher renders the customerName as text (text-name fallback).
   *
   * Consumer: Launcher customerConfig.brandLogo? (launcher.md §Data-consumed).
   */
  brandLogo: z.string().optional(),

  /**
   * One-line orienting frame shown as the Launcher subtitle.
   * Example: "Here's what Sponge looks like for goautonomous.io".
   * The skill generates this from the prospect's context.
   *
   * Consumer: Launcher customerConfig.framingLine (launcher.md §Data-consumed).
   */
  framingLine: z.string().min(1),

  /**
   * Curated 1–3 value-moment scenes for this prospect (BOARD-V-3-#10 SETTLED).
   * Each entry must reference a valid scene-catalog id.
   *
   * Constraint: min 1, max 3 (per BOARD-V-3-#10 "curated 1–3 per-prospect list").
   * Zero scenes → Launcher empty-state (handled gracefully, not a crash).
   * The config-loader validates each entry's id against the scene-catalog after
   * Zod parsing so unknown ids surface as named errors.
   *
   * Consumer: Launcher customerConfig.scenes[] (launcher.md §Data-consumed).
   */
  scenes: z.array(ConfigSceneEntrySchema).min(1).max(3),

  /**
   * Optional ICP shape classification for diagnostic / skill provenance.
   * Not rendered in the demo UI — presenter-facing diagnostic only.
   *
   * Consumer: config-loader may log this for debugging; future skill output
   * validation may check this against the scene catalog's icpMeta.
   */
  icpShape: z
    .enum(["A-rollup", "B-complex-enterprise", "C-multi-client-agency", "neither"])
    .optional(),

  /**
   * Optional customer slug — the directory name under demos/<slug>/.
   * Stored here for the Launcher footer diagnostic display
   * ("config loaded for slug=goautonomous").
   *
   * Consumer: Launcher footer diagnostic (launcher.md §Content sections #3).
   */
  slug: z.string().optional(),
});

/** Inferred TypeScript type for the full CustomerConfig. */
export type CustomerConfig = z.infer<typeof CustomerConfigSchema>;

// ---------------------------------------------------------------------------
// CustomerData — per-customer 8-domain validated payload (F1 fix)
//
// Built from z.infer of the data-schema v2 schemas (BOARD-V-2 frozen).
// Do NOT hand-redeclare these types; import + infer only.
// Each domain is an array of its schema's inferred type (matching how the
// data files are structured: each *.json is an array of domain records).
//
// CUSTOMER_CONFIG_VERSION decision: this type is additive to ConfigLoadSuccess
// (new field `data`). The vendorable customer-config skill does not yet exist
// (no M4 skill installed), so there is no vendored copy to drift-check against.
// No version bump is warranted — bumping would create version theatre for an
// external consumer that does not exist yet. Decision: HOLD at version 1.
// Revisit at M4 skill-creation: bump then if the skill's vendored copy needs
// to assert the full data surface.
// ---------------------------------------------------------------------------

/**
 * CustomerData — the bag of all 8 validated per-customer domain arrays.
 * Each field is an array of the corresponding data-schema v2 inferred type.
 *
 * Constructed by the loader after all data/*.json files pass Zod validation.
 * Consumer: mock-data-layer (3.3) reads this to derive per-prospect seeded state.
 */
export type CustomerData = {
  readonly entities: z.infer<typeof EntitiesSchema>[];
  readonly risks: z.infer<typeof RisksSchema>[];
  readonly decisions: z.infer<typeof DecisionsSchema>[];
  readonly tasks: z.infer<typeof TasksSchema>[];
  readonly agents: z.infer<typeof AgentsSchema>[];
  readonly exhaust: z.infer<typeof ExhaustSchema>[];
  readonly playbooks: z.infer<typeof PlaybooksSchema>[];
  readonly lineage: z.infer<typeof LineageSchema>[];
};

// ---------------------------------------------------------------------------
// Validation result types — config-loader error surface (B-3 loader consumes these)
// ---------------------------------------------------------------------------

/**
 * ConfigLoadSuccess — returned by the B-3 loader when config.json parses cleanly
 * and all scenes[].id values resolve against the scene-catalog.
 *
 * Consumer: useCustomerConfig() hook (B-3); Launcher reads config from this.
 * The `data` field carries the validated per-customer 8-domain payload (F1 fix).
 */
export type ConfigLoadSuccess = {
  readonly status: "success";
  readonly config: CustomerConfig;
  readonly data: CustomerData;
};

/**
 * ConfigLoadError — returned by the B-3 loader for any load failure.
 *
 * Error kinds (friendly placeholder mapping per launcher.md §States / §Error):
 *   - "not-found":        config.json missing for slug ("config not found for slug=X")
 *   - "schema-invalid":   config.json fails Zod validation (named field errors)
 *   - "unknown-scene-id": scenes[].id not found in scene-catalog (curation mistake)
 *   - "data-invalid":     demos/<slug>/data/*.json fails domain Zod validation
 *
 * Consumer: B-3 loader; Launcher renders the friendly placeholder per errorKind.
 */
export type ConfigLoadError = {
  readonly status: "error";
  readonly errorKind: "not-found" | "schema-invalid" | "unknown-scene-id" | "data-invalid";
  /** Human-readable description for the presenter-facing friendly placeholder. */
  readonly message: string;
  /** The slug that was attempted, for the error placeholder copy. */
  readonly slug: string;
};

/** Union result type returned by the B-3 config loader function. */
export type ConfigLoadResult = ConfigLoadSuccess | ConfigLoadError;
