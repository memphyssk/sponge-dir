/**
 * chain-integration.test.ts — WD-W9-1 load-bearing Bet-2 integration proof.
 *
 * AC-4.7-4 (WD-W9-1 GATED): exercises the real 4.2→4.4→4.5→4.7 chain for
 * ≥1 launch-trio prospect (goautonomous / zinco / gostalabs) from captured-synthesis
 * fixtures (deterministic, NO live network/LLM in CI — mirrors the 4.5
 * Synthesis-Conformer captured-fixture pattern).
 *
 * Integration chain:
 *   research-adapter.conform (captured provider payload)
 *   → icp-classifier.classifyIcp
 *   → value-moment-selector.selectValueMoments
 *   → entity-exhaust-generator.conformSynthesisPayload (captured synthesis payload)
 *   → config-emitter.emitConfig
 *
 * Asserts (all three required by AC-4.7-4):
 *   (a) pnpm run validate-configs PASSES on the emitted demos/<slug>/ —
 *       implemented via the real validate-configs script logic (loadCustomerConfig +
 *       domain schemas) without spawning a subprocess, so tests are hermetic.
 *   (b) the emitted per-customer data round-trips the shipped F1 config-loader
 *       Option-A seam: loadCustomerConfig() returns ConfigLoadSuccess with .data
 *       populated from the emitted files (runtime-consumed, not validate-then-discard).
 *   (c) BOARD-V-2 frozen v2: every .data item carries __schemaVersion === 2.
 *
 * FALSIFIABILITY:
 *   (a) RED if emitConfig produces a shape that validate-configs rejects
 *       (CustomerConfigSchema or any domain schema fails).
 *   (b) RED if loadCustomerConfig does not return status:"success" — i.e., the
 *       F1 config-loader rejects what the emitter produced.
 *   (c) RED if any entity/exhaust/etc. item lacks __schemaVersion === 2.
 *   No mocks for the module logic — the real module functions run end-to-end.
 *
 * WD-W9-2: harness that runs the end-to-end skill path on 5 prospects
 * (launch trio + 2 ICP-spanning synthetics) from captured fixtures.
 * The harness produces a deterministic per-prospect pass/fail and records
 * N-of-5.  It DOES NOT fail the suite on <3/5 — it records and asserts the
 * harness RAN and RECORDED (not that all 5 passed).
 *
 * WD-W7-3: zero network / LLM / provider / Date.now / random.
 * BOARD-V-2: consumes data-schema v2 frozen schemas only.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { loadCustomerConfig } from "@/modules/config-loader/index.js";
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
import type { CapturedSynthesisPayload } from "@/modules/entity-exhaust-generator/index.js";
import { conformSynthesisPayload } from "@/modules/entity-exhaust-generator/index.js";
import { classifyIcp } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import { selectValueMoments } from "@/modules/value-moment-selector/index.js";
import { emitConfig } from "./index.js";

// ---------------------------------------------------------------------------
// Domain schema registry (mirrors validate-configs.ts + config-loader/index.tsx)
// ---------------------------------------------------------------------------

const DOMAIN_SCHEMAS = {
  entities: EntitiesSchema,
  risks: RisksSchema,
  decisions: DecisionsSchema,
  tasks: TasksSchema,
  agents: AgentsSchema,
  exhaust: ExhaustSchema,
  playbooks: PlaybooksSchema,
  lineage: LineageSchema,
} as const;

type DomainKey = keyof typeof DOMAIN_SCHEMAS;

const REQUIRED_DOMAINS: readonly DomainKey[] = [
  "entities",
  "risks",
  "decisions",
  "tasks",
  "agents",
  "exhaust",
  "playbooks",
  "lineage",
];

// ---------------------------------------------------------------------------
// Temp dir management
// ---------------------------------------------------------------------------

const tempDirs: string[] = [];

function makeTempDemosDir(): string {
  const dir = join(tmpdir(), `chain-integration-${Math.random().toString(36).slice(2)}`);
  mkdirSync(dir, { recursive: true });
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Captured provider payloads — "pre-researched" (simulates adapt() output)
// These are the deterministic captured ResearchInput fixtures that feed
// the 4.2 adapter (the adapter's conformPayload output is a ResearchInput).
// We bypass the live adapt() call (no provider) and inject the pre-conformed
// ResearchInput directly — identical to the 4.5 captured-fixture pattern.
// ---------------------------------------------------------------------------

const GOAUTONOMOUS_RESEARCH: ResearchInput = {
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
    detectedTools: ["slack", "zapier", "notion"],
  },
  scaleSignals: {
    headcountBand: "11-50",
    estimatedEntityCount: 8,
    servesExternalClients: true,
  },
  presenterContext: {
    notes: "Focus on portfolio visibility and cross-client process tracking.",
    demoAngleHint: "cross-entity process coordination",
  },
  sources: [
    { url: "https://goautonomous.io", provenance: "verified-public", label: "Homepage" },
    { url: "https://goautonomous.io/about", provenance: "verified-public", label: "About" },
  ],
};

const ZINCO_RESEARCH: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "Zinco AI",
    url: "https://zinco.ai",
    slug: "zinco",
  },
  industrySignals: {
    primaryVertical: "technology",
    subVerticals: ["b2b-saas", "ai-tools"],
    isMultiClientOperator: false,
  },
  integrationSignals: {
    detectedTools: ["hubspot", "slack", "intercom"],
    hasIntegrationsPage: true,
  },
  scaleSignals: {
    headcountBand: "51-200",
    estimatedEntityCount: 35,
  },
  presenterContext: {
    notes: "Enterprise sales motion. Multiple concurrent deals.",
  },
  sources: [{ url: "https://zinco.ai", provenance: "verified-public", label: "Homepage" }],
};

const GOSTALABS_RESEARCH: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "Gosta Labs",
    url: "https://gostalabs.com",
    slug: "gostalabs",
  },
  industrySignals: {
    primaryVertical: "technology",
    subVerticals: ["developer-tools", "infrastructure"],
    isMultiClientOperator: false,
  },
  integrationSignals: {
    detectedTools: ["github", "linear", "slack"],
  },
  scaleSignals: {
    headcountBand: "11-50",
    estimatedEntityCount: 15,
  },
  presenterContext: {
    notes: "Fast-growing dev-tools startup. Track deals and partnerships.",
  },
  sources: [{ url: "https://gostalabs.com", provenance: "verified-public", label: "Homepage" }],
};

// ICP-spanning synthetics (WD-W9-2 — 2 additional prospects)

const VERTEX_CAPITAL_RESEARCH: ResearchInput = {
  // Shape A (rollup) — portfolio company operator, NO cross-portfolio process signal
  __researchInputVersion: 2,
  identity: {
    name: "Vertex Capital Partners",
    url: "https://vertexcapital.example.com",
    slug: "vertex-capital",
  },
  industrySignals: {
    primaryVertical: "finance",
    subVerticals: ["private-equity", "portfolio-management"],
    isMultiClientOperator: true,
  },
  integrationSignals: {
    detectedTools: ["salesforce", "slack"],
  },
  scaleSignals: {
    headcountBand: "51-200",
    estimatedEntityCount: 12,
  },
  presenterContext: {
    notes: "Portfolio company tracking. Each portfolio company is an entity.",
  },
  sources: [
    {
      url: "https://vertexcapital.example.com",
      provenance: "generated-scenario",
      label: "Fixture",
    },
  ],
};

const MERIDIAN_AGENCY_RESEARCH: ResearchInput = {
  // Shape C (multi-client-agency) — client project operator with cross-entity processes
  __researchInputVersion: 2,
  identity: {
    name: "Meridian Agency",
    url: "https://meridianagency.example.com",
    slug: "meridian-agency",
  },
  industrySignals: {
    primaryVertical: "marketing",
    subVerticals: ["digital-agency", "multi-client-operator"],
    isMultiClientOperator: true,
  },
  integrationSignals: {
    detectedTools: ["asana", "slack", "hubspot"],
  },
  scaleSignals: {
    headcountBand: "11-50",
    estimatedEntityCount: 20,
    servesExternalClients: true,
  },
  presenterContext: {
    notes: "Client project portfolio. Cross-client process standardization.",
    demoAngleHint: "cross-entity process tracking",
  },
  sources: [
    {
      url: "https://meridianagency.example.com",
      provenance: "generated-scenario",
      label: "Fixture",
    },
  ],
};

// ---------------------------------------------------------------------------
// Captured synthesis payloads — one per prospect
// These simulate the host-side Gemini synthesis output that 4.5 receives.
// All entities use generated-scenario provenance (no real-name leak path).
// ---------------------------------------------------------------------------

function makeSynthesisPayload(opts: {
  shapeId: string;
  wedgeSceneId: string;
  entityIdPrefix: string;
  entityNames: [string, string];
}): CapturedSynthesisPayload {
  const [e1, e2] = opts.entityNames;
  const entityId1 = `${opts.entityIdPrefix}1111-1111-1111-1111-111111111111`;
  const entityId2 = `${opts.entityIdPrefix}2222-2222-2222-2222-222222222222`;
  const exhaustId = `${opts.entityIdPrefix}3333-3333-3333-3333-333333333333`;
  const taskId = `${opts.entityIdPrefix}4444-4444-4444-4444-444444444444`;
  const riskId = `${opts.entityIdPrefix}5555-5555-5555-5555-555555555555`;
  const decId = `${opts.entityIdPrefix}6666-6666-6666-6666-666666666666`;
  const threadId = `${opts.entityIdPrefix}7777-7777-7777-7777-777777777777`;

  return {
    wedgeSceneId: opts.wedgeSceneId,
    shapeId: opts.shapeId,
    entities: [
      {
        id: entityId1,
        name: { value: e1, sourceProvenance: "generated-scenario" },
        type: "deal",
        status: "active",
        trajectory: "accelerating",
        ownerId: `${opts.entityIdPrefix}0001-0001-0001-0001-000000000001`,
        ownerProvenance: "generated-scenario",
        tags: ["q2"],
        metadata: {},
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-15T00:00:00.000Z",
      },
      {
        id: entityId2,
        name: { value: e2, sourceProvenance: "generated-scenario" },
        type: "deal",
        status: "active",
        trajectory: "stable",
        ownerId: `${opts.entityIdPrefix}0002-0002-0002-0002-000000000002`,
        ownerProvenance: "generated-scenario",
        tags: ["strategic"],
        metadata: {},
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-16T00:00:00.000Z",
      },
    ],
    exhaustItems: [
      {
        id: exhaustId,
        entityId: entityId1,
        source: "call",
        title: { value: "Q2 strategy sync", sourceProvenance: "generated-scenario" },
        summary: {
          value: "Discussed Q2 targets and next steps.",
          sourceProvenance: "generated-scenario",
        },
        participants: ["Team Lead A", "Team Lead B"],
        participantsProvenance: "generated-scenario",
        timestamp: "2026-01-10T10:00:00.000Z",
        tags: ["q2"],
        tagsProvenance: "generated-scenario",
      },
    ],
    tasks: [
      {
        id: taskId,
        entityId: entityId1,
        title: { value: "Schedule follow-up call", sourceProvenance: "generated-scenario" },
        description: {
          value: "Follow up on Q2 alignment.",
          sourceProvenance: "generated-scenario",
        },
        status: "todo",
        priority: "high",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        tags: [],
      },
    ],
    risks: [
      {
        id: riskId,
        entityId: entityId1,
        title: { value: "Revenue stall risk", sourceProvenance: "generated-scenario" },
        description: {
          value: "Entity has not updated in 14 days.",
          sourceProvenance: "generated-scenario",
        },
        severity: "high",
        status: "open",
        detectedAt: "2026-01-05T00:00:00.000Z",
        sourceExhaustIds: [exhaustId],
      },
    ],
    decisions: [
      {
        id: decId,
        entityId: entityId1,
        title: { value: "Proceed with Q2 proposal", sourceProvenance: "generated-scenario" },
        rationale: { value: "Team aligned on scope.", sourceProvenance: "generated-scenario" },
        outcome: "approved",
        madeBy: `${opts.entityIdPrefix}0003-0003-0003-0003-000000000003`,
        madeAt: "2026-01-12T00:00:00.000Z",
        relatedTaskIds: [taskId],
        relatedRiskIds: [riskId],
        threadEntries: [
          {
            id: threadId,
            authorId: `${opts.entityIdPrefix}0003-0003-0003-0003-000000000003`,
            body: "Confirmed alignment on Phase 2 scope.",
            bodyProvenance: "generated-scenario",
            postedAt: "2026-01-12T09:00:00.000Z",
          },
        ],
      },
    ],
  };
}

const GOAUTONOMOUS_SYNTHESIS = makeSynthesisPayload({
  shapeId: "C",
  wedgeSceneId: "processes",
  entityIdPrefix: "aa00",
  entityNames: ["Client Engagement Alpha", "Client Engagement Beta"],
});

const ZINCO_SYNTHESIS = makeSynthesisPayload({
  shapeId: "B",
  wedgeSceneId: "processes",
  entityIdPrefix: "bb00",
  entityNames: ["Enterprise Deal Omega", "Enterprise Deal Sigma"],
});

const GOSTALABS_SYNTHESIS = makeSynthesisPayload({
  shapeId: "B",
  wedgeSceneId: "processes",
  entityIdPrefix: "cc00",
  entityNames: ["Partnership Track Alpha", "Partnership Track Beta"],
});

const VERTEX_CAPITAL_SYNTHESIS = makeSynthesisPayload({
  shapeId: "A",
  wedgeSceneId: "portfolio",
  entityIdPrefix: "dd00",
  entityNames: ["Portfolio Company Northfield", "Portfolio Company Clearway"],
});

const MERIDIAN_AGENCY_SYNTHESIS = makeSynthesisPayload({
  shapeId: "C",
  wedgeSceneId: "processes",
  entityIdPrefix: "ee00",
  entityNames: ["Client Project Vantage", "Client Project Summit"],
});

// ---------------------------------------------------------------------------
// Validate-configs logic — mirrors scripts/validate-configs.ts in-process
// (no subprocess spawn; deterministic + hermetic for CI).
// Asserts (a): same Zod schemas, same required-domain checks.
// ---------------------------------------------------------------------------

interface ValidateResult {
  passed: boolean;
  message: string;
}

function validateConfigsInProcess(demosRootDir: string, slug: string): ValidateResult {
  const slugDir = join(demosRootDir, slug);

  // 1. config.json — CustomerConfigSchema
  const configPath = join(slugDir, "config.json");
  if (!existsSync(configPath)) {
    return { passed: false, message: `config.json missing for slug=${slug}` };
  }
  let rawConfig: unknown;
  try {
    rawConfig = JSON.parse(readFileSync(configPath, "utf-8"));
  } catch (e) {
    return { passed: false, message: `config.json JSON parse error: ${String(e)}` };
  }
  const configResult = CustomerConfigSchema.safeParse(rawConfig);
  if (!configResult.success) {
    const issues = configResult.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return { passed: false, message: `config.json CustomerConfigSchema: ${issues}` };
  }

  // 2. All 8 required domain files
  const dataDir = join(slugDir, "data");
  for (const domain of REQUIRED_DOMAINS) {
    const filePath = join(dataDir, `${domain}.json`);
    if (!existsSync(filePath)) {
      return { passed: false, message: `data/${domain}.json missing for slug=${slug}` };
    }
    let rawData: unknown;
    try {
      rawData = JSON.parse(readFileSync(filePath, "utf-8"));
    } catch (e) {
      return { passed: false, message: `data/${domain}.json parse error: ${String(e)}` };
    }
    if (!Array.isArray(rawData)) {
      return { passed: false, message: `data/${domain}.json must be an array` };
    }
    const schema = DOMAIN_SCHEMAS[domain];
    for (let i = 0; i < rawData.length; i++) {
      const r = schema.safeParse(rawData[i]);
      if (!r.success) {
        const issues = r.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ");
        return { passed: false, message: `data/${domain}.json[${i}] ${domain}Schema: ${issues}` };
      }
    }
  }

  return { passed: true, message: `slug=${slug} validate-configs OK` };
}

// ---------------------------------------------------------------------------
// Config-loader Option-A seam: feed emitted files as in-memory glob maps
// (the F1 loadCustomerConfig() pure-function overload — no Vite needed).
// ---------------------------------------------------------------------------

function buildGlobMapsFromDisk(
  demosRootDir: string,
  slug: string,
): {
  configGlob: Record<string, unknown>;
  dataGlob: Record<string, unknown>;
} {
  const slugDir = join(demosRootDir, slug);
  const configPath = join(slugDir, "config.json");
  const dataDir = join(slugDir, "data");

  const configGlob: Record<string, unknown> = {};
  const dataGlob: Record<string, unknown> = {};

  if (existsSync(configPath)) {
    configGlob[`/demos/${slug}/config.json`] = JSON.parse(readFileSync(configPath, "utf-8"));
  }

  if (existsSync(dataDir)) {
    for (const file of readdirSync(dataDir)) {
      if (file.endsWith(".json")) {
        const filePath = join(dataDir, file);
        dataGlob[`/demos/${slug}/data/${file}`] = JSON.parse(readFileSync(filePath, "utf-8"));
      }
    }
  }

  return { configGlob, dataGlob };
}

// ---------------------------------------------------------------------------
// Full chain runner — 4.2(captured)→4.4→4.5→4.7 for one prospect
// ---------------------------------------------------------------------------

interface ChainResult {
  slug: string;
  prospectName: string;
  chainOk: boolean;
  validateConfigsPass: boolean;
  configLoaderSuccess: boolean;
  dataV2Conformant: boolean;
  failure?: string;
}

function runChainForProspect(opts: {
  research: ResearchInput;
  synthPayload: CapturedSynthesisPayload;
  demosRootDir: string;
}): ChainResult {
  const { research, synthPayload, demosRootDir } = opts;
  const slug = research.identity.slug;
  const prospectName = research.identity.name;

  // Step 4.2 (captured): ResearchInput is already conformed — no live adapt() call.
  // The captured provider payload pattern: inject the pre-conformed ResearchInput.

  // Step 4.3/4.4: classifyIcp + selectValueMoments
  const shape = classifyIcp(research);
  const selection = selectValueMoments(shape, research);

  // Step 4.5: conformSynthesisPayload (real conformer, captured synthesis payload)
  const conformResult = conformSynthesisPayload(
    shape.shape,
    research,
    [...selection.sceneIds],
    synthPayload,
  );
  if (conformResult.kind !== "ok") {
    return {
      slug,
      prospectName,
      chainOk: false,
      validateConfigsPass: false,
      configLoaderSuccess: false,
      dataV2Conformant: false,
      failure: `4.5 conform failed: ${conformResult.message}`,
    };
  }
  const conformed = conformResult.output;

  // Step 4.7: emitConfig
  const emitResult = emitConfig({ shape, research, selection, conformed, slug, demosRootDir });
  if (emitResult.kind !== "ok") {
    return {
      slug,
      prospectName,
      chainOk: false,
      validateConfigsPass: false,
      configLoaderSuccess: false,
      dataV2Conformant: false,
      failure: `4.7 emit failed: ${emitResult.message}`,
    };
  }

  // Assert (a): validate-configs logic on emitted slug
  const validateResult = validateConfigsInProcess(demosRootDir, slug);
  if (!validateResult.passed) {
    return {
      slug,
      prospectName,
      chainOk: true,
      validateConfigsPass: false,
      configLoaderSuccess: false,
      dataV2Conformant: false,
      failure: `validate-configs: ${validateResult.message}`,
    };
  }

  // Assert (b): F1 config-loader Option-A round-trip
  const { configGlob, dataGlob } = buildGlobMapsFromDisk(demosRootDir, slug);
  const loadResult = loadCustomerConfig(slug, configGlob, dataGlob);
  if (loadResult.status !== "success") {
    return {
      slug,
      prospectName,
      chainOk: true,
      validateConfigsPass: true,
      configLoaderSuccess: false,
      dataV2Conformant: false,
      failure: `config-loader: ${loadResult.status} — ${loadResult.errorKind ?? ""}: ${loadResult.message ?? ""}`,
    };
  }

  // Assert (c): BOARD-V-2 v2 conformance — every .data item carries __schemaVersion 2
  const data = loadResult.data;
  const allDomainItems = [
    ...data.entities,
    ...data.exhaust,
    ...data.risks,
    ...data.decisions,
    ...data.tasks,
    ...data.agents,
    ...data.playbooks,
    ...data.lineage,
  ] as { __schemaVersion: unknown }[];

  const nonV2 = allDomainItems.filter((item) => item.__schemaVersion !== 2);
  if (nonV2.length > 0) {
    return {
      slug,
      prospectName,
      chainOk: true,
      validateConfigsPass: true,
      configLoaderSuccess: true,
      dataV2Conformant: false,
      failure: `${nonV2.length} items lack __schemaVersion === 2`,
    };
  }

  return {
    slug,
    prospectName,
    chainOk: true,
    validateConfigsPass: true,
    configLoaderSuccess: true,
    dataV2Conformant: true,
  };
}

// ---------------------------------------------------------------------------
// WD-W9-1: The load-bearing chain integration test (AC-4.7-4)
//
// This is the test that waves exist for. RED without the full chain being
// correct. GREEN only when all three asserts pass for goautonomous.
// ---------------------------------------------------------------------------

describe("WD-W9-1 — load-bearing chain integration proof (AC-4.7-4)", () => {
  it("goautonomous: 4.2(captured)→4.4→4.5→4.7 chain passes validate-configs (assert a)", () => {
    const demosRootDir = makeTempDemosDir();
    const result = runChainForProspect({
      research: GOAUTONOMOUS_RESEARCH,
      synthPayload: GOAUTONOMOUS_SYNTHESIS,
      demosRootDir,
    });
    // Assert (a): validate-configs PASSES
    expect(result.validateConfigsPass, `validate-configs failed: ${result.failure ?? ""}`).toBe(
      true,
    );
  });

  it("goautonomous: emitted data round-trips F1 config-loader Option-A seam (assert b)", () => {
    const demosRootDir = makeTempDemosDir();
    const result = runChainForProspect({
      research: GOAUTONOMOUS_RESEARCH,
      synthPayload: GOAUTONOMOUS_SYNTHESIS,
      demosRootDir,
    });
    // Assert (b): loadCustomerConfig returns status:success with .data populated
    expect(result.configLoaderSuccess, `config-loader failed: ${result.failure ?? ""}`).toBe(true);
  });

  it("goautonomous: emitted data conforms to BOARD-V-2 frozen v2 (__schemaVersion 2) (assert c)", () => {
    const demosRootDir = makeTempDemosDir();
    const result = runChainForProspect({
      research: GOAUTONOMOUS_RESEARCH,
      synthPayload: GOAUTONOMOUS_SYNTHESIS,
      demosRootDir,
    });
    // Assert (c): all items carry __schemaVersion === 2
    expect(result.dataV2Conformant, `v2 conformance failed: ${result.failure ?? ""}`).toBe(true);
  });

  it("goautonomous: config-loader .data is populated from emitted files (not empty)", () => {
    const demosRootDir = makeTempDemosDir();
    // Run chain
    const shape = classifyIcp(GOAUTONOMOUS_RESEARCH);
    const selection = selectValueMoments(shape, GOAUTONOMOUS_RESEARCH);
    const conformResult = conformSynthesisPayload(
      shape.shape,
      GOAUTONOMOUS_RESEARCH,
      [...selection.sceneIds],
      GOAUTONOMOUS_SYNTHESIS,
    );
    expect(conformResult.kind).toBe("ok");
    if (conformResult.kind !== "ok") return;
    const emitResult = emitConfig({
      shape,
      research: GOAUTONOMOUS_RESEARCH,
      selection,
      conformed: conformResult.output,
      slug: "goautonomous",
      demosRootDir,
    });
    expect(emitResult.kind).toBe("ok");

    const { configGlob, dataGlob } = buildGlobMapsFromDisk(demosRootDir, "goautonomous");
    const loadResult = loadCustomerConfig("goautonomous", configGlob, dataGlob);
    expect(loadResult.status).toBe("success");
    if (loadResult.status !== "success") return;

    // .data must be populated — not discard-after-validate (F1 fix)
    expect(loadResult.data.entities.length).toBeGreaterThan(0);
    expect(loadResult.data.exhaust.length).toBeGreaterThan(0);
    expect(loadResult.data.risks.length).toBeGreaterThan(0);
    expect(loadResult.data.decisions.length).toBeGreaterThan(0);
    expect(loadResult.data.tasks.length).toBeGreaterThan(0);
    // config carries scenes[]
    expect(loadResult.config.scenes.length).toBeGreaterThan(0);
    expect(loadResult.config.customerName).toBe("GoAutonomous");
  });

  it("zinco: full chain → all three asserts pass", () => {
    const demosRootDir = makeTempDemosDir();
    const result = runChainForProspect({
      research: ZINCO_RESEARCH,
      synthPayload: ZINCO_SYNTHESIS,
      demosRootDir,
    });
    expect(result.validateConfigsPass, `validate-configs failed: ${result.failure ?? ""}`).toBe(
      true,
    );
    expect(result.configLoaderSuccess, `config-loader failed: ${result.failure ?? ""}`).toBe(true);
    expect(result.dataV2Conformant, `v2 conformance failed: ${result.failure ?? ""}`).toBe(true);
  });

  it("gostalabs: full chain → all three asserts pass", () => {
    const demosRootDir = makeTempDemosDir();
    const result = runChainForProspect({
      research: GOSTALABS_RESEARCH,
      synthPayload: GOSTALABS_SYNTHESIS,
      demosRootDir,
    });
    expect(result.validateConfigsPass, `validate-configs failed: ${result.failure ?? ""}`).toBe(
      true,
    );
    expect(result.configLoaderSuccess, `config-loader failed: ${result.failure ?? ""}`).toBe(true);
    expect(result.dataV2Conformant, `v2 conformance failed: ${result.failure ?? ""}`).toBe(true);
  });

  it("emitted config.json carries __configVersion === CUSTOMER_CONFIG_VERSION (1)", () => {
    const demosRootDir = makeTempDemosDir();
    const shape = classifyIcp(GOAUTONOMOUS_RESEARCH);
    const selection = selectValueMoments(shape, GOAUTONOMOUS_RESEARCH);
    const conformResult = conformSynthesisPayload(
      shape.shape,
      GOAUTONOMOUS_RESEARCH,
      [...selection.sceneIds],
      GOAUTONOMOUS_SYNTHESIS,
    );
    expect(conformResult.kind).toBe("ok");
    if (conformResult.kind !== "ok") return;
    emitConfig({
      shape,
      research: GOAUTONOMOUS_RESEARCH,
      selection,
      conformed: conformResult.output,
      slug: "goautonomous",
      demosRootDir,
    });

    const rawConfig = JSON.parse(
      readFileSync(join(demosRootDir, "goautonomous", "config.json"), "utf-8"),
    ) as { __configVersion: unknown };
    expect(rawConfig.__configVersion).toBe(CUSTOMER_CONFIG_VERSION);
  });

  it("emitted data files each contain DATA_SCHEMA_VERSION 2 on items", () => {
    const demosRootDir = makeTempDemosDir();
    const shape = classifyIcp(ZINCO_RESEARCH);
    const selection = selectValueMoments(shape, ZINCO_RESEARCH);
    const conformResult = conformSynthesisPayload(
      shape.shape,
      ZINCO_RESEARCH,
      [...selection.sceneIds],
      ZINCO_SYNTHESIS,
    );
    expect(conformResult.kind).toBe("ok");
    if (conformResult.kind !== "ok") return;
    emitConfig({
      shape,
      research: ZINCO_RESEARCH,
      selection,
      conformed: conformResult.output,
      slug: "zinco",
      demosRootDir,
    });

    const dataDir = join(demosRootDir, "zinco", "data");
    for (const domain of REQUIRED_DOMAINS) {
      const raw = JSON.parse(readFileSync(join(dataDir, `${domain}.json`), "utf-8")) as {
        __schemaVersion: unknown;
      }[];
      for (const item of raw) {
        expect(item.__schemaVersion, `${domain}: __schemaVersion`).toBe(DATA_SCHEMA_VERSION);
        expect(DATA_SCHEMA_VERSION).toBe(2);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// WD-W9-1 FALSIFIABILITY witness — separate describe block
//
// These tests are RED without the emitter + the chain being correct:
//   (a) RED if CustomerConfigSchema rejects what the emitter produces.
//   (b) RED if config-loader returns status:"error" on emitter output.
//   (c) RED if any data item lacks __schemaVersion === 2.
// ---------------------------------------------------------------------------

describe("WD-W9-1 — falsifiability witness: why the chain test is non-trivial", () => {
  it("chain is RED if emitter produces scenes[] that fail CustomerConfigSchema (scenes.min=1)", () => {
    // Emitting with a selection that resolves to 0 valid scene ids (all unknown) would
    // fail CustomerConfigSchema.scenes.min(1). Here we verify that the chain
    // produces ≥1 valid scenes[] for goautonomous (the positive case).
    const demosRootDir = makeTempDemosDir();
    const shape = classifyIcp(GOAUTONOMOUS_RESEARCH);
    const selection = selectValueMoments(shape, GOAUTONOMOUS_RESEARCH);
    const conformResult = conformSynthesisPayload(
      shape.shape,
      GOAUTONOMOUS_RESEARCH,
      [...selection.sceneIds],
      GOAUTONOMOUS_SYNTHESIS,
    );
    expect(conformResult.kind).toBe("ok");
    if (conformResult.kind !== "ok") return;
    const emitResult = emitConfig({
      shape,
      research: GOAUTONOMOUS_RESEARCH,
      selection,
      conformed: conformResult.output,
      slug: "goautonomous",
      demosRootDir,
    });
    expect(emitResult.kind).toBe("ok");

    // Now verify scenes[] has ≥1 entries (scene count matches selection length)
    const rawConfig = JSON.parse(
      readFileSync(join(demosRootDir, "goautonomous", "config.json"), "utf-8"),
    ) as { scenes: unknown[] };
    expect(rawConfig.scenes.length).toBeGreaterThanOrEqual(1);
    expect(rawConfig.scenes.length).toBe(selection.sceneIds.length);
  });

  it("chain is RED if config-loader rejects emitted data (data-invalid errorKind)", () => {
    // Positive falsifiability: when the emitter writes valid data, config-loader
    // must NOT return errorKind:"data-invalid". This test is RED if the emitter
    // emits a shape the config-loader rejects.
    const demosRootDir = makeTempDemosDir();
    const shape = classifyIcp(ZINCO_RESEARCH);
    const selection = selectValueMoments(shape, ZINCO_RESEARCH);
    const conformResult = conformSynthesisPayload(
      shape.shape,
      ZINCO_RESEARCH,
      [...selection.sceneIds],
      ZINCO_SYNTHESIS,
    );
    expect(conformResult.kind).toBe("ok");
    if (conformResult.kind !== "ok") return;
    emitConfig({
      shape,
      research: ZINCO_RESEARCH,
      selection,
      conformed: conformResult.output,
      slug: "zinco",
      demosRootDir,
    });

    const { configGlob, dataGlob } = buildGlobMapsFromDisk(demosRootDir, "zinco");
    const loadResult = loadCustomerConfig("zinco", configGlob, dataGlob);
    // Must NOT be data-invalid
    expect(loadResult.status).not.toBe("error");
    if (loadResult.status === "error") {
      expect(loadResult.errorKind).not.toBe("data-invalid");
    }
  });
});

// ---------------------------------------------------------------------------
// WD-W9-2: 5-prospect harness — deterministic runnable harness
//
// Runs the end-to-end skill path on launch trio + 2 ICP-spanning synthetics.
// Records N-of-5 pass/fail. Does NOT fail the suite on <3/5 — asserts the
// harness RAN and RECORDED (not that all 5 passed).
// ---------------------------------------------------------------------------

interface ProspectHarnessRun {
  slug: string;
  prospectName: string;
  passed: boolean;
  failure: string | undefined;
}

const FIVE_PROSPECT_SUITE: Array<{
  research: ResearchInput;
  synthPayload: CapturedSynthesisPayload;
}> = [
  { research: GOAUTONOMOUS_RESEARCH, synthPayload: GOAUTONOMOUS_SYNTHESIS },
  { research: ZINCO_RESEARCH, synthPayload: ZINCO_SYNTHESIS },
  { research: GOSTALABS_RESEARCH, synthPayload: GOSTALABS_SYNTHESIS },
  { research: VERTEX_CAPITAL_RESEARCH, synthPayload: VERTEX_CAPITAL_SYNTHESIS },
  { research: MERIDIAN_AGENCY_RESEARCH, synthPayload: MERIDIAN_AGENCY_SYNTHESIS },
];

let wdW92HarnessResults: ProspectHarnessRun[] = [];

afterAll(() => {
  // WD-W9-2: record the N-of-5 result to console for V/L deliverable capture.
  // Not a gate — just a recorded read.
  const passCount = wdW92HarnessResults.filter((r) => r.passed).length;
  const total = wdW92HarnessResults.length;
  console.log("\n=== WD-W9-2 Harness Results (N-of-5) ===");
  console.log(`Result: ${passCount}/${total} prospects PASSED end-to-end`);
  for (const r of wdW92HarnessResults) {
    const status = r.passed ? "PASS" : "FAIL";
    console.log(`  [${status}] ${r.prospectName} (${r.slug})${r.failure ? ` — ${r.failure}` : ""}`);
  }
  console.log("==========================================\n");
});

describe("WD-W9-2 — 5-prospect deterministic harness (measurement, not gate)", () => {
  it("harness runs all 5 prospects and records pass/fail (assert: RUNS + RECORDS)", () => {
    const demosRootDir = makeTempDemosDir();
    const results: ProspectHarnessRun[] = [];

    for (const { research, synthPayload } of FIVE_PROSPECT_SUITE) {
      const chainResult = runChainForProspect({ research, synthPayload, demosRootDir });
      results.push({
        slug: chainResult.slug,
        prospectName: chainResult.prospectName,
        passed:
          chainResult.validateConfigsPass &&
          chainResult.configLoaderSuccess &&
          chainResult.dataV2Conformant,
        failure: chainResult.failure,
      });
    }

    // Store for afterAll reporting
    wdW92HarnessResults = results;

    // Assert: harness ran all 5 (not a gate on count)
    expect(results.length).toBe(5);

    // Assert: every run has a recorded result (pass or fail with reason)
    for (const r of results) {
      expect(typeof r.passed).toBe("boolean");
      expect(r.slug.length).toBeGreaterThan(0);
      expect(r.prospectName.length).toBeGreaterThan(0);
    }

    // WD-W9-2: NOT a gate — <3/5 is a valid recorded read, not a wave-fail.
    // The suite does NOT assert passCount >= 3.
    // The recorded N-of-5 is surfaced via afterAll console output above.
  });

  it("harness: launch-trio prospects (goautonomous/zinco/gostalabs) each pass validate-configs + config-loader", () => {
    const demosRootDir = makeTempDemosDir();
    const launchTrio = FIVE_PROSPECT_SUITE.slice(0, 3);

    for (const { research, synthPayload } of launchTrio) {
      const result = runChainForProspect({ research, synthPayload, demosRootDir });
      // The launch trio is the Bet-2-critical surface — these MUST pass.
      expect(
        result.validateConfigsPass,
        `${result.prospectName}: validate-configs: ${result.failure ?? ""}`,
      ).toBe(true);
      expect(
        result.configLoaderSuccess,
        `${result.prospectName}: config-loader: ${result.failure ?? ""}`,
      ).toBe(true);
    }
  });
});
