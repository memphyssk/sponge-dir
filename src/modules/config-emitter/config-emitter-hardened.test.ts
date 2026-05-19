/**
 * config-emitter-hardened.test.ts — B-5 hardened comprehensive falsifiable suite.
 *
 * Extends the B-3 scaffold (config-emitter.test.ts — do NOT delete passing coverage).
 * Adds targeted falsifiable goldens for the Bet-2-critical surface per WD-W9-5:
 *
 *   1. Atomic validate-before-write: more invalid-input shapes → 0 files
 *   2. Idempotent byte-stable (all 8 data domains + deterministic agent/lineage UUIDs)
 *   3. #17 prospect-distinct golden (two distinct prospects → distinct scenes[],
 *      both ≠ _template byte-identical default — falsifiable, RED if emitter
 *      regresses to template default)
 *   4. No-real-name-leak-at-emit golden: ConformedOutput carrying [redacted]/fictional
 *      values stays redacted in every emitted data file (security golden)
 *   5. Cross-entity-process "processes" wedge survives into emitted config.json
 *      when the selection includes it (RED if dropped/flattened)
 *   6. Two distinct prospects → truly distinct emitted scenes[] (≠ each other)
 *   7. icpShape carried through to config.json when shape is non-"neither"
 *   8. "neither" shape → icpShape absent from config.json (no invalid literal emitted)
 *   9. Slug overwrite: re-emitting to same slug+dir overwrites existing files
 *  10. All config.json fields are present (customerName, framingLine, scenes, slug)
 *
 * FALSIFIABILITY per golden:
 *   #17 golden: RED if emitter falls back to template default scene titles
 *     ("Your portfolio at a glance") for any non-trivial prospect.
 *   security golden: RED if any [redacted] participant or fictional name gets
 *     replaced with the real prospect company name in emitted exhaust.
 *   wedge golden: RED if emitted scenes[] excludes "processes" when selection
 *     explicitly included it.
 *
 * WD-W7-3: zero network / LLM / provider / Date.now / random.
 * BOARD-V-2: consumes data-schema v2 frozen schemas only.
 */

import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { CUSTOMER_CONFIG_VERSION } from "@/modules/config-loader/types.js";
import { DATA_SCHEMA_VERSION } from "@/modules/data-schema/index.js";
import type { ConformedOutput } from "@/modules/entity-exhaust-generator/index.js";
import type { IcpClassification } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import type { ValueMomentSelection } from "@/modules/value-moment-selector/index.js";
import type { EmitInput } from "./index.js";
import { emitConfig } from "./index.js";

// ---------------------------------------------------------------------------
// The byte-identical _template default scene titles (issue #17 regression anchor)
// ---------------------------------------------------------------------------

/** Exact scene titles from demos/_template/config.json (byte-identical defaults). */
const TEMPLATE_DEFAULT_SCENE_TITLES = [
  "Your portfolio at a glance",
  "Risks before they hit the forecast",
  "Agents working across your entities",
] as const;

const TEMPLATE_DEFAULT_TITLE_SET = new Set<string>(TEMPLATE_DEFAULT_SCENE_TITLES);

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const RESEARCH_GOAUTONOMOUS: ResearchInput = {
  __researchInputVersion: 2,
  identity: { name: "GoAutonomous", url: "https://goautonomous.io", slug: "goautonomous" },
  industrySignals: {
    primaryVertical: "consulting",
    subVerticals: ["managed-service", "ai-automation"],
    isMultiClientOperator: true,
  },
  integrationSignals: { detectedTools: ["slack", "zapier"] },
  scaleSignals: { headcountBand: "11-50", estimatedEntityCount: 8 },
  presenterContext: { notes: "Focus on portfolio visibility" },
  sources: [{ url: "https://goautonomous.io", provenance: "verified-public", label: "Homepage" }],
};

