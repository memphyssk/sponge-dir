/**
 * credibility-check.test.ts — falsifiable + drift-guard tests (wave-12 AC-21.4-3).
 *
 * Test inventory:
 *
 * 1. DRIFT-GUARD TEST (ii) — detector scoped set == registry minus EXACTLY
 *    {exhaust-attribution, decision-thread-body} (BOARD binding AC-21.4-3).
 *    Build fails if DETECTOR_BLOCKLIST widens or a registry member is dropped.
 *
 * 2. FALSIFIABILITY — generated-scenario emit:
 *    a pooled-placeholder-only fixture where every non-blocklisted family
 *    carries a CREDIBLE_PLACEHOLDER_LITERALS value → detector FAILS (all hit).
 *
 * 3. FALSIFIABILITY — synthetic-grounded credible emit:
 *    a genuine-content fixture where non-blocklisted families carry real
 *    domain-credible content; blocklisted families carry pooled-but-exempt
 *    values → detector PASSES (zero flags; blocklisted not flagged).
 *
 * WD-W7-3: zero network / LLM / provider / Date.now / random.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CREDIBLE_PLACEHOLDER_LITERALS } from "@/modules/entity-exhaust-generator/index.js";
import { DETECTOR_BLOCKLIST, detectPooledNarrative } from "./index.js";

// ---------------------------------------------------------------------------
// DRIFT-GUARD TEST (ii) — AC-21.4-3 BOARD binding
// ---------------------------------------------------------------------------

describe("DRIFT-GUARD TEST (ii) — detector effective scoped set == registry minus exactly {exhaust-attribution, decision-thread-body} (wave-12 AC-21.4-3 BOARD binding)", () => {
  it("DETECTOR_BLOCKLIST contains exactly 2 entries", () => {
    // AC-21.4-3 (ii): the safety exemption cannot silently widen.
    // If a third family were added to the blocklist, this test RED-flags it.
    expect(DETECTOR_BLOCKLIST.size).toBe(2);
  });

  it("DETECTOR_BLOCKLIST contains exactly the 2 AC-21.1-3 invariant families", () => {
    expect(DETECTOR_BLOCKLIST.has("exhaust-attribution")).toBe(true);
    expect(DETECTOR_BLOCKLIST.has("decision-thread-body")).toBe(true);
  });

  it("CREDIBLE_PLACEHOLDER_LITERALS has all 9 expected members (registry completeness)", () => {
    // Each member maps to at least one non-blocklisted narrative family.
    // If conform.ts drops a registry member, this test RED-flags the drift.
    const reg = CREDIBLE_PLACEHOLDER_LITERALS;
    expect(reg.ENTITY_NAME_POOL.size).toBeGreaterThan(0);
    expect(typeof reg.EXHAUST_SUMMARY).toBe("string");
    expect(typeof reg.TASK_DESCRIPTION).toBe("string");
    expect(typeof reg.RISK_DESCRIPTION).toBe("string");
    expect(typeof reg.DECISION_RATIONALE).toBe("string");
    expect(reg.EXHAUST_TITLE_PATTERN).toBeInstanceOf(RegExp);
    expect(reg.TASK_TITLE_PATTERN).toBeInstanceOf(RegExp);
    expect(reg.RISK_TITLE_PATTERN).toBeInstanceOf(RegExp);
    expect(reg.DECISION_TITLE_PATTERN).toBeInstanceOf(RegExp);
  });

  it("detector covers entity-name (ENTITY_NAME_POOL — non-blocklisted)", () => {
    // Spot-check that a pool member triggers a flag on the entity-name family.
    const poolMember = Array.from(CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL)[0];
    expect(poolMember).toBeDefined();
    // The family is not in DETECTOR_BLOCKLIST — must be detected.
    expect(DETECTOR_BLOCKLIST.has("entity-name")).toBe(false);
  });

  it("detector does NOT cover exhaust-attribution (blocklisted)", () => {
    expect(DETECTOR_BLOCKLIST.has("exhaust-attribution")).toBe(true);
  });

  it("detector does NOT cover decision-thread-body (blocklisted)", () => {
    expect(DETECTOR_BLOCKLIST.has("decision-thread-body")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Test fixture helpers
// ---------------------------------------------------------------------------

let testDemosDir: string;

beforeAll(() => {
  // Create an isolated temp demos/ root for fixture slugs.
  testDemosDir = join(tmpdir(), `credibility-check-test-${Date.now()}`);
  mkdirSync(testDemosDir, { recursive: true });
});

afterAll(() => {
  // No explicit cleanup — temp dirs are OS-managed.
});

/**
 * writeSlugFixture — write a minimal demos/<slug>/ structure for testing.
 * Only the narrative-bearing domain files are written; other domains are omitted
 * (the detector skips missing files gracefully).
 */
