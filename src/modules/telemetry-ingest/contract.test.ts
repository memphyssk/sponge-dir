/**
 * telemetry-ingest/contract.test.ts — contract tests for the frozen
 * TelemetryEvent wire schema (AC-6.6-2 observable: makes the M7 gate
 * falsifiable now).
 *
 * Test surface:
 *   (1) valid scene-enter and scene-exit events parse successfully
 *   (2) schemaVersion literal is exactly 1; wrong/absent schemaVersion fails
 *   (3) dwellMs rejects negative values
 *   (4) attribution accepts slug string, 'local', and null; rejects wrong types
 *   (5) z.infer type-level assertion (satisfies check)
 */

import { describe, expect, it } from "vitest";
import {
  TELEMETRY_SCHEMA_VERSION,
  type TelemetryEvent,
  TelemetryEventSchema,
  type TelemetryEvents,
  TelemetryEventsSchema,
} from "./contract";

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

const validEnterEvent = {
  schemaVersion: 1 as const,
  kind: "scene-enter" as const,
  sceneId: "scene-entity-portfolio",
  enteredAt: "2026-05-18T12:00:00.000Z",
  attribution: "acme-corp",
} satisfies TelemetryEvent;

const validExitEvent = {
  schemaVersion: 1 as const,
  kind: "scene-exit" as const,
  sceneId: "scene-entity-portfolio",
  dwellMs: 4200,
  attribution: "acme-corp",
} satisfies TelemetryEvent;

// ---------------------------------------------------------------------------
// (1) Valid event parsing
// ---------------------------------------------------------------------------