const RESEARCH_ZINCO: ResearchInput = {
  __researchInputVersion: 2,
  identity: { name: "Zinco AI", url: "https://zinco.ai", slug: "zinco" },
  industrySignals: {
    primaryVertical: "technology",
    subVerticals: ["b2b-saas"],
    isMultiClientOperator: false,
  },
  integrationSignals: { detectedTools: ["hubspot", "slack"] },
  scaleSignals: { headcountBand: "51-200", estimatedEntityCount: 35 },
  presenterContext: { notes: "Enterprise sales motion" },
  sources: [{ url: "https://zinco.ai", provenance: "verified-public", label: "Homepage" }],
};

const SHAPE_A: IcpClassification = {
  shape: "A-rollup",
  confidence: 0.75,
  rationale: "Rollup — portfolio companies operating model",
};

const SHAPE_B: IcpClassification = {
  shape: "B-complex-enterprise",
  confidence: 0.8,
  rationale: "Complex enterprise with multiple internal teams",
};

const SHAPE_C: IcpClassification = {
  shape: "C-multi-client-agency",
  confidence: 0.82,
  rationale: "Multi-client agency pattern",
};

const SHAPE_NEITHER: IcpClassification = {
  shape: "neither",
  confidence: 0.05,
  rationale: "No discriminating signals",
};

const SELECTION_NO_WEDGE: ValueMomentSelection = {
  sceneIds: ["portfolio", "risks", "agents"],
  wedgeIncluded: false,
  rationale: "Shape A: no cross-portfolio-process signal",
};

const SELECTION_WITH_WEDGE: ValueMomentSelection = {
  sceneIds: ["processes", "decisions", "risks"],
  wedgeIncluded: true,
  rationale: "Shape B/C: wedge always included",
};

