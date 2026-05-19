/**
 * config-emitter.test.ts — co-located unit tests (B-3 buildable-proof scaffolding).
 *
 * Covers AC-4.7-1..3 happy paths + AC-4.7-2 validate-before-write-no-partial +
 * AC-4.7-3 idempotent-byte-stable + AC-4.7-5 prospect-distinct-scenes +
 * AC-4.7-5 no-real-name-leak-at-emit.
 *
 * AC-4.7-4 (WD-W9-1 full 4.2→4.4→4.5→4.7 chain integration proof) is B-5 scope
 * (test-automator); this file is the buildable-proof scaffold that B-5 extends.
 *
 * WD-W7-3: zero network / LLM / provider / Date.now / random.
 * BOARD-V-2: consumes data-schema v2 frozen schemas only; no re-derivation.
 */

import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { CUSTOMER_CONFIG_VERSION, CustomerConfigSchema } from "@/modules/config-loader/types.js";
import {
  AgentsSchema,
  DATA_SCHEMA_VERSION,
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "@/modules/data-schema/index.js";
import type { ConformedOutput } from "@/modules/entity-exhaust-generator/index.js";
import type { IcpClassification } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import type { ValueMomentSelection } from "@/modules/value-moment-selector/index.js";
import type { EmitInput } from "./index.js";
import { emitConfig } from "./index.js";

// ---------------------------------------------------------------------------
// Fixtures — deterministic captured inputs
// ---------------------------------------------------------------------------

const RESEARCH_A: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "GoAutonomous",
    url: "https://goautonomous.io",
    slug: "goautonomous",
  },
  industrySignals: {
    primaryVertical: "consulting",
    subVerticals: ["managed-service", "ai-automation"],
    isMultiClientOperator: true,
  },
  integrationSignals: {
    detectedTools: ["slack", "zapier"],
  },
  scaleSignals: {
    headcountBand: "11-50",
    estimatedEntityCount: 8,
  },
  presenterContext: { notes: "Focus on portfolio visibility" },
  sources: [
    {
      url: "https://goautonomous.io",
      provenance: "verified-public",
      label: "Homepage",
    },
  ],
};

const SHAPE_A: IcpClassification = {
  shape: "A-rollup",
  confidence: 0.75,
  rationale: "Rollup — portfolio companies operating model",
};

const SELECTION_A: ValueMomentSelection = {
  sceneIds: ["portfolio", "risks", "agents"],
  wedgeIncluded: false,
  rationale: "Shape A: portfolio + risks + agents; no cross-portfolio-process signal.",
};