describe("TelemetryEventSchema — valid events parse", () => {
  it("parses a valid scene-enter event", () => {
    const result = TelemetryEventSchema.safeParse(validEnterEvent);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.kind).toBe("scene-enter");
      expect(result.data.sceneId).toBe("scene-entity-portfolio");
      if (result.data.kind === "scene-enter") {
        expect(result.data.enteredAt).toBe("2026-05-18T12:00:00.000Z");
      }
    }
  });

  it("parses a valid scene-exit event", () => {
    const result = TelemetryEventSchema.safeParse(validExitEvent);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.kind).toBe("scene-exit");
      expect(result.data.sceneId).toBe("scene-entity-portfolio");
      if (result.data.kind === "scene-exit") {
        expect(result.data.dwellMs).toBe(4200);
      }
    }
  });

  it("parses a scene-exit event with dwellMs of exactly 0", () => {
    const result = TelemetryEventSchema.safeParse({ ...validExitEvent, dwellMs: 0 });
    expect(result.success).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// (2) schemaVersion literal enforcement
// ---------------------------------------------------------------------------

describe("TelemetryEventSchema — schemaVersion enforcement", () => {
  it("TELEMETRY_SCHEMA_VERSION constant equals 1", () => {
    expect(TELEMETRY_SCHEMA_VERSION).toBe(1);
  });

  it("parses an event with schemaVersion === 1", () => {
    const result = TelemetryEventSchema.safeParse(validEnterEvent);
    expect(result.success).toBe(true);
  });

  it("rejects schemaVersion === 0", () => {
    const result = TelemetryEventSchema.safeParse({ ...validEnterEvent, schemaVersion: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects schemaVersion === 2 (future version — fails hard on current schema)", () => {
    const result = TelemetryEventSchema.safeParse({ ...validEnterEvent, schemaVersion: 2 });
    expect(result.success).toBe(false);
  });

  it("rejects absent schemaVersion", () => {
    const { schemaVersion: _dropped, ...withoutVersion } = validEnterEvent;
    const result = TelemetryEventSchema.safeParse(withoutVersion);
    expect(result.success).toBe(false);
  });

  it("rejects schemaVersion as a string", () => {
    const result = TelemetryEventSchema.safeParse({ ...validEnterEvent, schemaVersion: "1" });
    expect(result.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// (3) dwellMs non-negative enforcement (AC-6.6-2 / Jenny LOW)
// ---------------------------------------------------------------------------

describe("TelemetryEventSchema — dwellMs non-negative", () => {
  it("accepts dwellMs === 0 (boundary)", () => {
    const result = TelemetryEventSchema.safeParse({ ...validExitEvent, dwellMs: 0 });
    expect(result.success).toBe(true);
  });

  it("accepts a positive dwellMs", () => {
    const result = TelemetryEventSchema.safeParse({ ...validExitEvent, dwellMs: 99999 });
    expect(result.success).toBe(true);
  });

  it("rejects dwellMs === -1", () => {
    const result = TelemetryEventSchema.safeParse({ ...validExitEvent, dwellMs: -1 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const dwellError = result.error.issues.find((i) => i.path.includes("dwellMs"));
      expect(dwellError).toBeDefined();
    }
  });

  it("rejects dwellMs === -0.001", () => {
    const result = TelemetryEventSchema.safeParse({ ...validExitEvent, dwellMs: -0.001 });
    expect(result.success).toBe(false);
  });

  it("scene-enter events do not have a dwellMs field", () => {
    // Verify the discriminated union correctly excludes dwellMs from enter events
    const result = TelemetryEventSchema.safeParse(validEnterEvent);
    expect(result.success).toBe(true);
    if (result.success && result.data.kind === "scene-enter") {
      // @ts-expect-error — dwellMs must not exist on scene-enter (compile-time check)
      expect(result.data.dwellMs).toBeUndefined();
    }
  });
});

// ---------------------------------------------------------------------------
// (4) attribution field — three valid variants + rejection of wrong types
// ---------------------------------------------------------------------------

describe("TelemetryEventSchema — attribution variants", () => {
  it("accepts attribution as a non-empty slug string", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: "acme-corp",
    });
    expect(result.success).toBe(true);
  });

  it("accepts attribution as 'local'", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: "local",
    });
    expect(result.success).toBe(true);
  });

  it("accepts attribution as null", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects attribution as a number", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: 42,
    });
    expect(result.success).toBe(false);
  });

  it("rejects attribution as undefined (field must be present)", () => {
    const { attribution: _dropped, ...withoutAttribution } = validEnterEvent;
    const result = TelemetryEventSchema.safeParse(withoutAttribution);
    expect(result.success).toBe(false);
  });

  it("rejects attribution as an empty string (slug must be non-empty)", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects attribution as an object", () => {
    const result = TelemetryEventSchema.safeParse({
      ...validEnterEvent,
      attribution: { slug: "acme" },
    });
    expect(result.success).toBe(false);
  });

  it("attribution on scene-exit also accepts slug, 'local', and null", () => {
    const cases = ["any-slug", "local", null] as const;
    for (const attribution of cases) {
      const result = TelemetryEventSchema.safeParse({ ...validExitEvent, attribution });
      expect(result.success).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// (5) Type-level assertion — z.infer type matches expectation (satisfies)
// ---------------------------------------------------------------------------

describe("TelemetryEvent type-level assertions", () => {
  it("TelemetryEvent is assignable from a valid scene-enter fixture (satisfies check)", () => {
    // The `satisfies TelemetryEvent` at fixture definition (top of file) is the
    // primary compile-time gate. This runtime test confirms the schema accepts
    // the same value, closing the loop between type and runtime behaviour.
    const result = TelemetryEventSchema.safeParse(validEnterEvent);
    expect(result.success).toBe(true);
  });

  it("TelemetryEvent is assignable from a valid scene-exit fixture (satisfies check)", () => {
    const result = TelemetryEventSchema.safeParse(validExitEvent);
    expect(result.success).toBe(true);
  });

  it("TelemetryEvents (array) parses a mixed valid batch", () => {
    const batch = [validEnterEvent, validExitEvent];
    const result = TelemetryEventsSchema.safeParse(batch);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toHaveLength(2);
    }
  });

  it("TelemetryEvents (array) rejects a batch containing one invalid event", () => {
    const batch = [validEnterEvent, { ...validExitEvent, dwellMs: -5 }];
    const result = TelemetryEventsSchema.safeParse(batch);
    expect(result.success).toBe(false);
  });

  it("TelemetryEvents (array) accepts an empty batch", () => {
    const result = TelemetryEventsSchema.safeParse([]);
    expect(result.success).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Type alias smoke — ensure the exported types are usable at the call-site
// ---------------------------------------------------------------------------

// This block is compile-time only (no assertions needed at runtime).
// It verifies the exported types satisfy expected structural constraints.
{
  // A scene-enter event shape
  const _enter: TelemetryEvent = {
    schemaVersion: 1,
    kind: "scene-enter",
    sceneId: "s1",
    enteredAt: "2026-05-18T00:00:00.000Z",
    attribution: "slug-a",
  };

  // A scene-exit event shape
  const _exit: TelemetryEvent = {
    schemaVersion: 1,
    kind: "scene-exit",
    sceneId: "s1",
    dwellMs: 100,
    attribution: null,
  };

  // An array of events
  const _batch: TelemetryEvents = [_enter, _exit];

  // Exhaust the discriminant so TypeScript confirms both arms are covered
  function _exhaustKind(event: TelemetryEvent): string {
    switch (event.kind) {
      case "scene-enter":
        return event.enteredAt;
      case "scene-exit":
        return String(event.dwellMs);
    }
  }

  // Suppress unused-variable warnings from the type-only block
  void _enter;
  void _exit;
  void _batch;
  void _exhaustKind;
}
