/**
 * data-schema round-trip tests (AC4 + AC5)
 *
 * Table-driven: mirrors the SCHEMA_MAP in scripts/validate-configs.ts.
 * For each domain:
 *   - <domain>.valid.json   → Schema.parse() must succeed and return typed object
 *                             incl. __schemaVersion
 *   - <domain>.invalid.json → Schema.safeParse().success must be false
 *
 * Also asserts DATA_SCHEMA_VERSION === 2 (barrel constant, __schemaVersion 2
 * amendment per BOARD V-2-schema-underspec-wave-2 Option A).
 *
 * Additional v2 tests:
 *   - entities valid fixture includes trajectory field (round-trip check)
 *   - exhaust valid fixture includes sourceApp field (round-trip check)
 *   - deriveRiskState() unit cases covering all three axes
 *   - sourceChannelToApp map completeness and correctness
 */

import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";

import {
  AgentsSchema,
  DATA_SCHEMA_VERSION,
  DecisionsSchema,
  deriveRiskState,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  sourceChannelToApp,
  TasksSchema,
} from "../index.js";

// ── Fixture imports (resolveJsonModule: true in tsconfig) ──────────────────

import agentsInvalid from "../__fixtures__/agents.invalid.json";
import agentsValid from "../__fixtures__/agents.valid.json";
import decisionsInvalid from "../__fixtures__/decisions.invalid.json";
import decisionsValid from "../__fixtures__/decisions.valid.json";
import entitiesInvalid from "../__fixtures__/entities.invalid.json";
import entitiesValid from "../__fixtures__/entities.valid.json";
import exhaustInvalid from "../__fixtures__/exhaust.invalid.json";
import exhaustValid from "../__fixtures__/exhaust.valid.json";
import lineageInvalid from "../__fixtures__/lineage.invalid.json";
import lineageValid from "../__fixtures__/lineage.valid.json";
import playbooksInvalid from "../__fixtures__/playbooks.invalid.json";
import playbooksValid from "../__fixtures__/playbooks.valid.json";
import risksInvalid from "../__fixtures__/risks.invalid.json";
import risksValid from "../__fixtures__/risks.valid.json";
import tasksInvalid from "../__fixtures__/tasks.invalid.json";
import tasksValid from "../__fixtures__/tasks.valid.json";

// ── Schema map (mirrors scripts/validate-configs.ts SCHEMA_MAP) ─────────────

interface DomainEntry {
  schema: ZodTypeAny;
  valid: unknown;
  invalid: unknown;
}

const DOMAIN_TABLE: Record<string, DomainEntry> = {
  agents: { schema: AgentsSchema, valid: agentsValid, invalid: agentsInvalid },
  decisions: {
    schema: DecisionsSchema,
    valid: decisionsValid,
    invalid: decisionsInvalid,
  },
  entities: {
    schema: EntitiesSchema,
    valid: entitiesValid,
    invalid: entitiesInvalid,
  },
  exhaust: { schema: ExhaustSchema, valid: exhaustValid, invalid: exhaustInvalid },
  lineage: { schema: LineageSchema, valid: lineageValid, invalid: lineageInvalid },
  playbooks: {
    schema: PlaybooksSchema,
    valid: playbooksValid,
    invalid: playbooksInvalid,
  },
  risks: { schema: RisksSchema, valid: risksValid, invalid: risksInvalid },
  tasks: { schema: TasksSchema, valid: tasksValid, invalid: tasksInvalid },
};

// ── Tests ────────────────────────────────────────────────────────────────────

describe("data-schema barrel", () => {
  it("exports DATA_SCHEMA_VERSION === 2", () => {
    expect(DATA_SCHEMA_VERSION).toBe(2);
  });
});

