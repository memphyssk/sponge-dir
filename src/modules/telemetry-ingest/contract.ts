/**
 * telemetry-ingest/contract.ts — FROZEN wire contract for TelemetryEvent.
 *
 * FROZEN — bump schemaVersion on any field add/rename.
 *
 * This is the M7 gate (AC-6.6-2): M7's telemetry-collector MUST be designed
 * against this exact schema. Any structural change requires a schemaVersion
 * bump; the z.literal enforces this as a hard type + runtime failure on drift.
 *
 * AC-6.6-6 scope fence: this contract covers ONLY scene-enter and scene-exit
 * events. It intentionally excludes aggregation/rollup/session fields, any
 * query/read/export shape, extensible event taxonomy beyond scene-view/dwell,
 * and transport-hardening fields (retry/batch/backpressure).
 *
 * Consumers (B-3+):
 *   - emit.ts: builds TelemetryEvent objects from (sceneId, enteredAt/dwellMs,
 *     attribution); validates against this schema before emitting.
 *   - index.ts: barrel; POST wrapper sends TelemetryEvent[] to the ingest fn.
 *   - api/telemetry.ts (Vercel fn): validates incoming TelemetryEvent[] at the
 *     boundary; malformed/wrong-schemaVersion → typed 4xx, never 5xx.
 *
 * Import pattern for downstream:
 *   import {
 *     TelemetryEventSchema,
 *     TelemetryEventsSchema,
 *     TELEMETRY_SCHEMA_VERSION,
 *   } from "@/modules/telemetry-ingest/contract";
 *   import type { TelemetryEvent } from "@/modules/telemetry-ingest/contract";
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// schemaVersion — the explicit M7 gate sentinel
//
// This is version 1 of the telemetry wire contract. It is independent of
// data-schema's __schemaVersion (currently 2); they version separately because
// they govern different contract surfaces.
// ---------------------------------------------------------------------------

/** Literal constant for the current wire contract version. */
export const TELEMETRY_SCHEMA_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// Attribution — per-link attribution id (AC-6.6-3, LOAD-BEARING)
//
// Every event carries an attribution id so M7 can correlate events to the
// specific demo link that generated them. The field is defined here (contract
// only); the actual token→slug extraction is B-3 scope (emit.ts / index.ts).
//
// Shape: string (the bound slug/linkId) | 'local' | null
//   - string  — a tokenless-but-not-local session; value = the slug/linkId
//               extracted from the W2 6.3 per-link token.
//   - 'local' — a local/dev session (no token in the URL; pnpm run demo).
//   - null    — attribution could not be determined (fallback; not 'local').
//
// The raw token MUST NEVER appear in this contract (AC-6.3-4 inherited posture).
// ---------------------------------------------------------------------------

const AttributionSchema = z.union([
  z.string().min(1), // bound slug/linkId (non-empty string)
  z.literal("local"), // local/dev session
  z.null(), // indeterminate
]);

// ---------------------------------------------------------------------------
// SceneEnterEvent — emitted when the user enters a scene (AC-6.6-1)
// ---------------------------------------------------------------------------

const SceneEnterEventSchema = z.object({
  /**
   * Wire contract version sentinel. z.literal enforces that any payload with
   * a different value fails parse — making schema drift a hard runtime failure.
   *
   * FROZEN — bump to z.literal(2) (and update TELEMETRY_SCHEMA_VERSION) on any
   * field add/rename.
   */
  schemaVersion: z.literal(TELEMETRY_SCHEMA_VERSION),

  /** Discriminant: identifies this as a scene-enter event. */
  kind: z.literal("scene-enter"),

  /** The scene the user entered. Matches the sceneId in the scene catalog. */
  sceneId: z.string().min(1),

  /**
   * ISO-8601 datetime string at which the scene was entered, captured from a
   * monotonic-clock source at emit time (new Date().toISOString()).
   */
  enteredAt: z.string().datetime(),

  /**
   * Per-link attribution id (AC-6.6-3, LOAD-BEARING).
   * See AttributionSchema for the three-variant shape.
   */
  attribution: AttributionSchema,
});

// ---------------------------------------------------------------------------
// SceneExitEvent — emitted when the user exits/advances from a scene (AC-6.6-1)
// ---------------------------------------------------------------------------

const SceneExitEventSchema = z.object({
  /**
   * Wire contract version sentinel.
   *
   * FROZEN — bump to z.literal(2) (and update TELEMETRY_SCHEMA_VERSION) on any
   * field add/rename.
   */
  schemaVersion: z.literal(TELEMETRY_SCHEMA_VERSION),

  /** Discriminant: identifies this as a scene-exit event. */
  kind: z.literal("scene-exit"),

  /** The scene the user exited. Matches the sceneId in the scene catalog. */
  sceneId: z.string().min(1),

  /**
   * Dwell time in milliseconds — the time spent in this scene before exiting.
   * Derived from a monotonic clock (performance.now() delta) at emit time.
   * Non-negative: a monotonic clock guarantees dwellMs >= 0; negative values
   * indicate a clock anomaly and are rejected at the boundary.
   */
  dwellMs: z.number().nonnegative(),

  /**
   * Per-link attribution id (AC-6.6-3, LOAD-BEARING).
   * See AttributionSchema for the three-variant shape.
   */
  attribution: AttributionSchema,
});

// ---------------------------------------------------------------------------
// TelemetryEvent — the canonical M7 gate discriminated union
// ---------------------------------------------------------------------------

/**
 * TelemetryEventSchema — the single frozen source-of-truth wire contract.
 *
 * Modelled as a discriminated union over `kind` so callers can exhaustively
 * branch on the event type without a default fallthrough.
 *
 * FROZEN — bump schemaVersion on any field add/rename (see top-of-file note).
 */
export const TelemetryEventSchema = z.discriminatedUnion("kind", [
  SceneEnterEventSchema,
  SceneExitEventSchema,
]);

/** Inferred TypeScript type for a single telemetry event. */
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;

// ---------------------------------------------------------------------------
// TelemetryEventsSchema — array schema for the ingest boundary
//
// The Vercel ingest function and the client POST wrapper both operate on
// TelemetryEvent[] (AC-6.6-4). Exporting the array schema here keeps the
// boundary validator (B-3/S5) a single-line parse call.
// ---------------------------------------------------------------------------

/**
 * TelemetryEventsSchema — array of TelemetryEvent (the POST body contract).
 *
 * The ingest function validates the raw request body against this schema.
 * Consumers: api/telemetry.ts (Vercel fn boundary, B-3/S5).
 */
export const TelemetryEventsSchema = z.array(TelemetryEventSchema);

/** Inferred TypeScript type for the ingest POST body. */
export type TelemetryEvents = z.infer<typeof TelemetryEventsSchema>;