// Minimal valid entity record
function makeEntity(id: string): ConformedOutput["entities"][number] {
  return {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id,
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

// Minimal valid exhaust record — with [redacted] participant (security golden)
function makeExhaustWithRedacted(
  id: string,
  entityId: string,
): ConformedOutput["exhaustItems"][number] {
  return {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id,
    entityId,
    source: "chat",
    title: "Q2 sync notes",
    summary: "Discussed Q2 roadmap and blockers.",
    participants: ["[redacted]"],
    timestamp: "2026-04-01T10:00:00.000Z",
    tags: [],
  };
}

// Minimal valid exhaust with fictional name (fictional participant from 4.5 conformer)
function makeExhaustWithFictional(
  id: string,
  entityId: string,
  participantName: string,
): ConformedOutput["exhaustItems"][number] {
  return {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id,
    entityId,
    source: "call",
    title: "Strategy call",
    summary: "Aligned on Q2 strategy.",
    participants: [participantName],
    timestamp: "2026-04-02T10:00:00.000Z",
    tags: [],
  };
}

const BASE_CONFORMED: ConformedOutput = {
  entities: [
    makeEntity("11111111-1111-1111-1111-000000000001"),
    makeEntity("11111111-1111-1111-1111-000000000002"),
  ],
  exhaustItems: [
    makeExhaustWithRedacted(
      "33333333-3333-3333-3333-333333333333",
      "11111111-1111-1111-1111-000000000001",
    ),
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
  const dir = join(tmpdir(), `test-hardened-${Math.random().toString(36).slice(2)}`);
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
    research: RESEARCH_GOAUTONOMOUS,
    selection: SELECTION_NO_WEDGE,
    conformed: BASE_CONFORMED,
    slug: "goautonomous",
    demosRootDir,
    ...overrides,
  };
}

function readJson(demosRootDir: string, relPath: string): unknown {
  return JSON.parse(readFileSync(join(demosRootDir, relPath), "utf-8")) as unknown;
}

// ---------------------------------------------------------------------------
// 1. Atomic validate-before-write — additional invalid-input shapes
// ---------------------------------------------------------------------------

describe("AC-4.7-2: atomic validate-before-write (hardened)", () => {
  it("invalid entity type enum → 0 files written", () => {
    const baseEntity = BASE_CONFORMED.entities[0];
    const badEntity = {
      ...baseEntity,
      type: "invalid-entity-type-XYZ", // not a valid enum value
    } as unknown as ConformedOutput["entities"][number];
    const input = makeInput({
      conformed: { ...BASE_CONFORMED, entities: [badEntity] },
    });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    // Slug dir must not exist
    let slugExists = false;
    try {
      readdirSync(join(input.demosRootDir, input.slug));
      slugExists = true;
    } catch {
      slugExists = false;
    }
    expect(slugExists).toBe(false);
  });

  it("invalid entity status enum → typed validation-error, 0 files", () => {
    const baseEntity = BASE_CONFORMED.entities[0];
    const badEntity = {
      ...baseEntity,
      status: "not-a-status",
    } as unknown as ConformedOutput["entities"][number];
    const input = makeInput({ conformed: { ...BASE_CONFORMED, entities: [badEntity] } });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    if (result.kind === "emit-error") {
      expect(result.errorKind).toBe("validation-error");
    }
    let slugExists = false;
    try {
      readdirSync(join(input.demosRootDir, input.slug));
      slugExists = true;
    } catch {
      slugExists = false;
    }
    expect(slugExists).toBe(false);
  });

  it("invalid risk severity enum → typed validation-error, 0 files", () => {
    const baseRisk = BASE_CONFORMED.risks[0];
    const badRisk = {
      ...baseRisk,
      severity: "extreme", // not a valid enum value
    } as unknown as ConformedOutput["risks"][number];
    const input = makeInput({ conformed: { ...BASE_CONFORMED, risks: [badRisk] } });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    if (result.kind === "emit-error") {
      expect(result.errorKind).toBe("validation-error");
    }
    let slugExists = false;
    try {
      readdirSync(join(input.demosRootDir, input.slug));
      slugExists = true;
    } catch {
      slugExists = false;
    }
    expect(slugExists).toBe(false);
  });

  it("slug with dot-dotdot traversal → invalid-slug error, 0 files", () => {
    const input = makeInput({ slug: "..evil" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    if (result.kind === "emit-error") {
      expect(result.errorKind).toBe("invalid-slug");
    }
  });

  it("slug with backslash → invalid-slug error", () => {
    const input = makeInput({ slug: "a\\b" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    if (result.kind === "emit-error") {
      expect(result.errorKind).toBe("invalid-slug");
    }
  });

  it("slug with special characters (!) → invalid-slug error", () => {
    const input = makeInput({ slug: "valid!slug" });
    const result = emitConfig(input);
    expect(result.kind).toBe("emit-error");
    if (result.kind === "emit-error") {
      expect(result.errorKind).toBe("invalid-slug");
    }
  });
});

// ---------------------------------------------------------------------------
// 2. Idempotent byte-stable — all 8 data domains
// ---------------------------------------------------------------------------

describe("AC-4.7-3: idempotent byte-stable (hardened — all 8 data domains)", () => {
  const DOMAIN_FILES = [
    "config.json",
    "data/entities.json",
    "data/risks.json",
    "data/decisions.json",
    "data/tasks.json",
    "data/agents.json",
    "data/exhaust.json",
    "data/playbooks.json",
    "data/lineage.json",
  ] as const;

  it("all 9 output files are byte-identical across two runs with identical input", () => {
    const demosRootDir = makeTempDemosDir();
    const slug = "idempotent-test";
    const input: EmitInput = { ...makeInput({ demosRootDir, slug }), demosRootDir, slug };

    // Run 1
    emitConfig(input);
    const run1 = DOMAIN_FILES.map((f) => readFileSync(join(demosRootDir, slug, f), "utf-8"));

    // Remove slug dir to simulate re-run
    rmSync(join(demosRootDir, slug), { recursive: true });

    // Run 2
    emitConfig({ ...input, demosRootDir });
    const run2 = DOMAIN_FILES.map((f) => readFileSync(join(demosRootDir, slug, f), "utf-8"));

    for (let i = 0; i < DOMAIN_FILES.length; i++) {
      expect(run1[i], `File ${DOMAIN_FILES[i]} differs between runs`).toBe(run2[i]);
    }
  });

  it("deterministic agent ID: same slug always produces same agent id in agents.json", () => {
    const demosRootDir1 = makeTempDemosDir();
    const demosRootDir2 = makeTempDemosDir();
    const slug = "agent-stable";

    emitConfig({ ...makeInput(), demosRootDir: demosRootDir1, slug });
    emitConfig({ ...makeInput(), demosRootDir: demosRootDir2, slug });

    const agents1 = readJson(demosRootDir1, `${slug}/data/agents.json`) as { id: string }[];
    const agents2 = readJson(demosRootDir2, `${slug}/data/agents.json`) as { id: string }[];

    expect(agents1[0]?.id).toBe(agents2[0]?.id);
  });

  it("deterministic lineage ID: same entity ids always produce same lineage id", () => {
    const demosRootDir1 = makeTempDemosDir();
    const demosRootDir2 = makeTempDemosDir();
    const slug = "lineage-stable";

    emitConfig({ ...makeInput(), demosRootDir: demosRootDir1, slug });
    emitConfig({ ...makeInput(), demosRootDir: demosRootDir2, slug });

    const lineage1 = readJson(demosRootDir1, `${slug}/data/lineage.json`) as { id: string }[];
    const lineage2 = readJson(demosRootDir2, `${slug}/data/lineage.json`) as { id: string }[];

    expect(lineage1[0]?.id).toBe(lineage2[0]?.id);
  });
});

// ---------------------------------------------------------------------------
// 3. #17 prospect-distinct golden — the key falsifiable requirement
//
// FALSIFIABILITY: This test is RED if the emitter regresses to the template
// default. It checks that (a) emitted titles ≠ the _template defaults AND
// (b) two distinct prospects produce distinct titles from each other.
// ---------------------------------------------------------------------------

describe("AC-4.7-5 #17: prospect-distinct scenes[] golden (falsifiable)", () => {
  it("GOLDEN: GoAutonomous scenes[] titles are NOT the byte-identical template defaults", () => {
    const input = makeInput({
      research: RESEARCH_GOAUTONOMOUS,
      shape: SHAPE_A,
      selection: SELECTION_NO_WEDGE,
    });
    emitConfig(input);
    const config = readJson(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { id: string; title: string; blurb: string }[];
    };
    // RED if emitter regresses to template default
    for (const scene of config.scenes) {
      expect(
        TEMPLATE_DEFAULT_TITLE_SET.has(scene.title),
        `Scene "${scene.id}" has template-default title "${scene.title}" — emitter regressed to template (#17)`,
      ).toBe(false);
    }
  });

  it("GOLDEN: Zinco scenes[] titles are NOT the byte-identical template defaults", () => {
    const demosRootDir = makeTempDemosDir();
    const input: EmitInput = {
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "zinco",
      demosRootDir,
    };
    emitConfig(input);
    const config = readJson(demosRootDir, "zinco/config.json") as {
      scenes: { id: string; title: string }[];
    };
    for (const scene of config.scenes) {
      expect(
        TEMPLATE_DEFAULT_TITLE_SET.has(scene.title),
        `Zinco scene "${scene.id}" has template-default title "${scene.title}" — emitter regressed (#17)`,
      ).toBe(false);
    }
  });

  it("GOLDEN: GoAutonomous and Zinco produce distinct emitted scenes[] (not each other's defaults)", () => {
    const demosRootDir = makeTempDemosDir();

    // GoAutonomous — Shape A
    emitConfig({
      shape: SHAPE_A,
      research: RESEARCH_GOAUTONOMOUS,
      selection: SELECTION_NO_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "goautonomous",
      demosRootDir,
    });
    // Zinco — Shape B
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "zinco",
      demosRootDir,
    });

    const configA = readJson(demosRootDir, "goautonomous/config.json") as {
      scenes: { title: string }[];
    };
    const configB = readJson(demosRootDir, "zinco/config.json") as { scenes: { title: string }[] };

    const titlesA = configA.scenes
      .map((s) => s.title)
      .sort()
      .join("|");
    const titlesB = configB.scenes
      .map((s) => s.title)
      .sort()
      .join("|");

    // Two different prospects → different scenes
    expect(titlesA).not.toBe(titlesB);
  });

  it("GOLDEN: GoAutonomous scenes[] titles contain 'GoAutonomous' (prospect-specific)", () => {
    const input = makeInput({ research: RESEARCH_GOAUTONOMOUS });
    emitConfig(input);
    const config = readJson(input.demosRootDir, `${input.slug}/config.json`) as {
      scenes: { title: string; blurb: string }[];
    };
    const allText = config.scenes.flatMap((s) => [s.title, s.blurb]).join(" ");
    expect(allText).toContain("GoAutonomous");
  });

  it("GOLDEN: Zinco scenes[] titles contain 'Zinco' (prospect-specific)", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "zinco",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "zinco/config.json") as {
      scenes: { title: string; blurb: string }[];
    };
    const allText = config.scenes.flatMap((s) => [s.title, s.blurb]).join(" ");
    expect(allText).toContain("Zinco");
  });

  it("GOLDEN: Shape C (multi-client-agency) scenes contain agency-specific language", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_C,
      research: RESEARCH_GOAUTONOMOUS,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "agency-test",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "agency-test/config.json") as {
      scenes: { blurb: string }[];
    };
    // Shape C blurbs use "client projects" language
    const allBlurbs = config.scenes.map((s) => s.blurb).join(" ");
    expect(allBlurbs.toLowerCase()).toMatch(/client/);
  });
});

