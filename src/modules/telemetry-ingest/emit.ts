/**
 * telemetry-ingest/emit.ts — pure event-builder module (AC-6.6-1, AC-6.6-2).
 *
 * Builds schema-valid TelemetryEvent objects and validates each through the
 * frozen S1 wire contract before returning. Both builders are pure and
 * side-effect-free: same inputs always produce deep-equal outputs; no clock
 * reads, no network, no globals.
 *
 * Callers supply all time/dwell values:
 *   - enteredAt  : `new Date().toISOString()` at the call site (caller's clock)
 *   - dwellMs    : monotonic delta from `performance.now()` at the call site
 *
 * Error contract (programmer error surface, NOT user-facing):
 *   Both builders call `TelemetryEventSchema.parse(...)` which throws a
 *   `ZodError` on invalid input. Invalid inputs (e.g. negative dwellMs,
 *   non-ISO-8601 enteredAt, empty sceneId) are programming errors and must
 *   not be swallowed here. Fire-and-forget swallowing happens at S3/the
 *   client POST wrapper — NOT here.
 *
 * Exports:
 *   buildSceneEnterEvent  — builds a validated scene-enter TelemetryEvent
 *   buildSceneExitEvent   — builds a validated scene-exit TelemetryEvent
 *
 * Import pattern:
 *   import { buildSceneEnterEvent, buildSceneExitEvent }
 *     from "@/modules/telemetry-ingest/emit";
 */

import { TELEMETRY_SCHEMA_VERSION, type TelemetryEvent, TelemetryEventSchema } from "./contract";

// ---------------------------------------------------------------------------
// Input types (local; not exported — callers use named parameters directly)
// ---------------------------------------------------------------------------

/** Inputs for a scene-enter event builder. */
interface SceneEnterInput {
  /** The scene the user entered. Must match a scene catalog id; non-empty. */
  sceneId: string;
  /**
   * ISO-8601 datetime at which the scene was entered.
   * Callers supply `new Date().toISOString()` — the clock read lives at the
   * call site so the builder remains pure and deterministically testable.
   */
  enteredAt: string;
  /** Per-link attribution id: a slug string, 'local', or null. */
  attribution: string | null;
}

/** Inputs for a scene-exit event builder. */
interface SceneExitInput {
  /** The scene the user exited. Must match a scene catalog id; non-empty. */
  sceneId: string;
  /**
   * Dwell time in milliseconds (non-negative).
   * Callers derive this from a `performance.now()` delta — the monotonic
   * clock lives at the call site, not here.
   */
  dwellMs: number;
  /** Per-link attribution id: a slug string, 'local', or null. */
  attribution: string | null;
}

// ---------------------------------------------------------------------------
// buildSceneEnterEvent — AC-6.6-1 / AC-6.6-2
// ---------------------------------------------------------------------------

/**
 * buildSceneEnterEvent — construct and validate a scene-enter TelemetryEvent.
 *
 * @param input.sceneId     - Non-empty scene identifier.
 * @param input.enteredAt   - ISO-8601 datetime string (from caller's clock).
 * @param input.attribution - Slug string | 'local' | null.
 * @returns                 - A schema-valid TelemetryEvent (kind: 'scene-enter').
 * @throws ZodError         - If any input violates the frozen wire contract
 *                            (programmer error — do not catch here).
 *
 * Pure: same inputs → same output. No side effects, no clock reads.
 */
export function buildSceneEnterEvent(input: SceneEnterInput): TelemetryEvent {
  const { sceneId, enteredAt, attribution } = input;
  return TelemetryEventSchema.parse({
    schemaVersion: TELEMETRY_SCHEMA_VERSION,
    kind: "scene-enter",
    sceneId,
    enteredAt,
    attribution,
  });
}

// ---------------------------------------------------------------------------
// buildSceneExitEvent — AC-6.6-1 / AC-6.6-2
// ---------------------------------------------------------------------------

/**
 * buildSceneExitEvent — construct and validate a scene-exit TelemetryEvent.
 *
 * @param input.sceneId     - Non-empty scene identifier.
 * @param input.dwellMs     - Non-negative dwell milliseconds (from caller's
 *                            monotonic clock delta).
 * @param input.attribution - Slug string | 'local' | null.
 * @returns                 - A schema-valid TelemetryEvent (kind: 'scene-exit').
 * @throws ZodError         - If any input violates the frozen wire contract
 *                            (programmer error — do not catch here).
 *
 * Pure: same inputs → same output. No side effects, no clock reads.
 */
export function buildSceneExitEvent(input: SceneExitInput): TelemetryEvent {
  const { sceneId, dwellMs, attribution } = input;
  return TelemetryEventSchema.parse({
    schemaVersion: TELEMETRY_SCHEMA_VERSION,
    kind: "scene-exit",
    sceneId,
    dwellMs,
    attribution,
  });
}