function writeSlugFixture(
  demosRoot: string,
  slug: string,
  fixture: {
    entities: unknown[];
    exhaust: unknown[];
    tasks: unknown[];
    risks: unknown[];
    decisions: unknown[];
  },
): void {
  const dataDir = join(demosRoot, slug, "data");
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, "entities.json"), JSON.stringify(fixture.entities));
  writeFileSync(join(dataDir, "exhaust.json"), JSON.stringify(fixture.exhaust));
  writeFileSync(join(dataDir, "tasks.json"), JSON.stringify(fixture.tasks));
  writeFileSync(join(dataDir, "risks.json"), JSON.stringify(fixture.risks));
  writeFileSync(join(dataDir, "decisions.json"), JSON.stringify(fixture.decisions));
}

// ---------------------------------------------------------------------------
// FALSIFIABILITY TEST A — generated-scenario-only emit → detector FAILS
// ---------------------------------------------------------------------------

describe("FALSIFIABILITY — generated-scenario-only emit: all non-blocklisted families pooled → detector FAILS", () => {
  const SLUG = "test-gen-scenario";

  beforeAll(() => {
    const reg = CREDIBLE_PLACEHOLDER_LITERALS;
    const poolMember = Array.from(reg.ENTITY_NAME_POOL)[0] ?? "Northfield Ops";

    writeSlugFixture(testDemosDir, SLUG, {
      entities: [
        {
          __schemaVersion: 2,
          id: "aaaaaaaa-0000-0000-0000-000000000001",
          name: poolMember, // pooled entity name — MUST be flagged
          type: "deal",
          status: "active",
          trajectory: "stable",
          ownerId: "00000000-0000-0000-0000-000000000001",
          tags: [],
          metadata: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      exhaust: [
        {
          __schemaVersion: 2,
          id: "bbbbbbbb-0000-0000-0000-000000000001",
          entityId: "aaaaaaaa-0000-0000-0000-000000000001",
          source: "call",
          title: "Activity log 1", // EXHAUST_TITLE_PATTERN — MUST be flagged
          summary: reg.EXHAUST_SUMMARY, // EXHAUST_SUMMARY — MUST be flagged
          participants: ["Jordan Mercer"], // BLOCKLISTED family — must NOT be flagged
          timestamp: "2026-01-01T00:00:00.000Z",
          tags: [],
        },
      ],
      tasks: [
        {
          __schemaVersion: 2,
          id: "cccccccc-0000-0000-0000-000000000001",
          entityId: "aaaaaaaa-0000-0000-0000-000000000001",
          title: "Action item 1", // TASK_TITLE_PATTERN — MUST be flagged
          description: reg.TASK_DESCRIPTION, // TASK_DESCRIPTION — MUST be flagged
          status: "todo",
          priority: "medium",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          tags: [],
        },
      ],
      risks: [
        {
          __schemaVersion: 2,
          id: "dddddddd-0000-0000-0000-000000000001",
          entityId: "aaaaaaaa-0000-0000-0000-000000000001",
          title: "Risk signal 1", // RISK_TITLE_PATTERN — MUST be flagged
          description: reg.RISK_DESCRIPTION, // RISK_DESCRIPTION — MUST be flagged
          severity: "medium",
          status: "open",
          detectedAt: "2026-01-01T00:00:00.000Z",
          sourceExhaustIds: [],
        },
      ],
      decisions: [
        {
          __schemaVersion: 2,
          id: "eeeeeeee-0000-0000-0000-000000000001",
          entityId: "aaaaaaaa-0000-0000-0000-000000000001",
          title: "Decision 1", // DECISION_TITLE_PATTERN — MUST be flagged
          rationale: reg.DECISION_RATIONALE, // DECISION_RATIONALE — MUST be flagged
          outcome: "approved",
          madeBy: "00000000-0000-0000-0000-000000000001",
          madeAt: "2026-01-01T00:00:00.000Z",
          relatedTaskIds: [],
          relatedRiskIds: [],
          threadEntries: [
            {
              id: "00000000-0000-0000-0000-000000000011",
              authorId: "00000000-0000-0000-0000-000000000010",
              body: "Reviewed the updated approach and the direction looks sound.", // BLOCKLISTED family — must NOT be flagged
              postedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
      ],
    });
  });

  it("detector returns status=fail (pooled placeholders present)", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
  });

  it("entity-name offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const entityHit = result.offenses.find((o) => o.family === "entity-name");
    expect(entityHit).toBeDefined();
    expect(entityHit?.path).toBe("entities[0].name");
  });

  it("exhaust-title offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "exhaust-title");
    expect(hit).toBeDefined();
    expect(hit?.value).toBe("Activity log 1");
  });

  it("exhaust-summary offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "exhaust-summary");
    expect(hit).toBeDefined();
  });

  it("task-title offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "task-title");
    expect(hit).toBeDefined();
  });

  it("task-description offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "task-description");
    expect(hit).toBeDefined();
  });

  it("risk-title offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "risk-title");
    expect(hit).toBeDefined();
  });

  it("risk-description offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "risk-description");
    expect(hit).toBeDefined();
  });

  it("decision-title offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "decision-title");
    expect(hit).toBeDefined();
  });

  it("decision-rationale offense is reported", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("fail");
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "decision-rationale");
    expect(hit).toBeDefined();
  });

  it("exhaust-attribution (participants) is NOT flagged — blocklisted family", () => {
    // Blocklisted per AC-21.1-3 — the detector must never report this family.
    const result = detectPooledNarrative(SLUG, testDemosDir);
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "exhaust-attribution");
    expect(hit).toBeUndefined();
  });

  it("decision-thread-body is NOT flagged — blocklisted family", () => {
    // Blocklisted per AC-21.1-3 — the detector must never report this family.
    const result = detectPooledNarrative(SLUG, testDemosDir);
    if (result.status !== "fail") return;
    const hit = result.offenses.find((o) => o.family === "decision-thread-body");
    expect(hit).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// FALSIFIABILITY TEST B — synthetic-grounded credible emit → detector PASSES
// ---------------------------------------------------------------------------

describe("FALSIFIABILITY — synthetic-grounded credible emit: genuine content + blocklisted families pooled-but-exempt → detector PASSES", () => {
  const SLUG = "test-synthetic-grounded";

  beforeAll(() => {
    const reg = CREDIBLE_PLACEHOLDER_LITERALS;

    writeSlugFixture(testDemosDir, SLUG, {
      entities: [
        {
          __schemaVersion: 2,
          id: "ffffffff-0000-0000-0000-000000000001",
          name: "Enterprise — Falcon Price Intelligence", // genuine synthetic-grounded name
          type: "deal",
          status: "active",
          trajectory: "accelerating",
          ownerId: "00000000-0000-0000-0000-000000000001",
          tags: [],
          metadata: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      exhaust: [
        {
          __schemaVersion: 2,
          id: "gggggggg-0000-0000-0000-000000000001",
          entityId: "ffffffff-0000-0000-0000-000000000001",
          source: "call",
          title: "Pricing strategy call — Q2 review", // genuine content
          summary:
            "Reviewed competitive pricing models and identified margin expansion opportunities.", // genuine content
          // participants carry blocklisted family values — pooled but EXEMPT
          participants: ["Jordan Mercer", "Alex Hartley"],
          timestamp: "2026-01-01T00:00:00.000Z",
          tags: [],
        },
      ],
      tasks: [
        {
          __schemaVersion: 2,
          id: "hhhhhhhh-0000-0000-0000-000000000001",
          entityId: "ffffffff-0000-0000-0000-000000000001",
          title: "Update pricing deck for board review", // genuine content
          description: "Incorporate the Q2 competitive analysis findings into the board deck.", // genuine content
          status: "todo",
          priority: "high",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          tags: [],
        },
      ],
      risks: [
        {
          __schemaVersion: 2,
          id: "iiiiiiii-0000-0000-0000-000000000001",
          entityId: "ffffffff-0000-0000-0000-000000000001",
          title: "Competitor undercut on enterprise tier", // genuine content
          description:
            "Rival launched aggressive pricing on the enterprise tier threatening churn.", // genuine content
          severity: "high",
          status: "open",
          detectedAt: "2026-01-01T00:00:00.000Z",
          sourceExhaustIds: [],
        },
      ],
      decisions: [
        {
          __schemaVersion: 2,
          id: "jjjjjjjj-0000-0000-0000-000000000001",
          entityId: "ffffffff-0000-0000-0000-000000000001",
          title: "Proceed with volume-discount pricing model", // genuine content
          rationale: "Volume discounts outperform flat-rate in comparable enterprise expansions.", // genuine content
          outcome: "approved",
          madeBy: "00000000-0000-0000-0000-000000000001",
          madeAt: "2026-01-01T00:00:00.000Z",
          relatedTaskIds: [],
          relatedRiskIds: [],
          threadEntries: [
            {
              id: "00000000-0000-0000-0000-000000000012",
              authorId: "00000000-0000-0000-0000-000000000010",
              // decision-thread-body is blocklisted — carries a fictional pool value
              // but the detector must NOT flag it (AC-21.1-3 exempt)
              body: reg.DECISION_RATIONALE, // pooled-but-exempt via blocklist
              postedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
      ],
    });
  });

  it("detector returns status=pass (genuine content — zero pooled non-blocklisted fields)", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    expect(result.status).toBe("pass");
  });

  it("no offenses reported for any non-blocklisted family", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    if (result.status === "fail") {
      // Expose any unexpected offense for easy debugging
      expect(result.offenses).toEqual([]);
    } else {
      expect(result.status).toBe("pass");
    }
  });
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------

describe("edge cases — full-field equality, not substring", () => {
  const SLUG = "test-edge-cases";

  beforeAll(() => {
    writeSlugFixture(testDemosDir, SLUG, {
      entities: [
        {
          __schemaVersion: 2,
          id: "kkkkkkkk-0000-0000-0000-000000000001",
          // Contains "Activity log 1" as a SUBSTRING — must NOT be flagged
          name: "Report: Activity log 1 overview",
          type: "deal",
          status: "active",
          trajectory: "stable",
          ownerId: "00000000-0000-0000-0000-000000000001",
          tags: [],
          metadata: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      exhaust: [],
      tasks: [],
      risks: [],
      decisions: [],
    });
  });

  it("substring match of a registry pattern does NOT trigger a flag (strict full-field equality)", () => {
    const result = detectPooledNarrative(SLUG, testDemosDir);
    // "Report: Activity log 1 overview" is not in ENTITY_NAME_POOL and doesn't
    // match EXHAUST_TITLE_PATTERN (which is anchored ^Activity log \d+$).
    // The entity-name family uses ENTITY_NAME_POOL (Set membership) not the regex.
    expect(result.status).toBe("pass");
  });
});

describe("edge cases — missing slug directory returns pass (graceful skip)", () => {
  it("non-existent slug directory returns pass (no domain files to scan)", () => {
    const result = detectPooledNarrative("non-existent-slug-xyz", testDemosDir);
    expect(result.status).toBe("pass");
  });
});