// ---------------------------------------------------------------------------
// 4. No-real-name-leak-at-emit — security golden
//
// FALSIFIABILITY: RED if the emitter un-redacts a [redacted] or fictional
// value. The 4.5 conformer already enforced redaction; emitter must not
// reverse it. The real prospect company name ("GoAutonomous") must NOT appear
// in the emitted exhaust participants.
// ---------------------------------------------------------------------------

describe("AC-4.7-5 security golden: no-real-name-leak-at-emit", () => {
  it("GOLDEN: [redacted] participant in ConformedOutput stays [redacted] in emitted exhaust.json", () => {
    const input = makeInput();
    emitConfig(input);
    const exhaust = readJson(input.demosRootDir, `${input.slug}/data/exhaust.json`) as {
      participants: string[];
    }[];
    // The [redacted] value must appear exactly as-is
    expect(exhaust[0]?.participants).toContain("[redacted]");
    // The emitter must NOT have substituted the real company name
    expect(exhaust[0]?.participants).not.toContain("GoAutonomous");
    expect(exhaust[0]?.participants).not.toContain("goautonomous");
  });

  it("GOLDEN: fictional participant names (Jordan Mercer / Alex Hartley pool) are not replaced with real prospect names", () => {
    // Fictional names from the 4.5 conformer pool should pass through as-is.
    // These are names the conformer substitutes; emitter must not override them.
    const fictitiousParticipant = "Jordan Mercer"; // canonical fictional name from conform.ts pool
    const conformedWithFictional: ConformedOutput = {
      ...BASE_CONFORMED,
      exhaustItems: [
        makeExhaustWithFictional(
          "aaaa0000-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          "11111111-1111-1111-1111-000000000001",
          fictitiousParticipant,
        ),
      ],
    };
    const input = makeInput({ conformed: conformedWithFictional, slug: "fictional-test" });
    emitConfig(input);
    const exhaust = readJson(input.demosRootDir, "fictional-test/data/exhaust.json") as {
      participants: string[];
    }[];
    // Fictional name must be preserved exactly
    expect(exhaust[0]?.participants).toContain(fictitiousParticipant);
    // Real prospect name must not appear in participants
    expect(exhaust[0]?.participants).not.toContain("GoAutonomous");
  });

  it("GOLDEN: all data domains emit what ConformedOutput contains (no content injection by emitter)", () => {
    const input = makeInput({ slug: "no-inject" });
    emitConfig(input);
    // risks.json: the emitter must not change titles/descriptions
    const risks = readJson(input.demosRootDir, "no-inject/data/risks.json") as { title: string }[];
    expect(risks[0]?.title).toBe("Revenue stall risk");
    // decisions.json: titles preserved
    const decisions = readJson(input.demosRootDir, "no-inject/data/decisions.json") as {
      title: string;
    }[];
    expect(decisions[0]?.title).toBe("Approve Q2 budget expansion");
  });

  it("GOLDEN: emitter does not inject prospect name into entity names from ConformedOutput", () => {
    // Entity names come from 4.5 conformer (fictional). Emitter must not alter them.
    const input = makeInput({ slug: "entity-name-check" });
    emitConfig(input);
    const entities = readJson(input.demosRootDir, "entity-name-check/data/entities.json") as {
      name: string;
    }[];
    // Entity names come from BASE_CONFORMED — "Alpha Entity"
    for (const entity of entities) {
      expect(entity.name).toBe("Alpha Entity");
    }
  });
});