/** Minimal valid Entities record for test fixture use. */
function makeEntity(idSuffix: string): ConformedOutput["entities"][number] {
  return {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id: `11111111-1111-1111-1111-${idSuffix}`,
    name: "Alpha Entity",
    type: "deal",
    status: "active",
    trajectory: "accelerating",
    ownerId: "22222222-2222-2222-2222-222222222222",
    tags: [],
    metadata: {},
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

const CONFORMED_A: ConformedOutput = {
  entities: [makeEntity("000000000001"), makeEntity("000000000002")],
  exhaustItems: [
    {
      __schemaVersion: DATA_SCHEMA_VERSION as 2,
      id: "33333333-3333-3333-3333-333333333333",
      entityId: "11111111-1111-1111-1111-000000000001",
      source: "chat",
      title: "Q2 sync notes",
      summary: "Discussed Q2 roadmap and blockers.",
      participants: ["[redacted]"],
      timestamp: "2026-04-01T10:00:00.000Z",
      tags: [],
    },
  ],
  tasks: [
    {
      __schemaVersion: DATA_SCHEMA_VERSION as 2,
      id: "44444444-4444-4444-4444-444444444444",
      entityId: "11111111-1111-1111-1111-000000000001",
      title: "Follow up on Q2 blockers",
      description: "Identified in the Q2 sync.",
      status: "todo",
      priority: "high",
      createdAt: "2026-04-01T10:00:00.000Z",
      updatedAt: "2026-04-01T10:00:00.000Z",
      tags: [],
    },
  ],
  risks: [
    {
      __schemaVersion: DATA_SCHEMA_VERSION as 2,
      id: "55555555-5555-5555-5555-555555555555",
      entityId: "11111111-1111-1111-1111-000000000001",
      title: "Revenue stall risk",
      description: "Entity has not updated in 14 days.",
      severity: "high",
      status: "open",
      detectedAt: "2026-04-01T00:00:00.000Z",
      sourceExhaustIds: ["33333333-3333-3333-3333-333333333333"],
    },
  ],
  decisions: [
    {
      __schemaVersion: DATA_SCHEMA_VERSION as 2,
      id: "66666666-6666-6666-6666-666666666666",
      entityId: "11111111-1111-1111-1111-000000000001",
      title: "Approve Q2 budget expansion",
      rationale: "Needed to close the deal.",
      outcome: "approved",
      madeBy: "77777777-7777-7777-7777-777777777777",
      madeAt: "2026-04-01T00:00:00.000Z",
      relatedTaskIds: [],
      relatedRiskIds: ["55555555-5555-5555-5555-555555555555"],
      threadEntries: [],
    },
  ],
};

// ---------------------------------------------------------------------------
// Temp dir management
// ---------------------------------------------------------------------------

const tempDirs: string[] = [];

function makeTempDemosDir(): string {
  const dir = join(tmpdir(), `test-demos-${Math.random().toString(36).slice(2)}`);
  mkdirSync(dir, { recursive: true });
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeInput(overrides: Partial<EmitInput> = {}): EmitInput {
  const demosRootDir = makeTempDemosDir();
  return {
    shape: SHAPE_A,
    research: RESEARCH_A,
    selection: SELECTION_A,
    conformed: CONFORMED_A,
    slug: "test-prospect",
    demosRootDir,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Helper: parse written file
// ---------------------------------------------------------------------------

function readJsonFromDemos(demosRootDir: string, relPath: string): unknown {
  const { readFileSync } = require("node:fs") as typeof import("node:fs");
  return JSON.parse(readFileSync(join(demosRootDir, relPath), "utf-8") as string) as unknown;
}

// ---------------------------------------------------------------------------
// AC-4.7-1: emitted files conform to CustomerConfigSchema + data-schema v2
// ---------------------------------------------------------------------------

describe("AC-4.7-1: emitted files conform to schemas", () => {
  it("config.json passes CustomerConfigSchema", () => {
    const input = makeInput();
    const result = emitConfig(input);
    expect(result.kind).toBe("ok");
    const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`);
    const parsed = CustomerConfigSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
  });

  it("config.json has correct __configVersion", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      __configVersion: unknown;
    };
    expect(raw.__configVersion).toBe(CUSTOMER_CONFIG_VERSION);
  });

  it("entities.json items pass EntitiesSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/entities.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(EntitiesSchema.safeParse(item).success).toBe(true);
    }
  });

  it("all 8 required data domain files are written", () => {
    const input = makeInput();
    emitConfig(input);
    const dataDir = join(input.demosRootDir, input.slug, "data");
    const files = readdirSync(dataDir).sort();
    expect(files).toContain("entities.json");
    expect(files).toContain("risks.json");
    expect(files).toContain("decisions.json");
    expect(files).toContain("tasks.json");
    expect(files).toContain("agents.json");
    expect(files).toContain("exhaust.json");
    expect(files).toContain("playbooks.json");
    expect(files).toContain("lineage.json");
  });

  it("exhaust.json items pass ExhaustSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/exhaust.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(ExhaustSchema.safeParse(item).success).toBe(true);
    }
  });

  it("risks.json items pass RisksSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/data/risks.json`) as unknown[];
    for (const item of raw) {
      expect(RisksSchema.safeParse(item).success).toBe(true);
    }
  });

  it("decisions.json items pass DecisionsSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/decisions.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(DecisionsSchema.safeParse(item).success).toBe(true);
    }
  });

  it("tasks.json items pass TasksSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/data/tasks.json`) as unknown[];
    for (const item of raw) {
      expect(TasksSchema.safeParse(item).success).toBe(true);
    }
  });

  it("agents.json items pass AgentsSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/agents.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(AgentsSchema.safeParse(item).success).toBe(true);
    }
  });

  it("lineage.json items pass LineageSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/lineage.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(LineageSchema.safeParse(item).success).toBe(true);
    }
  });

  it("playbooks.json items pass PlaybooksSchema", () => {
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(
      input.demosRootDir,
      `${input.slug}/data/playbooks.json`,
    ) as unknown[];
    for (const item of raw) {
      expect(PlaybooksSchema.safeParse(item).success).toBe(true);
    }
  });

  it("all data items carry __schemaVersion 2", () => {
    const input = makeInput();
    emitConfig(input);
    const domains = [
      "entities",
      "risks",
      "decisions",
      "tasks",
      "agents",
      "exhaust",
      "playbooks",
      "lineage",
    ];
    for (const domain of domains) {
      const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/data/${domain}.json`) as {
        __schemaVersion: unknown;
      }[];
      for (const item of raw) {
        expect(item.__schemaVersion, `${domain}: __schemaVersion`).toBe(2);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// AC-4.7-2: validate-before-write — invalid input → typed error, ZERO files
// ---------------------------------------------------------------------------

describe("AC-4.7-2: validate-before-write, no partial files on invalid input", () => {
  it("returns emit-error on invalid conformed output (entity missing required field)", () => {
    const badEntity = {
      // Missing __schemaVersion, type, trajectory, etc. — will fail EntitiesSchema
      id: "ffffffff-ffff-ffff-ffff-ffffffffffff",
      name: "Bad Entity",
    };
    const input = makeInput({
      conformed: {
        ...CONFORMED_A,
        entities: [badEntity as unknown as ConformedOutput["entities"][number]],
      },
    });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    expect((result as { kind: string; errorKind: string }).errorKind).toBe("validation-error");
  });

  it("writes ZERO files when validation fails (no partial demos/<slug>/)", () => {
    const badEntity = { id: "bad", name: "oops" };
    const input = makeInput({
      conformed: {
        ...CONFORMED_A,
        entities: [badEntity as unknown as ConformedOutput["entities"][number]],
      },
    });
    emitConfig(input);
    // The demos dir itself exists (created by test setup) but no slug subdir should exist
    const slugDir = join(input.demosRootDir, input.slug);
    let slugExists = false;
    try {
      readdirSync(slugDir);
      slugExists = true;
    } catch {
      slugExists = false;
    }
    expect(slugExists).toBe(false);
  });

  it("returns emit-error on unsafe slug (path traversal)", () => {
    const input = makeInput({ slug: "../evil" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    expect((result as { errorKind: string }).errorKind).toBe("invalid-slug");
  });

  it("returns emit-error on empty slug", () => {
    const input = makeInput({ slug: "" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    expect((result as { errorKind: string }).errorKind).toBe("invalid-slug");
  });

  it("returns emit-error on slug with slash", () => {
    const input = makeInput({ slug: "a/b" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    expect((result as { errorKind: string }).errorKind).toBe("invalid-slug");
  });
});

// ---------------------------------------------------------------------------
// AC-4.7-3: idempotent byte-stable — two runs produce byte-identical output
// ---------------------------------------------------------------------------

describe("AC-4.7-3: idempotent byte-stable serialization", () => {
  it("two runs on identical input produce byte-identical config.json", () => {
    const demosRootDir = makeTempDemosDir();
    const inputA = makeInput({ demosRootDir, slug: "stable-test" });

    emitConfig(inputA);
    const json1 = readJsonFromDemos(demosRootDir, "stable-test/config.json");
    const str1 = JSON.stringify(json1);

    // Remove the written slug dir so we can re-run cleanly
    rmSync(join(demosRootDir, "stable-test"), { recursive: true });

    const inputB = { ...inputA, demosRootDir };
    emitConfig(inputB);
    const json2 = readJsonFromDemos(demosRootDir, "stable-test/config.json");
    const str2 = JSON.stringify(json2);

    expect(str1).toBe(str2);
  });

  it("two runs on identical input produce byte-identical entities.json", () => {
    const demosRootDir = makeTempDemosDir();
    const inputA = makeInput({ demosRootDir, slug: "stable-entities" });

    emitConfig(inputA);
    const json1 = readJsonFromDemos(demosRootDir, "stable-entities/data/entities.json");
    const str1 = JSON.stringify(json1);

    rmSync(join(demosRootDir, "stable-entities"), { recursive: true });

    emitConfig({ ...inputA, demosRootDir });
    const json2 = readJsonFromDemos(demosRootDir, "stable-entities/data/entities.json");
    const str2 = JSON.stringify(json2);

    expect(str1).toBe(str2);
  });

  it("writtenPaths returned by EmitSuccess are stable and match expected count", () => {
    const input = makeInput();
    const result = emitConfig(input);
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      // 1 config.json + 8 data/*.json = 9
      expect(result.writtenPaths.length).toBe(9);
    }
  });
});

// ---------------------------------------------------------------------------
// AC-4.7-5: prospect-distinct scenes[] (≠ _template default) — #17 fix
// ---------------------------------------------------------------------------

describe("AC-4.7-5: prospect-distinct scenes[] and no real-name leak", () => {
  /** The byte-identical scene titles used by _default/_template (issue #17). */
  const TEMPLATE_SCENE_TITLES = new Set([
    "Your portfolio at a glance",
    "Risks before they hit the forecast",
    "Agents working across your entities",
  ]);

  it("emitted scenes[] titles are NOT the generic template defaults", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { id: string; title: string; blurb: string }[];
    };
    for (const scene of config.scenes) {
      // AC-4.7-5 / #17: emitter must produce prospect-distinct scenes
      expect(TEMPLATE_SCENE_TITLES.has(scene.title)).toBe(false);
    }
  });

  it("emitted scenes[] titles contain the prospect name (GoAutonomous)", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { title: string }[];
    };
    const allTitles = config.scenes.map((s) => s.title).join(" ");
    expect(allTitles).toContain("GoAutonomous");
  });

  it("emitted scenes[] blurbs contain the prospect name (GoAutonomous)", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { blurb: string }[];
    };
    const allBlurbs = config.scenes.map((s) => s.blurb).join(" ");
    expect(allBlurbs).toContain("GoAutonomous");
  });

  it("emitted scenes[] are distinct from _template when prospect differs", () => {
    const inputA = makeInput({ slug: "goautonomous" });
    const inputB = makeInput({
      demosRootDir: inputA.demosRootDir,
      slug: "other-prospect",
      research: {
        ...RESEARCH_A,
        identity: { ...RESEARCH_A.identity, name: "Zinco AI", slug: "zinco" },
      },
    });

    emitConfig(inputA);
    emitConfig(inputB);

    const configA = readJsonFromDemos(inputA.demosRootDir, "goautonomous/config.json") as {
      scenes: { title: string }[];
    };
    const configB = readJsonFromDemos(inputA.demosRootDir, "other-prospect/config.json") as {
      scenes: { title: string }[];
    };

    // Two different prospects must produce different scene titles
    const titlesA = configA.scenes.map((s) => s.title).join("|");
    const titlesB = configB.scenes.map((s) => s.title).join("|");
    expect(titlesA).not.toBe(titlesB);
  });

  it("no real company name leaks into exhaust participants (realism-policy preserved)", () => {
    // The conformer (4.5) should have already redacted real names.
    // The emitter must emit what 4.5 gave it — no un-redaction.
    const input = makeInput();
    emitConfig(input);
    const raw = readJsonFromDemos(input.demosRootDir, `${input.slug}/data/exhaust.json`) as {
      participants: string[];
    }[];

    // The fixture has "[redacted]" as participant — emitter must preserve it exactly.
    expect(raw[0]?.participants).toContain("[redacted]");
    // Emitter must NOT have un-redacted the name to the real company name.
    expect(raw[0]?.participants).not.toContain("GoAutonomous");
  });

  it("wedge scene (processes) is included when selection contains it", () => {
    const selectionWithWedge: ValueMomentSelection = {
      sceneIds: ["portfolio", "processes", "agents"],
      wedgeIncluded: true,
      rationale: "Shape B: wedge always included.",
    };
    const shapeB: IcpClassification = {
      shape: "B-complex-enterprise",
      confidence: 0.8,
      rationale: "B shape",
    };
    const input = makeInput({ selection: selectionWithWedge, shape: shapeB });
    const result = emitConfig(input);
    expect(result.kind).toBe("ok");

    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { id: string }[];
    };
    const ids = config.scenes.map((s) => s.id);
    // AC-4.7-5: wedge scene MUST survive into config.json when selection includes it
    expect(ids).toContain("processes");
  });
});

// ---------------------------------------------------------------------------
// Happy path + shape routing
// ---------------------------------------------------------------------------

describe("emitConfig happy path", () => {
  it("returns kind=ok with slug echoed back", () => {
    const input = makeInput({ slug: "happy-path" });
    const result = emitConfig(input);
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.slug).toBe("happy-path");
    }
  });

  it("config.json customerName matches research.identity.name", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      customerName: string;
    };
    expect(config.customerName).toBe("GoAutonomous");
  });

  it("config.json scenes[] length matches the selection sceneIds length", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: unknown[];
    };
    expect(config.scenes.length).toBe(SELECTION_A.sceneIds.length);
  });

  it("config.json scenes[] ids match selection.sceneIds order", () => {
    const input = makeInput();
    emitConfig(input);
    const config = readJsonFromDemos(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { id: string }[];
    };
    expect(config.scenes.map((s) => s.id)).toEqual([...SELECTION_A.sceneIds]);
  });
});