describe("data-schema round-trip", () => {
  for (const [domain, { schema, valid, invalid }] of Object.entries(DOMAIN_TABLE)) {
    describe(domain, () => {
      it("valid fixture parses successfully and includes __schemaVersion 2", () => {
        const result = schema.parse(valid);
        // parse() throws on failure — reaching here means success
        expect(result).toBeDefined();
        expect((result as Record<string, unknown>).__schemaVersion).toBe(2);
      });

      it("invalid fixture is rejected by safeParse", () => {
        const result = schema.safeParse(invalid);
        expect(result.success).toBe(false);
        if (!result.success) {
          // Must carry at least one path-bearing issue (AC5)
          expect(result.error.issues.length).toBeGreaterThan(0);
        }
      });
    });
  }
});

// ── v2 field round-trip: trajectory on entities ──────────────────────────────

describe("entities v2 — trajectory field", () => {
  it("valid fixture round-trips trajectory value", () => {
    const result = EntitiesSchema.parse(entitiesValid);
    expect(result.trajectory).toBe("accelerating");
  });

  it("rejects entity missing trajectory", () => {
    const { trajectory: _drop, ...withoutTrajectory } = EntitiesSchema.parse(entitiesValid);
    const result = EntitiesSchema.safeParse(withoutTrajectory);
    expect(result.success).toBe(false);
  });

  it("rejects entity with invalid trajectory value", () => {
    const result = EntitiesSchema.safeParse({
      ...EntitiesSchema.parse(entitiesValid),
      trajectory: "flat", // not in enum
    });
    expect(result.success).toBe(false);
  });

  it("accepts all valid trajectory values", () => {
    const base = EntitiesSchema.parse(entitiesValid);
    for (const t of ["accelerating", "stable", "slipping"] as const) {
      expect(EntitiesSchema.safeParse({ ...base, trajectory: t }).success).toBe(true);
    }
  });

  it("accepts entity without riskState (riskState is optional)", () => {
    const base = EntitiesSchema.parse(entitiesValid);
    const { riskState: _drop, ...withoutRiskState } = base;
    expect(EntitiesSchema.safeParse(withoutRiskState).success).toBe(true);
  });

  it("accepts entity with riskState: on-track", () => {
    const base = EntitiesSchema.parse(entitiesValid);
    expect(EntitiesSchema.safeParse({ ...base, riskState: "on-track" }).success).toBe(true);
  });

  it("accepts entity with riskState: at-risk", () => {
    const base = EntitiesSchema.parse(entitiesValid);
    expect(EntitiesSchema.safeParse({ ...base, riskState: "at-risk" }).success).toBe(true);
  });
});

// ── v2 field round-trip: sourceApp on exhaust ────────────────────────────────

describe("exhaust v2 — sourceApp field", () => {
  it("valid fixture round-trips sourceApp value", () => {
    const result = ExhaustSchema.parse(exhaustValid);
    expect(result.sourceApp).toBe("zoom");
  });

  it("accepts exhaust without sourceApp (sourceApp is optional)", () => {
    const base = ExhaustSchema.parse(exhaustValid);
    const { sourceApp: _drop, ...withoutSourceApp } = base;
    expect(ExhaustSchema.safeParse(withoutSourceApp).success).toBe(true);
  });

  it("rejects exhaust with invalid sourceApp value", () => {
    const base = ExhaustSchema.parse(exhaustValid);
    const result = ExhaustSchema.safeParse({ ...base, sourceApp: "teams" }); // not in enum
    expect(result.success).toBe(false);
  });

  it("accepts all valid sourceApp values", () => {
    const base = ExhaustSchema.parse(exhaustValid);
    for (const app of ["gmail", "slack", "linear", "hubspot", "zoom", "other"] as const) {
      expect(ExhaustSchema.safeParse({ ...base, sourceApp: app }).success).toBe(true);
    }
  });
});

// ── deriveRiskState unit cases ───────────────────────────────────────────────