// ---------------------------------------------------------------------------
// 5. Cross-entity-process wedge survives into emitted config.json
//
// FALSIFIABILITY: RED if "processes" is dropped from config.json scenes[]
// when the selection explicitly includes it.
// ---------------------------------------------------------------------------

describe("AC-4.7-5: wedge-survives-into-config golden", () => {
  it("GOLDEN (Shape B): 'processes' wedge scene id is present in emitted config.json scenes[]", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "wedge-b",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "wedge-b/config.json") as { scenes: { id: string }[] };
    const ids = config.scenes.map((s) => s.id);
    // RED if emitter drops or flattens the wedge scene
    expect(ids).toContain("processes");
  });

  it("GOLDEN (Shape C): 'processes' wedge scene id is present in emitted config.json scenes[]", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_C,
      research: RESEARCH_GOAUTONOMOUS,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "wedge-c",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "wedge-c/config.json") as { scenes: { id: string }[] };
    const ids = config.scenes.map((s) => s.id);
    expect(ids).toContain("processes");
  });

  it("GOLDEN: 'processes' wedge is first when it's first in selection.sceneIds", () => {
    const demosRootDir = makeTempDemosDir();
    const selectionWedgeFirst: ValueMomentSelection = {
      sceneIds: ["processes", "risks", "agents"],
      wedgeIncluded: true,
      rationale: "Wedge first",
    };
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: selectionWedgeFirst,
      conformed: BASE_CONFORMED,
      slug: "wedge-first",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "wedge-first/config.json") as {
      scenes: { id: string }[];
    };
    expect(config.scenes[0]?.id).toBe("processes");
  });

  it("wedge title for Shape B contains enterprise-specific language", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "wedge-b-title",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "wedge-b-title/config.json") as {
      scenes: { id: string; title: string }[];
    };
    const processScene = config.scenes.find((s) => s.id === "processes");
    expect(processScene).toBeDefined();
    // Shape B wedge title mentions "team" or "enterprise"
    expect(processScene?.title.toLowerCase()).toMatch(/team|enterprise|zinco/i);
  });
});

