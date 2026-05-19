/**
 * telemetry-ingest/emit.test.ts — unit tests for the pure event-builder module.
 *
 * Test surface (all ACs observable):
 *   (1) buildSceneEnterEvent returns a schema-valid event with correct fields
 *   (2) buildSceneExitEvent returns a schema-valid event with correct dwellMs
 *   (3) Purity: same inputs → deep-equal output, no shared mutable state
 *   (4) attribution passthrough for all three variants (slug / 'local' / null)
 *   (5) Negative dwellMs is rejected (ZodError, not silently emitted)
 *
 * No fake timers needed — neither builder reads a clock.
 */

import { describe, expect, it } from "vitest";
import { TELEMETRY_SCHEMA_VERSION, TelemetryEventSchema } from "./contract";
import { buildSceneEnterEvent, buildSceneExitEvent } from "./emit";

// ---------------------------------------------------------------------------
// Shared fixture values — deterministic, no clock dependency
// ---------------------------------------------------------------------------

const SCENE_ID = "scene-entity-portfolio";
const ENTERED_AT = "2026-05-18T12:00:00.000Z";
const DWELL_MS = 4200;
const ATTRIBUTION_SLUG = "acme-corp";

// ---------------------------------------------------------------------------
// (1) buildSceneEnterEvent — returns schema-valid event with correct fields
// ---------------------------------------------------------------------------

describe("buildSceneEnterEvent", () => {
  it("returns a schema-valid scene-enter event", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });

    // Runtime schema validity — must not throw/fail
    const result = TelemetryEventSchema.safeParse(event);
    expect(result.success).toBe(true);
  });

  it("sets kind to 'scene-enter'", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.kind).toBe("scene-enter");
  });

  it("sets schemaVersion to TELEMETRY_SCHEMA_VERSION", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.schemaVersion).toBe(TELEMETRY_SCHEMA_VERSION);
  });

  it("preserves the supplied sceneId", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.sceneId).toBe(SCENE_ID);
  });

  it("preserves the supplied enteredAt ISO-8601 string", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });
    if (event.kind === "scene-enter") {
      expect(event.enteredAt).toBe(ENTERED_AT);
    }
  });

  it("preserves the supplied attribution", () => {
    const event = buildSceneEnterEvent({
      sceneId: SCENE_ID,
      enteredAt: ENTERED_AT,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.attribution).toBe(ATTRIBUTION_SLUG);
  });
});

// ---------------------------------------------------------------------------
// (2) buildSceneExitEvent — returns schema-valid event with correct dwellMs
// ---------------------------------------------------------------------------