describe("deriveRiskState", () => {
  // Axis 1: stalled status → always at-risk
  it("returns at-risk for status=stalled (axis 1 — no open risks provided)", () => {
    expect(deriveRiskState({ status: "stalled" })).toBe("at-risk");
  });

  it("returns at-risk for status=stalled even with empty risks array", () => {
    expect(deriveRiskState({ status: "stalled" }, [])).toBe("at-risk");
  });

  it("returns at-risk for status=stalled with open high risk (axis 1 fires first)", () => {
    expect(deriveRiskState({ status: "stalled" }, [{ severity: "high", status: "open" }])).toBe(
      "at-risk",
    );
  });

  // Axis 2: open risk with severity critical or high → at-risk
  it("returns at-risk for active entity with open critical risk (axis 2)", () => {
    expect(deriveRiskState({ status: "active" }, [{ severity: "critical", status: "open" }])).toBe(
      "at-risk",
    );
  });

  it("returns at-risk for active entity with open high risk (axis 2)", () => {
    expect(deriveRiskState({ status: "active" }, [{ severity: "high", status: "open" }])).toBe(
      "at-risk",
    );
  });

  it("returns on-track for active entity with open medium risk (axis 2 does not fire)", () => {
    expect(deriveRiskState({ status: "active" }, [{ severity: "medium", status: "open" }])).toBe(
      "on-track",
    );
  });

  it("returns on-track for active entity with open low risk (axis 2 does not fire)", () => {
    expect(deriveRiskState({ status: "active" }, [{ severity: "low", status: "open" }])).toBe(
      "on-track",
    );
  });

  it("ignores non-open risk entries for axis 2 evaluation", () => {
    // mitigated critical risk should NOT trigger at-risk via axis 2 — but axis 3
    // fires because the array has one entry which is not status=open... wait:
    // axis 3 checks length === 0. Length is 1, so axis 3 does not fire.
    // axis 2 checks r.status === "open" — mitigated is not open, so no axis 2.
    // result: on-track.
    expect(
      deriveRiskState({ status: "active" }, [{ severity: "critical", status: "mitigated" }]),
    ).toBe("on-track");
  });

  // Axis 3: zero recent exhaust (empty openRisks array signals dormant entity)
  it("returns at-risk for active entity with empty openRisks array (axis 3 — zero exhaust signal)", () => {
    expect(deriveRiskState({ status: "active" }, [])).toBe("at-risk");
  });

  // openRisks undefined → skip risk/exhaust axis entirely
  it("returns on-track for active entity when openRisks is undefined (status-only check)", () => {
    expect(deriveRiskState({ status: "active" })).toBe("on-track");
  });

  it("returns on-track for active entity with non-triggering risks and no openRisks=undefined", () => {
    expect(deriveRiskState({ status: "active" }, undefined)).toBe("on-track");
  });

  // Non-stalled, non-active statuses
  it("returns on-track for closed-won entity (axis 1 only fires on stalled)", () => {
    expect(deriveRiskState({ status: "closed-won" })).toBe("on-track");
  });

  it("returns on-track for archived entity with no risks", () => {
    expect(deriveRiskState({ status: "archived" }, [{ severity: "low", status: "open" }])).toBe(
      "on-track",
    );
  });
});

// ── sourceChannelToApp map ───────────────────────────────────────────────────

describe("sourceChannelToApp", () => {
  it("maps all 6 source channels to the expected vendor apps", () => {
    expect(sourceChannelToApp.email).toBe("gmail");
    expect(sourceChannelToApp.chat).toBe("slack");
    expect(sourceChannelToApp.tracker).toBe("linear");
    expect(sourceChannelToApp.crm).toBe("hubspot");
    expect(sourceChannelToApp.call).toBe("zoom");
    expect(sourceChannelToApp.doc).toBe("other");
  });

  it("covers every source enum value (no unmapped channel)", () => {
    const allSources = ["call", "chat", "email", "crm", "doc", "tracker"] as const;
    for (const src of allSources) {
      expect(sourceChannelToApp[src]).toBeDefined();
    }
  });

  it("produces valid sourceApp enum values for every mapping", () => {
    const validApps = new Set(["gmail", "slack", "linear", "hubspot", "zoom", "other"]);
    for (const app of Object.values(sourceChannelToApp)) {
      expect(validApps.has(app)).toBe(true);
    }
  });
});