// ---------------------------------------------------------------------------
// 6. icpShape field routing
// ---------------------------------------------------------------------------

describe("icpShape config.json field routing", () => {
  it("Shape A emitted config.json carries icpShape: 'A-rollup'", () => {
    const input = makeInput({ shape: SHAPE_A });
    emitConfig(input);
    const config = readJson(input.demosRootDir, `${input.slug}/config.json`) as {
      icpShape?: string;
    };
    expect(config.icpShape).toBe("A-rollup");
  });

  it("Shape B emitted config.json carries icpShape: 'B-complex-enterprise'", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "shape-b-test",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "shape-b-test/config.json") as { icpShape?: string };
    expect(config.icpShape).toBe("B-complex-enterprise");
  });

  it("Shape 'neither' — icpShape is absent from config.json (no invalid literal)", () => {
    const demosRootDir = makeTempDemosDir();
    emitConfig({
      shape: SHAPE_NEITHER,
      research: RESEARCH_GOAUTONOMOUS,
      selection: SELECTION_NO_WEDGE,
      conformed: BASE_CONFORMED,
      slug: "neither-test",
      demosRootDir,
    });
    const config = readJson(demosRootDir, "neither-test/config.json") as { icpShape?: unknown };
    // "neither" is NOT a valid CustomerConfigSchema.icpShape literal — emitter must omit it
    expect(config.icpShape).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// 7. Slug overwrite — re-emit overwrites existing files
// ---------------------------------------------------------------------------

describe("slug overwrite behaviour", () => {
  it("re-emitting to same slug+dir overwrites config.json with new customer name", () => {
    const demosRootDir = makeTempDemosDir();
    const slug = "overwrite-test";

    // First emit: GoAutonomous
    emitConfig({
      shape: SHAPE_A,
      research: RESEARCH_GOAUTONOMOUS,
      selection: SELECTION_NO_WEDGE,
      conformed: BASE_CONFORMED,
      slug,
      demosRootDir,
    });
    const config1 = readJson(demosRootDir, `${slug}/config.json`) as { customerName: string };
    expect(config1.customerName).toBe("GoAutonomous");

    // Second emit: Zinco (same slug)
    emitConfig({
      shape: SHAPE_B,
      research: RESEARCH_ZINCO,
      selection: SELECTION_WITH_WEDGE,
      conformed: BASE_CONFORMED,
      slug,
      demosRootDir,
    });
    const config2 = readJson(demosRootDir, `${slug}/config.json`) as { customerName: string };
    expect(config2.customerName).toBe("Zinco AI");
  });
});

// ---------------------------------------------------------------------------
// 8. All required config.json fields present
// ---------------------------------------------------------------------------

describe("required config.json field completeness", () => {
  it("config.json contains __configVersion, customerName, framingLine, scenes[], slug", () => {
    const input = makeInput({ slug: "field-check" });
    emitConfig(input);
    const config = readJson(input.demosRootDir, "field-check/config.json") as Record<
      string,
      unknown
    >;
    expect(config.__configVersion).toBe(CUSTOMER_CONFIG_VERSION);
    expect(config.customerName).toBe("GoAutonomous");
    expect(typeof config.framingLine).toBe("string");
    expect((config.framingLine as string).length).toBeGreaterThan(0);
    expect(Array.isArray(config.scenes)).toBe(true);
    expect(config.slug).toBe("field-check");
  });

  it("framingLine contains the prospect name", () => {
    const input = makeInput({ slug: "framing-check" });
    emitConfig(input);
    const config = readJson(input.demosRootDir, "framing-check/config.json") as {
      framingLine: string;
    };
    expect(config.framingLine).toContain("GoAutonomous");
  });
});

// ---------------------------------------------------------------------------
// 9. Read-only assertion: emitter does not mutate the ConformedOutput input
// ---------------------------------------------------------------------------

describe("emitter does not mutate ConformedOutput input", () => {
  it("ConformedOutput is not mutated by emitConfig (deep equality before/after)", () => {
    const snapshot = JSON.stringify(BASE_CONFORMED);
    const input = makeInput();
    emitConfig(input);
    const snapshotAfter = JSON.stringify(BASE_CONFORMED);
    expect(snapshotAfter).toBe(snapshot);
  });
});

// ---------------------------------------------------------------------------
// 10. Agents.json emitter contract
// ---------------------------------------------------------------------------

describe("agents.json emitter contract", () => {
  it("emitted agents.json has at least one agent watching all entity ids", () => {
    const input = makeInput({ slug: "agents-contract" });
    emitConfig(input);
    const agents = readJson(input.demosRootDir, "agents-contract/data/agents.json") as {
      watchedEntityIds: string[];
      __schemaVersion: number;
    }[];
    expect(agents.length).toBeGreaterThan(0);
    expect(agents[0]?.__schemaVersion).toBe(2);
    // All entity IDs from the ConformedOutput should be watched
    const entityIds = BASE_CONFORMED.entities.map((e) => e.id);
    for (const entityId of entityIds) {
      expect(agents[0]?.watchedEntityIds).toContain(entityId);
    }
  });

  it("agent name incorporates the slug for traceability", () => {
    const input = makeInput({ slug: "my-prospect" });
    emitConfig(input);
    const agents = readJson(input.demosRootDir, "my-prospect/data/agents.json") as {
      name: string;
    }[];
    expect(agents[0]?.name).toContain("my-prospect");
  });
});