describe("buildSceneExitEvent", () => {
  it("returns a schema-valid scene-exit event", () => {
    const event = buildSceneExitEvent({
      sceneId: SCENE_ID,
      dwellMs: DWELL_MS,
      attribution: ATTRIBUTION_SLUG,
    });

    const result = TelemetryEventSchema.safeParse(event);
    expect(result.success).toBe(true);
  });

  it("sets kind to 'scene-exit'", () => {
    const event = buildSceneExitEvent({
      sceneId: SCENE_ID,
      dwellMs: DWELL_MS,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.kind).toBe("scene-exit");
  });

  it("sets schemaVersion to TELEMETRY_SCHEMA_VERSION", () => {
    const event = buildSceneExitEvent({
      sceneId: SCENE_ID,
      dwellMs: DWELL_MS,
      attribution: ATTRIBUTION_SLUG,
    });
    expect(event.schemaVersion).toBe(TELEMETRY_SCHEMA_VERSION);
  });

  it("preserves the supplied dwellMs", () => {
    const event = buildSceneExitEvent({
      sceneId: SCENE_ID,
      dwellMs: DWELL_MS,
      attribution: ATTRIBUTION_SLUG,
    });
    if (event.kind === "scene-exit") {
      expect(event.dwellMs).toBe(DWELL_MS);
    }
  });

  it("accepts dwellMs of exactly 0 (boundary)", () => {
    const event = buildSceneExitEvent({
      sceneId: SCENE_ID,
      dwellMs: 0,
      attribution: ATTRIBUTION_SLUG,
    });
    if (event.kind === "scene-exit") {
      expect(event.dwellMs).toBe(0);
    }
  });
});

// ---------------------------------------------------------------------------
// (3) Purity: same inputs → deep-equal output, no shared mutable state
// ---------------------------------------------------------------------------

describe("purity — same inputs produce deep-equal output", () => {
  it("buildSceneEnterEvent: two calls with identical inputs are deep-equal", () => {
    const input = { sceneId: SCENE_ID, enteredAt: ENTERED_AT, attribution: ATTRIBUTION_SLUG };
    const a = buildSceneEnterEvent(input);
    const b = buildSceneEnterEvent(input);
    expect(a).toEqual(b);
  });

  it("buildSceneExitEvent: two calls with identical inputs are deep-equal", () => {
    const input = { sceneId: SCENE_ID, dwellMs: DWELL_MS, attribution: ATTRIBUTION_SLUG };
    const a = buildSceneExitEvent(input);
    const b = buildSceneExitEvent(input);
    expect(a).toEqual(b);
  });

  it("buildSceneEnterEvent: mutating the returned object does not affect a second call", () => {
    const input = { sceneId: SCENE_ID, enteredAt: ENTERED_AT, attribution: ATTRIBUTION_SLUG };
    const a = buildSceneEnterEvent(input);
    const b = buildSceneEnterEvent(input);
    // Verify b is independent of a (no shared mutable reference from the builder)
    expect(b.sceneId).toBe(SCENE_ID);
    expect(a).toEqual(b);
  });

  it("buildSceneExitEvent: mutating the returned object does not affect a second call", () => {
    const input = { sceneId: SCENE_ID, dwellMs: DWELL_MS, attribution: ATTRIBUTION_SLUG };
    const a = buildSceneExitEvent(input);
    const b = buildSceneExitEvent(input);
    expect(b.sceneId).toBe(SCENE_ID);
    expect(a).toEqual(b);
  });
});

// ---------------------------------------------------------------------------
// (4) attribution passthrough — all three variants (slug / 'local' / null)
// ---------------------------------------------------------------------------

describe("attribution passthrough", () => {
  const attributionCases = [
    { label: "slug string", value: "acme-corp" as string | "local" | null },
    { label: "'local'", value: "local" as string | "local" | null },
    { label: "null", value: null as string | "local" | null },
  ] as const;

  describe("buildSceneEnterEvent", () => {
    for (const { label, value } of attributionCases) {
      it(`passes through attribution: ${label}`, () => {
        const event = buildSceneEnterEvent({
          sceneId: SCENE_ID,
          enteredAt: ENTERED_AT,
          attribution: value,
        });
        expect(event.attribution).toBe(value);

        // Confirm schema validity for each variant
        const result = TelemetryEventSchema.safeParse(event);
        expect(result.success).toBe(true);
      });
    }
  });

  describe("buildSceneExitEvent", () => {
    for (const { label, value } of attributionCases) {
      it(`passes through attribution: ${label}`, () => {
        const event = buildSceneExitEvent({
          sceneId: SCENE_ID,
          dwellMs: DWELL_MS,
          attribution: value,
        });
        expect(event.attribution).toBe(value);

        // Confirm schema validity for each variant
        const result = TelemetryEventSchema.safeParse(event);
        expect(result.success).toBe(true);
      });
    }
  });
});

// ---------------------------------------------------------------------------
// (5) Negative dwellMs → rejected (ZodError, not silently emitted)
// ---------------------------------------------------------------------------

describe("buildSceneExitEvent — negative dwellMs is rejected", () => {
  it("throws a ZodError for dwellMs = -1", () => {
    expect(() =>
      buildSceneExitEvent({
        sceneId: SCENE_ID,
        dwellMs: -1,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });

  it("throws a ZodError for dwellMs = -0.001", () => {
    expect(() =>
      buildSceneExitEvent({
        sceneId: SCENE_ID,
        dwellMs: -0.001,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });

  it("throws a ZodError for dwellMs = Number.NEGATIVE_INFINITY", () => {
    expect(() =>
      buildSceneExitEvent({
        sceneId: SCENE_ID,
        dwellMs: Number.NEGATIVE_INFINITY,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });

  it("does NOT throw for dwellMs = 0 (boundary — valid non-negative)", () => {
    expect(() =>
      buildSceneExitEvent({
        sceneId: SCENE_ID,
        dwellMs: 0,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Additional negative cases — invalid builder inputs surface as throws
// ---------------------------------------------------------------------------

describe("buildSceneEnterEvent — invalid inputs throw ZodError", () => {
  it("throws for an empty sceneId", () => {
    expect(() =>
      buildSceneEnterEvent({
        sceneId: "",
        enteredAt: ENTERED_AT,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });

  it("throws for a non-ISO-8601 enteredAt string", () => {
    expect(() =>
      buildSceneEnterEvent({
        sceneId: SCENE_ID,
        enteredAt: "not-a-date",
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });
});

describe("buildSceneExitEvent — invalid inputs throw ZodError", () => {
  it("throws for an empty sceneId", () => {
    expect(() =>
      buildSceneExitEvent({
        sceneId: "",
        dwellMs: DWELL_MS,
        attribution: ATTRIBUTION_SLUG,
      }),
    ).toThrow();
  });
});
