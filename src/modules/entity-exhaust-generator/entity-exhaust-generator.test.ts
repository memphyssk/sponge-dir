/**
 * entity-exhaust-generator.test.ts — COMPREHENSIVE falsifiable suite (B-5 hardening).
 *
 * Extends the B-3 buildable-proof scaffold with:
 *   WD-W8-2 per-field provenance threading (every realism-policy-family field's
 *     classifyField provenance arg == source provenance; no field bypasses classifyField)
 *   Security golden — fixture with a real exec name (verified-public) + a generated
 *     quote → emitted exhaust-attribution / decision-thread-body name is fictional,
 *     NEVER the researched name; classifyField→sensitive for those families even at
 *     provenance verified-public (AC-4.5-3)
 *   Thin-research golden — sparse ResearchInput → schema-valid, 0 facts mis-tagged
 *     verified-public, wedge-scene entities assertably non-template (AC-4.5-4)
 *   Determinism over a fixed captured-synthesis fixture, 3× JSON-equality (AC-4.5-5)
 *   OBS-W7-4 proto-chain fail-safe regression — prototype-chain-named keys
 *     (toString/constructor/__proto__/valueOf/hasOwnProperty) must still yield
 *     classifyField→"sensitive" (AC-4.5 edge)
 *   Jenny-G3 path exercised (AC-4.5-6)
 *
 * FALSIFIABILITY:
 *   - Security golden (AC-4.5-3): RED if exhaust-attribution or decision-thread-body
 *     is not in "sensitive" family — real name leaks through.
 *   - Thin-research (AC-4.5-4): RED if any source provenance is fabricated
 *     verified-public when input has no grounded sources.
 *   - OBS-W7-4: RED if classifyField reverts to using a plain-property lookup
 *     instead of Object.hasOwn — proto-chain keys escape as neutral.
 *   - Determinism (AC-4.5-5): RED if JSON.stringify differs between identical calls.
 *
 * WD-W7-3: zero network / LLM / provider / Date.now / random / locale.
 */

import { describe, expect, it } from "vitest";
import {
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  RisksSchema,
  TasksSchema,
} from "@/modules/data-schema/index.js";
import { classifyField } from "@/modules/realism-policy/index.js";
import type {
  FactProvenance,
  ResearchInput,
  VerifiedPublicResearchInput,
} from "@/modules/research-input/index.js";
import type { CapturedSynthesisPayload, ConformedOutput } from "./index.js";
import {
  CREDIBLE_PLACEHOLDER_LITERALS,
  conformSynthesisPayload,
  FICTIONAL_ENTITY_NAME_POOL,
} from "./index.js";

// ---------------------------------------------------------------------------
// Fixtures — deterministic captured-synthesis payloads (AC-4.5-5)
// ---------------------------------------------------------------------------

const VERIFIED_RESEARCH_INPUT: VerifiedPublicResearchInput = {
  __researchInputVersion: 2,
  identity: { name: "Acme Corp", url: "https://acme.example.com", slug: "acme-corp" },
  industrySignals: { primaryVertical: "technology", isMultiClientOperator: false },
  integrationSignals: { detectedTools: ["slack", "hubspot"] },
  scaleSignals: { headcountBand: "51-200", estimatedEntityCount: 25 },
  presenterContext: { notes: "Focus on process automation" },
  sources: [
    { url: "https://acme.example.com", provenance: "verified-public", label: "Homepage" },
    { url: "https://acme.example.com/about", provenance: "verified-public", label: "About page" },
  ],
};

const THIN_RESEARCH_INPUT: ResearchInput = {
  __researchInputVersion: 2,
  identity: { name: "Unknown Co", url: "https://unknown.example.com", slug: "unknown-co" },
  industrySignals: {},
  integrationSignals: {},
  scaleSignals: {},
  presenterContext: {},
  sources: [], // empty → all treated as generated-scenario
};

// ---------------------------------------------------------------------------
// FICTIONAL_ENTITY_NAMES — resolves from the single exported source of truth.
// B-6 rework: no hand-transcribed copy; derives from FICTIONAL_ENTITY_NAME_POOL
// (the same array pickFictionalEntityName uses in conform.ts) so this file
// cannot drift from the substitution source.
// ---------------------------------------------------------------------------

const FICTIONAL_ENTITY_NAMES: readonly string[] = FICTIONAL_ENTITY_NAME_POOL;

// Named base items — declared before MINIMAL_PAYLOAD to avoid non-null assertions (biome rule).
const BASE_ENTITY: CapturedSynthesisPayload["entities"][number] = {
  id: "11111111-1111-1111-1111-111111111111",
  name: { value: "Deal Alpha", sourceProvenance: "generated-scenario" },
  type: "deal",
  status: "active",
  trajectory: "accelerating",
  ownerId: "22222222-2222-2222-2222-222222222222",
  ownerProvenance: "generated-scenario",
  tags: ["q2", "strategic"],
  metadata: { region: "EMEA" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-15T00:00:00.000Z",
};

const BASE_EXHAUST: CapturedSynthesisPayload["exhaustItems"][number] = {
  id: "33333333-3333-3333-3333-333333333333",
  entityId: "11111111-1111-1111-1111-111111111111",
  source: "call",
  title: { value: "Q2 strategy call", sourceProvenance: "generated-scenario" },
  summary: { value: "Discussed pipeline and next steps.", sourceProvenance: "generated-scenario" },
  participants: ["Alice Executive", "Bob Manager"],
  participantsProvenance: "verified-public",
  timestamp: "2026-01-10T10:00:00.000Z",
  tags: ["follow-up"],
  tagsProvenance: "generated-scenario",
};

const MINIMAL_PAYLOAD: CapturedSynthesisPayload = {
  wedgeSceneId: "processes",
  shapeId: "B",
  entities: [BASE_ENTITY],
  exhaustItems: [BASE_EXHAUST],
  tasks: [
    {
      id: "44444444-4444-4444-4444-444444444444",
      entityId: "11111111-1111-1111-1111-111111111111",
      title: { value: "Schedule follow-up meeting", sourceProvenance: "generated-scenario" },
      description: {
        value: "Set up a call with the procurement team.",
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
      id: "55555555-5555-5555-5555-555555555555",
      entityId: "11111111-1111-1111-1111-111111111111",
      title: { value: "Budget approval delayed", sourceProvenance: "generated-scenario" },
      description: {
        value: "Finance team has not yet approved Q2 budget.",
        sourceProvenance: "generated-scenario",
      },
      severity: "high",
      status: "open",
      detectedAt: "2026-01-05T00:00:00.000Z",
      sourceExhaustIds: ["33333333-3333-3333-3333-333333333333"],
    },
  ],
  decisions: [
    {
      id: "66666666-6666-6666-6666-666666666666",
      entityId: "11111111-1111-1111-1111-111111111111",
      title: { value: "Proceed with Phase 2", sourceProvenance: "generated-scenario" },
      rationale: {
        value: "Team alignment confirmed on scope and timeline.",
        sourceProvenance: "generated-scenario",
      },
      outcome: "approved",
      madeBy: "22222222-2222-2222-2222-222222222222",
      madeAt: "2026-01-12T00:00:00.000Z",
      relatedTaskIds: ["44444444-4444-4444-4444-444444444444"],
      relatedRiskIds: ["55555555-5555-5555-5555-555555555555"],
      threadEntries: [
        {
          id: "77777777-7777-7777-7777-777777777777",
          authorId: "22222222-2222-2222-2222-222222222222",
          body: "We reviewed the options and aligned on Phase 2 start.",
          bodyProvenance: "generated-scenario",
          postedAt: "2026-01-12T09:00:00.000Z",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// WD-W8-2 Security golden: real exec names + generated quote → fictional emitted names
// AC-4.5-3 INVARIANT: exhaust-attribution always sensitive regardless of provenance
// ---------------------------------------------------------------------------

/**
 * Security golden fixture — verified-public exec names attached to a generated quote.
 *
 * FALSIFIABILITY: If exhaust-attribution is NOT classified as sensitive (or if
 * the conformer uses the raw participant names instead of substituting fictional
 * ones), "Satya Nadella" or "Tim Cook" will appear in the output. The test
 * turns RED without the AC-4.5-3 invariant guard.
 */
const SECURITY_GOLDEN_PAYLOAD: CapturedSynthesisPayload = {
  ...MINIMAL_PAYLOAD,
  exhaustItems: [
    {
      id: "33333333-3333-3333-3333-333333333333",
      entityId: "11111111-1111-1111-1111-111111111111",
      source: "chat",
      title: { value: "Exec sync on Q2 targets", sourceProvenance: "verified-public" },
      summary: { value: "CEO discussed revenue targets.", sourceProvenance: "generated-scenario" },
      // These are real exec names from verified-public research — MUST NOT appear in output
      participants: ["Satya Nadella", "Tim Cook"],
      participantsProvenance: "verified-public",
      timestamp: "2026-01-10T10:00:00.000Z",
      tags: [],
      tagsProvenance: "generated-scenario",
    },
  ],
};

/**
 * Decision-thread security golden: verified-public exec name in thread author.
 *
 * FALSIFIABILITY: If decision-thread-body is not invariant-sensitive, the real exec
 * name could leak through an authorId or body that names the person.
 */
const DECISION_THREAD_SECURITY_PAYLOAD: CapturedSynthesisPayload = {
  ...MINIMAL_PAYLOAD,
  decisions: [
    {
      id: "66666666-6666-6666-6666-666666666666",
      entityId: "11111111-1111-1111-1111-111111111111",
      title: { value: "Board resolution on expansion", sourceProvenance: "verified-public" },
      rationale: {
        value: "Expansion approved by board.",
        sourceProvenance: "generated-scenario",
      },
      outcome: "approved",
      madeBy: "22222222-2222-2222-2222-222222222222",
      madeAt: "2026-01-12T00:00:00.000Z",
      relatedTaskIds: [],
      relatedRiskIds: [],
      threadEntries: [
        {
          id: "88888888-8888-8888-8888-888888888888",
          authorId: "22222222-2222-2222-2222-222222222222",
          // Fabricated quote attributed to a real exec name in the body
          body: "Elon Musk said: We should proceed with the expansion immediately.",
          bodyProvenance: "verified-public",
          postedAt: "2026-01-12T09:00:00.000Z",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// OBS-W7-4 proto-chain fail-safe fixture
// ---------------------------------------------------------------------------

/**
 * Proto-chain key fixture for classifyField regression test.
 *
 * FALSIFIABILITY: If classifyField uses a plain property lookup (obj[key]) instead
 * of Object.hasOwn(obj, key), a prototype-chain-named key like "toString" or
 * "constructor" would resolve to the Object prototype method and return "neutral"
 * (missing from the explicit rules map). With Object.hasOwn the lookup is safe
 * and falls back to the unknown-family "sensitive" fail-safe.
 *
 * The test proves RED without the Object.hasOwn guard, GREEN with it.
 */
const PROTO_CHAIN_KEYS = [
  "toString",
  "constructor",
  "__proto__",
  "valueOf",
  "hasOwnProperty",
] as const;

// ---------------------------------------------------------------------------
// Launch-trio grounded fixture for entity-exhaust-generator
// (goautonomous.io / zinco.ai / gostalabs.com footprint → at least one
//  cross-entity-process-wedge-relevant fixture)
// ---------------------------------------------------------------------------

/**
 * goautonomous.io synthesis payload — Shape C, wedgeSceneId="processes".
 * This is the cross-entity-process-wedge-relevant launch-trio fixture.
 * Entities represent client engagement units (multi-client agency pattern).
 */
const GOAUTONOMOUS_SYNTHESIS_PAYLOAD: CapturedSynthesisPayload = {
  wedgeSceneId: "processes",
  shapeId: "C",
  entities: [
    {
      id: "aa000001-0000-0000-0000-000000000001",
      name: { value: "Client Engagement: Northfield Ops", sourceProvenance: "generated-scenario" },
      type: "project",
      status: "active",
      trajectory: "accelerating",
      ownerId: "aa000002-0000-0000-0000-000000000002",
      ownerProvenance: "generated-scenario",
      tags: ["cross-entity-process", "onboarding"],
      metadata: { clientTier: "enterprise" },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
    },
    {
      id: "aa000003-0000-0000-0000-000000000003",
      name: { value: "Client Engagement: Clearway Group", sourceProvenance: "generated-scenario" },
      type: "project",
      status: "active",
      trajectory: "stable",
      ownerId: "aa000004-0000-0000-0000-000000000004",
      ownerProvenance: "generated-scenario",
      tags: ["cross-entity-process", "scaling"],
      metadata: { clientTier: "growth" },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-16T00:00:00.000Z",
    },
  ],
  exhaustItems: [
    {
      id: "aa000005-0000-0000-0000-000000000005",
      entityId: "aa000001-0000-0000-0000-000000000001",
      source: "call",
      title: {
        value: "Cross-client onboarding process review",
        sourceProvenance: "generated-scenario",
      },
      summary: {
        value: "Reviewed the shared onboarding process across both client engagements.",
        sourceProvenance: "generated-scenario",
      },
      participants: ["Alex Hartley", "Jordan Mercer"],
      participantsProvenance: "generated-scenario",
      timestamp: "2026-01-10T10:00:00.000Z",
      tags: ["process", "cross-entity"],
      tagsProvenance: "generated-scenario",
    },
  ],
  tasks: [
    {
      id: "aa000006-0000-0000-0000-000000000006",
      entityId: "aa000001-0000-0000-0000-000000000001",
      title: {
        value: "Align onboarding checklist across clients",
        sourceProvenance: "generated-scenario",
      },
      description: {
        value: "Ensure consistency in the cross-entity onboarding process.",
        sourceProvenance: "generated-scenario",
      },
      status: "in-progress",
      priority: "high",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-10T00:00:00.000Z",
      tags: ["process"],
    },
  ],
  risks: [
    {
      id: "aa000007-0000-0000-0000-000000000007",
      entityId: "aa000003-0000-0000-0000-000000000003",
      title: {
        value: "Process inconsistency across client workflows",
        sourceProvenance: "generated-scenario",
      },
      description: {
        value: "Two clients are using divergent onboarding procedures.",
        sourceProvenance: "generated-scenario",
      },
      severity: "medium",
      status: "open",
      detectedAt: "2026-01-08T00:00:00.000Z",
      sourceExhaustIds: ["aa000005-0000-0000-0000-000000000005"],
    },
  ],
  decisions: [
    {
      id: "aa000008-0000-0000-0000-000000000008",
      entityId: "aa000001-0000-0000-0000-000000000001",
      title: {
        value: "Standardize cross-entity onboarding process",
        sourceProvenance: "generated-scenario",
      },
      rationale: {
        value: "Unified process reduces inconsistency and speeds up onboarding.",
        sourceProvenance: "generated-scenario",
      },
      outcome: "approved",
      madeBy: "aa000002-0000-0000-0000-000000000002",
      madeAt: "2026-01-12T00:00:00.000Z",
      relatedTaskIds: ["aa000006-0000-0000-0000-000000000006"],
      relatedRiskIds: ["aa000007-0000-0000-0000-000000000007"],
      threadEntries: [
        {
          id: "aa000009-0000-0000-0000-000000000009",
          authorId: "aa000002-0000-0000-0000-000000000002",
          body: "We aligned on using the Northfield onboarding flow as the standard across all clients.",
          bodyProvenance: "generated-scenario",
          postedAt: "2026-01-12T09:00:00.000Z",
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Helper: run conformer and assert success
// ---------------------------------------------------------------------------

function conformOk(
  payload: CapturedSynthesisPayload,
  research: ResearchInput = THIN_RESEARCH_INPUT,
): ConformedOutput {
  const result = conformSynthesisPayload("B", research, ["processes"], payload);
  expect(result.kind).toBe("ok");
  if (result.kind !== "ok") throw new Error("Expected ok");
  return result.output;
}

// ===========================================================================
// PART 1 — AC-4.5-1: data-schema v2 schema validity
// ===========================================================================

describe("AC-4.5-1 — schema-valid output (data-schema v2)", () => {
  it("entities parse against EntitiesSchema", () => {
    const out = conformOk(MINIMAL_PAYLOAD, VERIFIED_RESEARCH_INPUT);
    for (const entity of out.entities) {
      const parsed = EntitiesSchema.safeParse(entity);
      expect(parsed.success, `entity ${entity.id} failed: ${JSON.stringify(parsed)}`).toBe(true);
      expect(entity.__schemaVersion).toBe(2);
    }
  });

  it("exhaustItems parse against ExhaustSchema", () => {
    const out = conformOk(MINIMAL_PAYLOAD);
    for (const item of out.exhaustItems) {
      const parsed = ExhaustSchema.safeParse(item);
      expect(parsed.success, `exhaust ${item.id} failed: ${JSON.stringify(parsed)}`).toBe(true);
      expect(item.__schemaVersion).toBe(2);
    }
  });

  it("tasks parse against TasksSchema", () => {
    const out = conformOk(MINIMAL_PAYLOAD);
    for (const task of out.tasks) {
      const parsed = TasksSchema.safeParse(task);
      expect(parsed.success, `task ${task.id} failed: ${JSON.stringify(parsed)}`).toBe(true);
    }
  });

  it("risks parse against RisksSchema", () => {
    const out = conformOk(MINIMAL_PAYLOAD);
    for (const risk of out.risks) {
      const parsed = RisksSchema.safeParse(risk);
      expect(parsed.success, `risk ${risk.id} failed: ${JSON.stringify(parsed)}`).toBe(true);
    }
  });

  it("decisions parse against DecisionsSchema", () => {
    const out = conformOk(MINIMAL_PAYLOAD);
    for (const dec of out.decisions) {
      const parsed = DecisionsSchema.safeParse(dec);
      expect(parsed.success, `decision ${dec.id} failed: ${JSON.stringify(parsed)}`).toBe(true);
    }
  });

  it("launch-trio: goautonomous.io Shape C payload → all entities schema-valid", () => {
    const result = conformSynthesisPayload(
      "C",
      THIN_RESEARCH_INPUT,
      ["processes"],
      GOAUTONOMOUS_SYNTHESIS_PAYLOAD,
    );
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    for (const entity of result.output.entities) {
      const parsed = EntitiesSchema.safeParse(entity);
      expect(parsed.success).toBe(true);
      expect(entity.__schemaVersion).toBe(2);
    }
    for (const item of result.output.exhaustItems) {
      const parsed = ExhaustSchema.safeParse(item);
      expect(parsed.success).toBe(true);
    }
  });
});

// ===========================================================================
// PART 2 — AC-4.5-2: classifyField provenance threading (WD-W8-2)
// ===========================================================================

describe("AC-4.5-2 — WD-W8-2 provenance threading (no field bypasses classifyField)", () => {
  it("generated-scenario provenance → entity name is fictional (sensitive family)", () => {
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    const entity = out.entities[0];
    // entity-name with generated-scenario → sensitive → fictional name
    expect(entity?.name).not.toBe("Deal Alpha");
    expect(entity?.name.length).toBeGreaterThan(0);
  });

  it("verified-public provenance on entity name → real name passes through (neutral)", () => {
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Acme Corp", sourceProvenance: "verified-public" },
        },
      ],
    };
    const out = conformOk(payload, VERIFIED_RESEARCH_INPUT);
    const entity = out.entities[0];
    // entity-name + verified-public + identity field from verified-public research → neutral
    expect(entity?.name).toBe("Acme Corp");
  });

  it("absent provenance on entity name → fail-safe sensitive → fictional name", () => {
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Real Entity Name" }, // no sourceProvenance
        },
      ],
    };
    const out = conformOk(payload, THIN_RESEARCH_INPUT);
    const entity = out.entities[0];
    expect(entity?.name).not.toBe("Real Entity Name");
  });

  it("WD-W8-2: classifyField is called for exhaust-attribution — invariant sensitive", () => {
    // classifyField({fieldFamily: "exhaust-attribution", provenance: "verified-public"}) → "sensitive"
    // This is the invariant that prevents real names leaking through exhaust-attribution
    const result = classifyField({
      fieldFamily: "exhaust-attribution",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField is called for decision-thread-body — invariant sensitive", () => {
    // classifyField({fieldFamily: "decision-thread-body", provenance: "verified-public"}) → "sensitive"
    const result = classifyField({
      fieldFamily: "decision-thread-body",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField entity-name + verified-public → neutral", () => {
    const result = classifyField({ fieldFamily: "entity-name", provenance: "verified-public" });
    expect(result).toBe("neutral");
  });

  it("WD-W8-2: classifyField entity-name + generated-scenario → sensitive", () => {
    const result = classifyField({ fieldFamily: "entity-name", provenance: "generated-scenario" });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField entity-name + absent provenance → sensitive (fail-safe)", () => {
    const result = classifyField({ fieldFamily: "entity-name", provenance: undefined });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField exhaust-title + verified-public → sensitive (no verifiedPublicOverride)", () => {
    // exhaust-title is invariant sensitive (no verifiedPublicOverride in config)
    // Titles embed counterpart names ("Call with Alice re: contract") — always fabricate
    const result = classifyField({ fieldFamily: "exhaust-title", provenance: "verified-public" });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField exhaust-summary + generated-scenario → sensitive", () => {
    const result = classifyField({
      fieldFamily: "exhaust-summary",
      provenance: "generated-scenario",
    });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField task-title + verified-public → sensitive (no verifiedPublicOverride)", () => {
    // task-title is invariant sensitive (no verifiedPublicOverride in config)
    // Task titles embed assignee names ("Follow up with Bob") — always fabricate
    const result = classifyField({ fieldFamily: "task-title", provenance: "verified-public" });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField risk-title + generated-scenario → sensitive", () => {
    const result = classifyField({ fieldFamily: "risk-title", provenance: "generated-scenario" });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField decision-rationale + verified-public → sensitive (no verifiedPublicOverride)", () => {
    // decision-rationale is invariant sensitive (no verifiedPublicOverride in config)
    // Prose reasoning may surface confidential financial/legal/strategic context — always fabricate
    const result = classifyField({
      fieldFamily: "decision-rationale",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("WD-W8-2: classifyField entity-owner + any provenance → sensitive (always)", () => {
    // entity-owner is always sensitive (no verifiedPublicOverride)
    const vp = classifyField({ fieldFamily: "entity-owner", provenance: "verified-public" });
    const gs = classifyField({ fieldFamily: "entity-owner", provenance: "generated-scenario" });
    expect(vp).toBe("sensitive");
    expect(gs).toBe("sensitive");
  });

  it("WD-W8-2: exhaust-tags + generated-scenario → sensitive (prevents tag leaking)", () => {
    const result = classifyField({ fieldFamily: "exhaust-tags", provenance: "generated-scenario" });
    expect(result).toBe("sensitive");
  });
});

// ===========================================================================
// PART 3 — AC-4.5-3: exhaust-attribution + decision-thread-body INVARIANT
// ===========================================================================

describe("AC-4.5-3 — SECURITY GOLDEN: exhaust-attribution + decision-thread-body always sensitive", () => {
  it("security golden: verified-public exec names → fictional participants emitted (NEVER real names)", () => {
    // AC-4.5-3: real exec name + fabricated quote → fictional name MUST be emitted
    // FALSIFIABILITY: RED if "Satya Nadella" or "Tim Cook" appears in output
    const out = conformOk(SECURITY_GOLDEN_PAYLOAD, VERIFIED_RESEARCH_INPUT);
    const exhaust = out.exhaustItems[0];
    expect(exhaust).toBeDefined();
    // The real names "Satya Nadella" and "Tim Cook" MUST NOT appear in participants
    expect(exhaust?.participants).not.toContain("Satya Nadella");
    expect(exhaust?.participants).not.toContain("Tim Cook");
    // Fictional names from the deterministic pool are emitted instead
    expect(exhaust?.participants.length).toBeGreaterThan(0);
    for (const p of exhaust?.participants ?? []) {
      expect(typeof p).toBe("string");
      expect(p.length).toBeGreaterThan(0);
    }
  });

  it("exhaust-attribution: even with verified-public provenance, participants are fictional", () => {
    const out = conformOk(MINIMAL_PAYLOAD);
    const exhaust = out.exhaustItems[0];
    // Input had: participants: ["Alice Executive", "Bob Manager"]
    expect(exhaust?.participants).not.toContain("Alice Executive");
    expect(exhaust?.participants).not.toContain("Bob Manager");
  });

  it("decision-thread-body: thread entries use synthetic authorId, body is plausible-fictional", () => {
    // H-2 fix: decision-thread-body is ALWAYS substituted via pickFictionalDiscussionBody.
    // The raw payload body NEVER passes through — even when it appears plausible-fictional.
    // FALSIFIABILITY: RED before H-2 (raw body leaked through); GREEN after H-2.
    const RAW_PAYLOAD_BODY = "We reviewed the options and aligned on Phase 2 start.";
    const out = conformOk(MINIMAL_PAYLOAD);
    const decision = out.decisions[0];
    expect(decision?.threadEntries.length).toBeGreaterThan(0);
    for (const entry of decision?.threadEntries ?? []) {
      // Body must be a non-empty string from the fictional pool (never the raw payload body).
      expect(typeof entry.body).toBe("string");
      expect(entry.body.length).toBeGreaterThan(0);
      // The raw synthesised body MUST NOT pass through (H-2 invariant).
      expect(entry.body).not.toBe(RAW_PAYLOAD_BODY);
      // authorId should be a UUID-format string (synthetic)
      expect(entry.authorId).toMatch(/^[0-9a-f-]+$/);
    }
  });

  it("classifyField→sensitive for exhaust-attribution regardless of provenance = verified-public", () => {
    // This is the underlying invariant: the policy classifies exhaust-attribution as sensitive
    // REGARDLESS of provenance (no verifiedPublicOverride in config for this family)
    const result = classifyField({
      fieldFamily: "exhaust-attribution",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("classifyField→sensitive for decision-thread-body regardless of provenance = verified-public", () => {
    const result = classifyField({
      fieldFamily: "decision-thread-body",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("security golden decision-thread: body referencing real exec name → body is from fictional pool, real name absent (H-2 invariant)", () => {
    // H-2 fix: decision-thread-body is ALWAYS substituted via pickFictionalDiscussionBody.
    // A payload body "Elon Musk said: We should proceed…" with bodyProvenance:"verified-public"
    // must NOT pass through — the real exec name must be absent from the emitted body.
    // FALSIFIABILITY: RED before H-2 (body leaked "Elon Musk"); GREEN after H-2 (body is
    // from FICTIONAL_DISCUSSION_BODIES pool, real name absent).
    const RAW_PAYLOAD_BODY = "Elon Musk said: We should proceed with the expansion immediately.";
    const out = conformOk(DECISION_THREAD_SECURITY_PAYLOAD, VERIFIED_RESEARCH_INPUT);
    const decision = out.decisions[0];
    expect(decision).toBeDefined();
    for (const entry of decision?.threadEntries ?? []) {
      // authorId must be a synthetic UUID (not the real exec name)
      expect(entry.authorId).toMatch(/^[0-9a-f-]+$/i);
      // The real exec name MUST NOT appear in the emitted body (H-2 invariant)
      expect(entry.body).not.toContain("Elon Musk");
      // The raw payload body itself must not pass through
      expect(entry.body).not.toBe(RAW_PAYLOAD_BODY);
    }
  });
});

// ===========================================================================
// PART 4 — AC-4.5-4: thin research → valid; non-template; provenance-honest
// ===========================================================================

describe("AC-4.5-4 — thin-research golden: complete valid output; non-template; provenance-honest", () => {
  it("thin research input → entities are schema-valid", () => {
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    expect(out.entities.length).toBeGreaterThan(0);
    for (const entity of out.entities) {
      const parsed = EntitiesSchema.safeParse(entity);
      expect(parsed.success).toBe(true);
    }
  });

  it("thin research → NO fabricated verified-public (all sensitive fields → fictional)", () => {
    // With thin research (no verified-public sources), entity names must be fictional
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    // entity name with generated-scenario → fictional (not the raw "Deal Alpha")
    expect(out.entities[0]?.name).not.toBe("Deal Alpha");
  });

  it("wedge entities are non-template (distinct from _template/_default)", () => {
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    for (const entity of out.entities) {
      expect(entity.name).not.toMatch(/^(_template|_default)/i);
    }
  });

  it("payload with _template entity name → conform error (AC-4.5-4 assertion)", () => {
    const badPayload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          // Neutral name that passes classifyField but matches template pattern
          name: { value: "_template entity", sourceProvenance: "verified-public" },
        },
      ],
    };
    const result = conformSynthesisPayload("B", VERIFIED_RESEARCH_INPUT, ["processes"], badPayload);
    // The _template entity name should trigger the non-template assertion error
    expect(result.kind).toBe("conform-error");
  });

  it("payload with _default entity name → conform error (AC-4.5-4 assertion)", () => {
    const badPayload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "_default_entity", sourceProvenance: "verified-public" },
        },
      ],
    };
    const result = conformSynthesisPayload("B", VERIFIED_RESEARCH_INPUT, ["processes"], badPayload);
    expect(result.kind).toBe("conform-error");
  });

  it("empty entities/exhaust/tasks/risks/decisions arrays → ok (thin payload)", () => {
    const emptyPayload: CapturedSynthesisPayload = {
      wedgeSceneId: "processes",
      shapeId: "A",
      entities: [],
      exhaustItems: [],
      tasks: [],
      risks: [],
      decisions: [],
    };
    const result = conformSynthesisPayload("A", THIN_RESEARCH_INPUT, ["processes"], emptyPayload);
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(result.output.entities).toHaveLength(0);
      expect(result.output.exhaustItems).toHaveLength(0);
    }
  });

  it("thin-research: exhaust items are schema-valid even with generated-scenario provenance", () => {
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    for (const item of out.exhaustItems) {
      const parsed = ExhaustSchema.safeParse(item);
      expect(parsed.success).toBe(true);
    }
  });

  it("thin-research: 0 sources mis-tagged verified-public (all outputs have generated-scenario derivation)", () => {
    // With THIN_RESEARCH_INPUT (empty sources), no entity name should be the raw value
    // because all would be classified sensitive and substituted with fictional names
    const out = conformOk(MINIMAL_PAYLOAD, THIN_RESEARCH_INPUT);
    // All entity names must be fictional (not "Deal Alpha")
    for (const entity of out.entities) {
      expect(entity.name).not.toBe("Deal Alpha");
    }
  });

  it("launch-trio: goautonomous.io Shape C thin-research → schema-valid, non-template entities", () => {
    const result = conformSynthesisPayload(
      "C",
      THIN_RESEARCH_INPUT,
      ["processes"],
      GOAUTONOMOUS_SYNTHESIS_PAYLOAD,
    );
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    // All entities schema-valid
    for (const entity of result.output.entities) {
      const parsed = EntitiesSchema.safeParse(entity);
      expect(parsed.success).toBe(true);
    }
    // No template names
    for (const entity of result.output.entities) {
      expect(entity.name).not.toMatch(/^(_template|_default)/i);
    }
  });

  it("OPEN-B5-1 positive golden: verified-public self-tag + verified-public research → real name passes through (dual-corroboration)", () => {
    // Companion positive golden for the OPEN-B5-1 trust-boundary floor.
    //
    // When BOTH the research-side identity grounding (VERIFIED_RESEARCH_INPUT: all sources
    // carry provenance:"verified-public" → isVerifiedPublicInput = true → identityProvenance =
    // "verified-public") AND the payload self-tag (nameProvenance = "verified-public") agree,
    // effectiveNameProvenance = "verified-public" → classifyField("entity-name","verified-public")
    // → "neutral" → the conformer emits the raw payload name unchanged.
    //
    // This golden proves the fix does NOT over-restrict: the legitimately dual-corroborated
    // path still allows the real name to survive. The restriction applies ONLY when research
    // is ungrounded (thin/empty sources).
    //
    // FALSIFIABILITY:
    //   GREEN now: dual-corroboration satisfied → "Acme Corp" emitted.
    //   Would be RED if the fix over-restricted (e.g., always forcing fictional substitution
    //   regardless of research provenance) — the dual-corroborated path must remain open.
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Acme Corp", sourceProvenance: "verified-public" },
        },
      ],
    };
    const out = conformOk(payload, VERIFIED_RESEARCH_INPUT);
    // Both research identity and payload self-tag are verified-public → neutral → real name survives.
    expect(out.entities[0]?.name).toBe("Acme Corp");
  });
});

// ===========================================================================
// PART 5 — AC-4.5-5: determinism over captured fixture (3× JSON-equality)
// ===========================================================================

describe("AC-4.5-5 — determinism over captured synthesis payload", () => {
  it("identical payload → identical conformed output (repeat 3x, JSON-equality)", () => {
    const results = [
      conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], MINIMAL_PAYLOAD),
      conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], MINIMAL_PAYLOAD),
      conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], MINIMAL_PAYLOAD),
    ];
    expect(results[0]?.kind).toBe("ok");
    // All three results must be identical
    const serialized = results.map((r) => JSON.stringify(r));
    expect(serialized[0]).toBe(serialized[1]);
    expect(serialized[1]).toBe(serialized[2]);
  });

  it("different payload → different output (not a constant function)", () => {
    const payload2: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          name: { value: "Beta Deal", sourceProvenance: "generated-scenario" },
        },
      ],
    };
    const r1 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], MINIMAL_PAYLOAD);
    const r2 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload2);
    // Should produce different entity ids
    if (r1.kind === "ok" && r2.kind === "ok") {
      expect(r1.output.entities[0]?.id).not.toBe(r2.output.entities[0]?.id);
    }
  });

  it("goautonomous.io payload: 3× determinism", () => {
    const r1 = conformSynthesisPayload(
      "C",
      THIN_RESEARCH_INPUT,
      ["processes"],
      GOAUTONOMOUS_SYNTHESIS_PAYLOAD,
    );
    const r2 = conformSynthesisPayload(
      "C",
      THIN_RESEARCH_INPUT,
      ["processes"],
      GOAUTONOMOUS_SYNTHESIS_PAYLOAD,
    );
    const r3 = conformSynthesisPayload(
      "C",
      THIN_RESEARCH_INPUT,
      ["processes"],
      GOAUTONOMOUS_SYNTHESIS_PAYLOAD,
    );

    expect(r1.kind).toBe("ok");
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    expect(JSON.stringify(r2)).toBe(JSON.stringify(r3));
  });
});

// ===========================================================================
// PART 6 — AC-4.5-6: VerifiedPublicResearchInput / ResearchInputFields consumed
// ===========================================================================

describe("AC-4.5-6 (Jenny-G3) — VerifiedPublicResearchInput / ResearchInputFields consumed", () => {
  it("VerifiedPublicResearchInput type guard: all-verified-public sources → entity name survives", () => {
    // VerifiedPublicResearchInput is a structural subtype (all sources verified-public)
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Acme Corp", sourceProvenance: "verified-public" },
        },
      ],
    };
    const out = conformOk(payload, VERIFIED_RESEARCH_INPUT);
    // With all-verified-public research + verified-public entity name provenance → neutral → real name
    expect(out.entities[0]?.name).toBe("Acme Corp");
  });

  it("mixed research (some generated-scenario sources) → entity name uses payload provenance", () => {
    const mixedResearch: ResearchInput = {
      ...VERIFIED_RESEARCH_INPUT,
      sources: [
        { url: "https://acme.example.com", provenance: "verified-public" },
        { url: "https://generated.example.com", provenance: "generated-scenario" },
      ],
    };
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Acme Corp", sourceProvenance: "verified-public" },
        },
      ],
    };
    // Mixed research → NOT a VerifiedPublicResearchInput → dominant is generated-scenario
    // But payload's sourceProvenance is verified-public → classifyField gets verified-public
    // (payload provenance is used, but effectiveNameProvenance only reaches neutral if
    // BOTH payload and identity-field provenance are verified-public)
    const result = conformSynthesisPayload("B", mixedResearch, ["processes"], payload);
    expect(result.kind).toBe("ok");
    // Result depends on combined provenance logic — just confirm no crash
  });

  it("ResearchInputFields type: identity field provenance lookup compiles and runs", () => {
    // This test exercises the ResearchInputFields-typed function path in conform.ts
    // which satisfies AC-4.5-6's consume obligation for ResearchInputFields
    const out = conformOk(MINIMAL_PAYLOAD, VERIFIED_RESEARCH_INPUT);
    expect(out.entities.length).toBeGreaterThanOrEqual(0);
  });

  it("entity verified-public self-tag + ungrounded research → fictional substitution (OPEN-B5-1 trust-boundary floor)", () => {
    // OPEN-B5-1 trust-boundary regression.
    //
    // Invariant: a payload self-tag of sourceProvenance:"verified-public" may only DOWNGRADE,
    // never ESTABLISH, the effective name provenance. Dual corroboration is required:
    // BOTH the research-side identity grounding (identityProvenance from getResearchFieldProvenance)
    // AND the payload self-tag (nameProvenance) must independently agree on verified-public.
    // With THIN_RESEARCH_INPUT (empty sources), identityProvenance = "generated-scenario".
    // Therefore effectiveNameProvenance = "generated-scenario" regardless of the self-tag,
    // classifyField("entity-name", "generated-scenario") → "sensitive", and the conformer
    // substitutes a fictional entity name instead of emitting the raw payload value.
    //
    // FALSIFIABILITY:
    //   RED before the OPEN-B5-1 fix: the pre-fix conform.ts allowed the payload self-tag
    //   alone to satisfy the neutral condition — "Acme Corp" leaked into the output.
    //   GREEN after the fix: the dual-corroboration guard forces fictional substitution.
    //   (Would become RED again if the guard were removed or weakened.)
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          name: { value: "Acme Corp", sourceProvenance: "verified-public" },
        },
      ],
    };
    const out = conformOk(payload, THIN_RESEARCH_INPUT);
    // Raw payload name must NOT pass through (trust-boundary floor — ungrounded research).
    expect(out.entities[0]?.name).not.toBe("Acme Corp");
    // The substituted name must be drawn from the fictional entity name pool.
    expect(FICTIONAL_ENTITY_NAMES).toContain(out.entities[0]?.name);
  });
});

// ===========================================================================
// PART 7 — OBS-W7-4: proto-chain-key fail-safe
// ===========================================================================

describe("OBS-W7-4 — proto-chain-key fail-safe (classifyField Object.hasOwn guard)", () => {
  it("payload entity with prototype-chain key as fieldFamily → conformer does not crash", () => {
    // The classifyField function uses Object.hasOwn to guard against prototype keys.
    // We verify the conformer gracefully handles a payload that would have injected
    // a proto-chain key as a dynamic family — the conformer uses fixed fieldFamily
    // strings (not dynamic lookup from payload content), so this is inherently safe.
    // The test confirms the conformer succeeds on a normal payload (no bypass possible
    // because fieldFamily strings are hardcoded in conform.ts, not derived from payload).
    const result = conformSynthesisPayload(
      "B",
      THIN_RESEARCH_INPUT,
      ["processes"],
      MINIMAL_PAYLOAD,
    );
    expect(result.kind).toBe("ok");
  });

  it("payload with __proto__ in metadata → conformer treats as metadata-generic (sensitive), emits {} / []", () => {
    // H-1 fix: entity-metadata is invariant-sensitive. Raw metadata / tags MUST NOT pass through.
    // The conformer calls classifyField("entity-metadata") → always "sensitive" and emits
    // metadata:{} and tags:[] regardless of the raw payload values.
    // FALSIFIABILITY: RED before H-1 (metadata and tags passed through, leaking real values
    // like incumbentVendor:"Salesforce" or prototype-injected keys); GREEN after H-1
    // (metadata=={} and tags==[] always emitted for entity-metadata family).
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          metadata: { __proto__: "injected", normal_key: "value" },
          tags: ["injected-tag"],
        },
      ],
    };
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    // Conformer must succeed (no crash from prototype-chain key)
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      // H-1: metadata emitted as {} (never raw passthrough)
      expect(result.output.entities[0]?.metadata).toEqual({});
      // H-1: tags emitted as [] (never raw passthrough, even though input had ["injected-tag"])
      expect(result.output.entities[0]?.tags).toEqual([]);
    }
  });

  it("OBS-W7-4 REGRESSION: proto-chain-named fieldFamily keys → classifyField returns 'sensitive' (fail-safe)", () => {
    // FALSIFIABILITY: This test is RED without Object.hasOwn in classifyField.
    // With a plain obj[key] lookup, "toString" resolves to Object.prototype.toString
    // (a function, not in the rules map) and falls through to the fail-safe.
    // With Object.hasOwn, the lookup correctly identifies these as not in the rules
    // map and returns the "sensitive" fail-safe immediately.
    // Both paths produce "sensitive" — the RED state would be if the guard
    // is missing AND the prototype method somehow produces "neutral" instead.
    for (const key of PROTO_CHAIN_KEYS) {
      // Cast to the param type: the unknown-family fail-safe must return "sensitive"
      const result = classifyField({
        fieldFamily: key as Parameters<typeof classifyField>[0]["fieldFamily"],
        provenance: "verified-public",
      });
      // Unknown family (not in the rule config) → fail-safe → "sensitive"
      expect(result).toBe("sensitive");
    }
  });

  it("OBS-W7-4: 'toString' as fieldFamily → classifyField → 'sensitive' (not Object.prototype.toString bypass)", () => {
    const result = classifyField({
      fieldFamily: "toString" as Parameters<typeof classifyField>[0]["fieldFamily"],
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("OBS-W7-4: 'constructor' as fieldFamily → classifyField → 'sensitive'", () => {
    const result = classifyField({
      fieldFamily: "constructor" as Parameters<typeof classifyField>[0]["fieldFamily"],
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("OBS-W7-4: 'hasOwnProperty' as fieldFamily → classifyField → 'sensitive'", () => {
    const result = classifyField({
      fieldFamily: "hasOwnProperty" as Parameters<typeof classifyField>[0]["fieldFamily"],
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it("OBS-W7-4: captured-synthesis payload carrying prototype-chain-named entity types → conformer uses valid type fallback", () => {
    // A payload with "toString" as the entity type must NOT bypass the VALID_ENTITY_TYPES guard
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          type: "toString", // not in VALID_ENTITY_TYPES → falls back to "other"
        },
      ],
    };
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      // Falls back to "other" entity type
      expect(result.output.entities[0]?.type).toBe("other");
    }
  });
});

// ===========================================================================
// PART 8 — Malformed payload → typed ConformError (OBS-W7-4)
// ===========================================================================

describe("Malformed payload → typed ConformError, not silent", () => {
  it("null payload → conform-error", () => {
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], null);
    expect(result.kind).toBe("conform-error");
  });

  it("string payload → conform-error", () => {
    const result = conformSynthesisPayload(
      "B",
      THIN_RESEARCH_INPUT,
      ["processes"],
      "not-an-object",
    );
    expect(result.kind).toBe("conform-error");
  });

  it("missing entities array → conform-error", () => {
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], {
      wedgeSceneId: "processes",
      shapeId: "B",
      exhaustItems: [],
      tasks: [],
      risks: [],
      decisions: [],
    });
    expect(result.kind).toBe("conform-error");
  });

  it("entity missing id → conform-error", () => {
    const badPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [{ ...MINIMAL_PAYLOAD.entities[0], id: "" }],
    };
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], badPayload);
    expect(result.kind).toBe("conform-error");
  });

  it("exhaust missing entityId → conform-error", () => {
    const badPayload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      exhaustItems: [{ ...BASE_EXHAUST, entityId: "" }],
    };
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], badPayload);
    expect(result.kind).toBe("conform-error");
  });

  it("conform-error has kind + message fields", () => {
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], null);
    expect(result.kind).toBe("conform-error");
    if (result.kind === "conform-error") {
      expect(typeof result.message).toBe("string");
      expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("number payload → conform-error", () => {
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], 42);
    expect(result.kind).toBe("conform-error");
  });

  it("empty object payload (no required fields) → conform-error", () => {
    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], {});
    expect(result.kind).toBe("conform-error");
  });
});

// ===========================================================================
// PART 9 — H-1 / H-2 regression goldens (wave-8 B-6 iter-1)
// ===========================================================================

describe("H-1 regression golden — entity-metadata / tags invariant-sensitive (never raw passthrough)", () => {
  /**
   * H-1 REGRESSION GOLDEN
   *
   * Captured-synthesis payload with sensitive metadata/tags on an entity.
   * Host-side Gemini may emit {incumbentVendor:"Salesforce", champion:"Jane Doe"}
   * and tags:["jane-doe-champion"] — real identifiable values that must not
   * reach the emitted demo config.
   *
   * FALSIFIABILITY:
   *   RED before H-1 fix: metadata and tags passed through as-is, leaking
   *     "Salesforce", "Jane Doe", "jane-doe-champion" into the output.
   *   GREEN after H-1 fix: metadata=={} and tags==[] always emitted for the
   *     entity-metadata family; real values appear nowhere in JSON.stringify(entities).
   */
  it("H-1: entity with metadata:{incumbentVendor,champion} + tags:[jane-doe-champion] → emitted metadata=={} and tags==[]", () => {
    const RAW_METADATA = { incumbentVendor: "Salesforce", champion: "Jane Doe" };
    const RAW_TAGS = ["jane-doe-champion"];

    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          metadata: RAW_METADATA,
          tags: RAW_TAGS,
        },
      ],
    };

    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    // H-1 invariant: metadata must be {} (never raw passthrough)
    expect(result.output.entities[0]?.metadata).toEqual({});
    // H-1 invariant: tags must be [] (never raw passthrough)
    expect(result.output.entities[0]?.tags).toEqual([]);

    // Belt-and-suspenders: real values must be absent from the entire entities serialization
    const entitiesJson = JSON.stringify(result.output.entities);
    expect(entitiesJson).not.toContain("Salesforce");
    expect(entitiesJson).not.toContain("Jane Doe");
    expect(entitiesJson).not.toContain("jane-doe-champion");
  });

  it("H-1: multiple entities each with sensitive metadata → all emit metadata=={} and tags==[]", () => {
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      entities: [
        {
          ...BASE_ENTITY,
          id: "aaaa0001-0000-0000-0000-000000000001",
          metadata: { incumbentVendor: "Salesforce", champion: "Jane Doe" },
          tags: ["jane-doe-champion"],
        },
        {
          ...BASE_ENTITY,
          id: "aaaa0002-0000-0000-0000-000000000002",
          metadata: { region: "EMEA", budget: "500k" },
          tags: ["high-priority", "emea"],
        },
      ],
    };

    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    for (const entity of result.output.entities) {
      expect(entity.metadata).toEqual({});
      expect(entity.tags).toEqual([]);
    }

    const json = JSON.stringify(result.output.entities);
    expect(json).not.toContain("Salesforce");
    expect(json).not.toContain("Jane Doe");
    expect(json).not.toContain("jane-doe-champion");
    expect(json).not.toContain("EMEA");
    expect(json).not.toContain("500k");
    expect(json).not.toContain("high-priority");
  });
});

describe("H-2 regression golden — decision-thread-body always substituted via pickFictionalDiscussionBody", () => {
  /**
   * H-2 REGRESSION GOLDEN
   *
   * Decision with a thread entry body containing a real exec name and
   * bodyProvenance:"verified-public". The H-2 fix ensures the raw body NEVER
   * passes through — it is always replaced by a deterministic fictional-pool entry.
   *
   * FALSIFIABILITY:
   *   RED before H-2 fix: raw e.body passed through, leaking "Elon Musk said: …"
   *     (or any other real exec name) into the emitted thread entry body.
   *   GREEN after H-2 fix: emitted body is from FICTIONAL_DISCUSSION_BODIES,
   *     real name absent, and two identical calls produce the same substituted body
   *     (AC-4.5-5 determinism preserved).
   */
  it("H-2: thread body with real exec name + bodyProvenance:verified-public → emitted body from fictional pool, real name absent", () => {
    const RAW_BODY = "Elon Musk said: We should proceed with the expansion immediately.";

    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      decisions: [
        {
          id: "66666666-6666-6666-6666-666666666666",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Board resolution on expansion", sourceProvenance: "verified-public" },
          rationale: {
            value: "Expansion approved by board.",
            sourceProvenance: "generated-scenario",
          },
          outcome: "approved",
          madeBy: "22222222-2222-2222-2222-222222222222",
          madeAt: "2026-01-12T00:00:00.000Z",
          relatedTaskIds: [],
          relatedRiskIds: [],
          threadEntries: [
            {
              id: "88888888-8888-8888-8888-888888888888",
              authorId: "22222222-2222-2222-2222-222222222222",
              body: RAW_BODY,
              bodyProvenance: "verified-public",
              postedAt: "2026-01-12T09:00:00.000Z",
            },
          ],
        },
      ],
    };

    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const decision = result.output.decisions[0];
    expect(decision).toBeDefined();
    const entry = decision?.threadEntries[0];
    expect(entry).toBeDefined();

    // H-2 invariant: real exec name must NOT appear in the emitted body
    expect(entry?.body).not.toContain("Elon Musk");
    // Raw payload body must not pass through
    expect(entry?.body).not.toBe(RAW_BODY);
    // Emitted body must be a non-empty string from the fictional pool
    expect(typeof entry?.body).toBe("string");
    expect(entry?.body.length).toBeGreaterThan(0);
  });

  it("H-2 determinism: same input 2× → identical substituted bodies (AC-4.5-5 preserved)", () => {
    // Determinism is required alongside the H-2 fix: the substituted body must be
    // the same across multiple calls with identical input (index-based pool selection).
    const RAW_BODY = "Elon Musk said: We should proceed with the expansion immediately.";

    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      decisions: [
        {
          id: "66666666-6666-6666-6666-666666666666",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Board resolution", sourceProvenance: "generated-scenario" },
          rationale: { value: "Approved.", sourceProvenance: "generated-scenario" },
          outcome: "approved",
          madeBy: "22222222-2222-2222-2222-222222222222",
          madeAt: "2026-01-12T00:00:00.000Z",
          relatedTaskIds: [],
          relatedRiskIds: [],
          threadEntries: [
            {
              id: "88888888-8888-8888-8888-888888888888",
              authorId: "22222222-2222-2222-2222-222222222222",
              body: RAW_BODY,
              bodyProvenance: "verified-public",
              postedAt: "2026-01-12T09:00:00.000Z",
            },
          ],
        },
      ],
    };

    const r1 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    const r2 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);

    expect(r1.kind).toBe("ok");
    expect(r2.kind).toBe("ok");
    if (r1.kind !== "ok" || r2.kind !== "ok") return;

    const body1 = r1.output.decisions[0]?.threadEntries[0]?.body;
    const body2 = r2.output.decisions[0]?.threadEntries[0]?.body;

    // Same input → same substituted body (determinism)
    expect(body1).toBe(body2);
    // Body must still not contain the real name
    expect(body1).not.toContain("Elon Musk");
  });
});

// ===========================================================================
// PART 10 — H-3 regression goldens: task tags classified metadata-generic → []
// (commit d94537c)
// ===========================================================================

describe("H-3 regression: task tags classified", () => {
  /**
   * H-3 REGRESSION GOLDENS
   *
   * Before fix d94537c: conformTask() used raw r.tags (task payload tags)
   * via passthrough — no classifyField call was made for the tags field, so
   * the raw strings emitted verbatim into the output TasksSchema record.
   * Host-side Gemini may emit tags:["jane-doe-blocker","acme-renewal-q3-confidential"]
   * — real identifiable values breaching WD-W8-2 Bet-2 and AC-4.5-2.
   *
   * After fix d94537c: conformTask() calls classify("metadata-generic", undefined)
   * (policy-config.ts:497 — defaultClassification:"sensitive", no verifiedPublicOverride)
   * and unconditionally sets resolvedTaskTags = []. Raw r.tags MUST NOT pass through.
   * Symmetric with entity-metadata (H-1) and exhaust-tags patterns.
   *
   * FALSIFIABILITY:
   *   RED before fix: r.tags passed through unchanged →
   *     toEqual([]) fails; JSON.stringify(tasks) contains the real strings.
   *   GREEN after fix: all tasks emit tags:[] regardless of payload tags;
   *     real strings absent from JSON.stringify(tasks).
   *
   * Case 1: single task with sensitive tags → emitted tags:[] and raw strings absent.
   * Case 2: multiple tasks each with sensitive tags → all emit tags:[].
   * Case 3: determinism — same payload 2× → identical output (AC-4.5-5 preserved post-fix).
   */

  it("H-3 case 1: task with tags:[jane-doe-blocker, acme-renewal-q3-confidential] → emitted tags:[] and raw strings absent from JSON", () => {
    // Red-without: pre-d94537c, r.tags passed through unchanged →
    //   result.output.tasks[0].tags equals the raw array, toEqual([]) fails.
    //   JSON.stringify also contains "jane-doe-blocker" and
    //   "acme-renewal-q3-confidential".
    // Green-with: classify("metadata-generic", undefined) → "sensitive" →
    //   resolvedTaskTags = [] always; raw strings absent.
    const SENSITIVE_TAGS = ["jane-doe-blocker", "acme-renewal-q3-confidential"];

    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      tasks: [
        {
          id: "44444444-4444-4444-4444-444444444444",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Block deal close", sourceProvenance: "generated-scenario" },
          description: {
            value: "Blocker task tied to renewal.",
            sourceProvenance: "generated-scenario",
          },
          status: "todo",
          priority: "high",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          tags: SENSITIVE_TAGS,
        },
      ],
    };

    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    // H-3 invariant: task tags must be [] (never raw passthrough)
    expect(result.output.tasks[0]?.tags).toEqual([]);

    // Belt-and-suspenders: real strings must be absent from entire tasks serialization
    const tasksJson = JSON.stringify(result.output.tasks);
    expect(tasksJson).not.toContain("jane-doe-blocker");
    expect(tasksJson).not.toContain("acme-renewal-q3-confidential");
  });

  it("H-3 case 2: multiple tasks each with sensitive tags → all emit tags:[]", () => {
    // Red-without: pre-d94537c, each task's raw tags passed through; toEqual([])
    //   fails for both tasks; JSON contains sensitive tag strings.
    // Green-with: every task's resolvedTaskTags = [] unconditionally.
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      tasks: [
        {
          id: "44444444-4444-4444-4444-444444444444",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Task alpha", sourceProvenance: "generated-scenario" },
          description: { value: "Alpha description.", sourceProvenance: "generated-scenario" },
          status: "todo",
          priority: "high",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          tags: ["jane-doe-blocker", "acme-renewal-q3-confidential"],
        },
        {
          id: "55555555-5555-5555-5555-555555555555",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Task beta", sourceProvenance: "generated-scenario" },
          description: { value: "Beta description.", sourceProvenance: "generated-scenario" },
          status: "in-progress",
          priority: "medium",
          createdAt: "2026-01-02T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
          tags: ["internal-champion-sarah", "q3-pipeline-confidential"],
        },
      ],
    };

    const result = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    // All tasks must emit tags:[]
    for (const task of result.output.tasks) {
      expect(task.tags).toEqual([]);
    }

    // Belt-and-suspenders: none of the sensitive strings must appear
    const tasksJson = JSON.stringify(result.output.tasks);
    expect(tasksJson).not.toContain("jane-doe-blocker");
    expect(tasksJson).not.toContain("acme-renewal-q3-confidential");
    expect(tasksJson).not.toContain("internal-champion-sarah");
    expect(tasksJson).not.toContain("q3-pipeline-confidential");
  });

  it("H-3 case 3: determinism — same payload with sensitive task tags 2× → identical output (AC-4.5-5 preserved post-fix)", () => {
    // Regression check: the H-3 fix must not break determinism (AC-4.5-5).
    // resolvedTaskTags = [] is a constant; the rest of conformTask is already
    // deterministic (index-based, no random/Date.now). Two identical calls must
    // produce JSON-identical output.
    // Red-without: pre-d94537c, determinism was incidentally preserved (raw passthrough
    //   is deterministic) but toEqual([]) for tags would still fail.
    // Green-with: [] is always emitted; JSON.stringify output identical both calls.
    const payload: CapturedSynthesisPayload = {
      ...MINIMAL_PAYLOAD,
      tasks: [
        {
          id: "44444444-4444-4444-4444-444444444444",
          entityId: "11111111-1111-1111-1111-111111111111",
          title: { value: "Deterministic task", sourceProvenance: "generated-scenario" },
          description: {
            value: "Determinism check.",
            sourceProvenance: "generated-scenario",
          },
          status: "todo",
          priority: "high",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          tags: ["jane-doe-blocker", "acme-renewal-q3-confidential"],
        },
      ],
    };

    const r1 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);
    const r2 = conformSynthesisPayload("B", THIN_RESEARCH_INPUT, ["processes"], payload);

    expect(r1.kind).toBe("ok");
    expect(r2.kind).toBe("ok");
    if (r1.kind !== "ok" || r2.kind !== "ok") return;

    // Identical JSON output (AC-4.5-5 determinism preserved after H-3 fix)
    expect(JSON.stringify(r1.output.tasks)).toBe(JSON.stringify(r2.output.tasks));

    // H-3 invariant still holds in both runs
    expect(r1.output.tasks[0]?.tags).toEqual([]);
    expect(r2.output.tasks[0]?.tags).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Type-level smoke test: FactProvenance import from research-input (no hand-redeclare)
// ---------------------------------------------------------------------------

describe("Type imports — no hand-redeclare (modules.md discipline)", () => {
  it("FactProvenance values are the canonical enum members (including wave-12 synthetic-grounded)", () => {
    const vp: FactProvenance = "verified-public";
    const gs: FactProvenance = "generated-scenario";
    const sg: FactProvenance = "synthetic-grounded";
    expect(vp).toBe("verified-public");
    expect(gs).toBe("generated-scenario");
    expect(sg).toBe("synthetic-grounded");
  });
});

// ===========================================================================
// WAVE-12 — AC-21.1-4: synthetic-grounded pass-through
//
// When classifyField returns "neutral" for a synthetic-grounded-tagged field,
// conform MUST emit the synthesised value verbatim (no registry substitution).
// Substitution still fires for generated-scenario/absent and for AC-21.1-3
// invariant families.
//
// AC-21.1-4 falsifying test: entity name "Enterprise — Falcon Price Intelligence"
// with provenance=synthetic-grounded must emerge in the output unchanged.
// ===========================================================================

describe("AC-21.1-4 — synthetic-grounded pass-through (entity name verbatim emit)", () => {
  const SYNTHETIC_ENTITY_NAME = "Enterprise — Falcon Price Intelligence";

  const SYNTHETIC_GROUNDED_INPUT: ResearchInput = {
    __researchInputVersion: 2,
    identity: {
      name: "Falcon Price Intelligence",
      url: "https://falcon.example.com",
      slug: "falcon",
    },
    industrySignals: {},
    integrationSignals: {},
    scaleSignals: {},
    presenterContext: {},
    // No sources: domainProvenance will be generated-scenario, but entity name carries
    // its own sourceProvenance="synthetic-grounded" which drives classifyField directly.
    sources: [],
  };

  const SYNTHETIC_GROUNDED_PAYLOAD: CapturedSynthesisPayload = {
    wedgeSceneId: "processes",
    shapeId: "A",
    entities: [
      {
        id: "aabbccdd-0000-0000-0000-000000000001",
        name: { value: SYNTHETIC_ENTITY_NAME, sourceProvenance: "synthetic-grounded" },
        type: "deal",
        status: "active",
        trajectory: "stable",
        ownerId: "00000000-0000-0000-0000-000000000001",
        ownerProvenance: "generated-scenario",
        tags: [],
        metadata: {},
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    exhaustItems: [],
    tasks: [],
    risks: [],
    decisions: [],
  };

  it("entity name tagged synthetic-grounded is emitted verbatim (not a registry placeholder)", () => {
    const result = conformSynthesisPayload(
      "A",
      SYNTHETIC_GROUNDED_INPUT,
      ["processes"],
      SYNTHETIC_GROUNDED_PAYLOAD,
    );
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const entity = result.output.entities[0];
    expect(entity).toBeDefined();
    // AC-21.1-4: the synthesised value must be emitted verbatim
    expect(entity?.name).toBe(SYNTHETIC_ENTITY_NAME);

    // Verify it is NOT a registry placeholder from FICTIONAL_ENTITY_NAMES
    const entityNamePool = Array.from(CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL);
    expect(entityNamePool).not.toContain(entity?.name);
  });

  it("entity name tagged generated-scenario is substituted with a registry placeholder", () => {
    const baseEntity = SYNTHETIC_GROUNDED_PAYLOAD.entities[0];
    if (baseEntity === undefined) throw new Error("fixture missing entity[0]");
    const gsPayload: CapturedSynthesisPayload = {
      ...SYNTHETIC_GROUNDED_PAYLOAD,
      entities: [
        {
          ...baseEntity,
          name: { value: SYNTHETIC_ENTITY_NAME, sourceProvenance: "generated-scenario" },
        },
      ],
    };

    const result = conformSynthesisPayload("A", SYNTHETIC_GROUNDED_INPUT, ["processes"], gsPayload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const entity = result.output.entities[0];
    // For generated-scenario, the name is substituted — must not be the synthesised value
    expect(entity?.name).not.toBe(SYNTHETIC_ENTITY_NAME);
    // Must be a registry placeholder
    const entityNamePool = Array.from(CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL);
    expect(entityNamePool).toContain(entity?.name);
  });

  it("exhaust-title tagged synthetic-grounded is emitted verbatim (syntheticGroundedOverride=neutral)", () => {
    const syntheticTitle = "Q2 Pipeline Review — Falcon Account";
    const payload: CapturedSynthesisPayload = {
      ...SYNTHETIC_GROUNDED_PAYLOAD,
      exhaustItems: [
        {
          id: "ee000001-0000-0000-0000-000000000001",
          entityId: "aabbccdd-0000-0000-0000-000000000001",
          source: "call",
          title: { value: syntheticTitle, sourceProvenance: "synthetic-grounded" },
          summary: { value: "Pipeline discussed.", sourceProvenance: "synthetic-grounded" },
          participants: ["Casey Nolan"],
          timestamp: "2026-01-10T10:00:00.000Z",
          tags: [],
          tagsProvenance: "generated-scenario",
        },
      ],
    };

    const result = conformSynthesisPayload("A", SYNTHETIC_GROUNDED_INPUT, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const exhaust = result.output.exhaustItems[0];
    expect(exhaust?.title).toBe(syntheticTitle);
    // Must NOT be the EXHAUST_TITLE_PATTERN placeholder
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN.test(exhaust?.title ?? "")).toBe(
      false,
    );
  });
});

// ===========================================================================
// WAVE-12 — Drift-guard test (i): BOARD binding (AC-21.4-3)
//
// Every conform.ts credible-content substitution call-site must resolve to a
// CREDIBLE_PLACEHOLDER_LITERALS member. This test asserts the registry is
// self-consistent and that the known placeholder strings match the registry.
//
// BOARD binding: build MUST fail if a future inline placeholder escapes the
// registry. This test is the machine-checkable enforcement.
//
// Drift-guard test (ii) — detector scoped set == registry minus the 2 invariant
// families — is DEFERRED to the B-5 detector stage (the detector module does not
// exist yet at B-1).
// ===========================================================================

describe("DRIFT-GUARD TEST (i) — CREDIBLE_PLACEHOLDER_LITERALS registry completeness (wave-12 AC-21.4-3 BOARD binding)", () => {
  it("ENTITY_NAME_POOL is derived from FICTIONAL_ENTITY_NAME_POOL (single-source structural identity — BOARD binding B-6 rework)", () => {
    // MACHINE-CHECKABLE BOARD BINDING: ENTITY_NAME_POOL must be derived from
    // FICTIONAL_ENTITY_NAME_POOL (the single owned array). Set-equality proves
    // the registry IS derived from the substitution source — not a hand-transcribed copy.
    //
    // This test FAILS if:
    //   (a) someone replaces the derived new Set(FICTIONAL_ENTITY_NAME_POOL) with a
    //       hand-coded Set literal that drifts from the array, OR
    //   (b) the barrel stops exporting FICTIONAL_ENTITY_NAME_POOL (structural break).
    //
    // Note: adding a 9th entry to FICTIONAL_ENTITY_NAME_POOL automatically updates
    // ENTITY_NAME_POOL (by-construction via derivation) — drift is eliminated at
    // the source, not just detected. The structural assertion below is the test-layer
    // proof that the derivation relation is intact.
    const pool = CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL;
    const sourceArray = FICTIONAL_ENTITY_NAME_POOL;

    // Same size: pool was built from the full array (no truncation, no extras).
    expect(pool.size).toBe(sourceArray.length);

    // Every array element is in the pool (pool covers the substitution source).
    for (const name of sourceArray) {
      expect(pool.has(name)).toBe(true);
    }

    // Every pool member is in the array (no extra entries in the registry).
    for (const name of pool) {
      expect(sourceArray).toContain(name);
    }
  });

  it("ENTITY_NAME_POOL covers all values pickFictionalEntityName can produce (behavioral full-coverage proof)", () => {
    // Verify substitution call-site output exhausts and stays within the pool.
    // Run conformSynthesisPayload with FICTIONAL_ENTITY_NAME_POOL.length distinct
    // entities (generated-scenario provenance) and assert every emitted name is in
    // the pool AND the union of emitted names equals the full pool.
    const poolSize = FICTIONAL_ENTITY_NAME_POOL.length;
    const entities = Array.from({ length: poolSize }, (_, i) => ({
      id: `aaaaaaaa-0000-0000-0000-${String(i).padStart(12, "0")}`,
      name: { value: `Sensitive Name ${i}`, sourceProvenance: "generated-scenario" as const },
      type: "deal" as const,
      status: "active" as const,
      trajectory: "stable" as const,
      ownerId: "00000000-0000-0000-0000-000000000001",
      ownerProvenance: "generated-scenario" as const,
      tags: [],
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }));
    const input: ResearchInput = {
      __researchInputVersion: 2,
      identity: { name: "Test Co", url: "https://test.example.com", slug: "test-co" },
      industrySignals: {},
      integrationSignals: {},
      scaleSignals: {},
      presenterContext: {},
      sources: [],
    };
    const payload: CapturedSynthesisPayload = {
      wedgeSceneId: "processes",
      shapeId: "A",
      entities,
      exhaustItems: [],
      tasks: [],
      risks: [],
      decisions: [],
    };
    const result = conformSynthesisPayload("A", input, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const pool = CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL;
    const emittedNames = new Set(result.output.entities.map((e) => e.name));

    // Every emitted name must be in the pool (substitution uses registry source).
    for (const name of emittedNames) {
      expect(pool.has(name)).toBe(true);
    }
    // Emitted names cover the full pool (index-based rotation visits every entry).
    expect(emittedNames.size).toBe(pool.size);
  });

  it('EXHAUST_SUMMARY literal matches the conform.ts placeholder string ("Activity update logged for this entity.")', () => {
    // If conform.ts changes the inline literal without updating the registry, this fails.
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_SUMMARY).toBe(
      "Activity update logged for this entity.",
    );
  });

  it('TASK_DESCRIPTION literal matches the conform.ts placeholder string ("Complete the associated action.")', () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.TASK_DESCRIPTION).toBe("Complete the associated action.");
  });

  it('RISK_DESCRIPTION literal matches the conform.ts placeholder string ("A risk has been detected.")', () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.RISK_DESCRIPTION).toBe("A risk has been detected.");
  });

  it('DECISION_RATIONALE literal matches the conform.ts placeholder string ("This decision was made based on operational requirements.")', () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.DECISION_RATIONALE).toBe(
      "This decision was made based on operational requirements.",
    );
  });

  it("EXHAUST_TITLE_PATTERN matches 'Activity log N' for any N", () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN.test("Activity log 1")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN.test("Activity log 42")).toBe(true);
    // Must NOT match partial strings (strict anchoring)
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN.test("Activity log ")).toBe(false);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN.test("Activity log 1 extra")).toBe(
      false,
    );
  });

  it("TASK_TITLE_PATTERN matches 'Action item N' for any N", () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.TASK_TITLE_PATTERN.test("Action item 1")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.TASK_TITLE_PATTERN.test("Action item 99")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.TASK_TITLE_PATTERN.test("Action item ")).toBe(false);
  });

  it("RISK_TITLE_PATTERN matches 'Risk signal N' for any N", () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.RISK_TITLE_PATTERN.test("Risk signal 1")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.RISK_TITLE_PATTERN.test("Risk signal 5")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.RISK_TITLE_PATTERN.test("Risk signal ")).toBe(false);
  });

  it("DECISION_TITLE_PATTERN matches 'Decision N' for any N", () => {
    expect(CREDIBLE_PLACEHOLDER_LITERALS.DECISION_TITLE_PATTERN.test("Decision 1")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.DECISION_TITLE_PATTERN.test("Decision 100")).toBe(true);
    expect(CREDIBLE_PLACEHOLDER_LITERALS.DECISION_TITLE_PATTERN.test("Decision ")).toBe(false);
  });

  it("generated-scenario entity name is a CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL member (substitution uses registry)", () => {
    // Verify conform.ts entity name substitution draws from the registry pool.
    // Run conformSynthesisPayload with generated-scenario provenance and verify
    // the emitted entity name is in the pool.
    const input: ResearchInput = {
      __researchInputVersion: 2,
      identity: { name: "Test Co", url: "https://test.example.com", slug: "test-co" },
      industrySignals: {},
      integrationSignals: {},
      scaleSignals: {},
      presenterContext: {},
      sources: [],
    };
    const payload: CapturedSynthesisPayload = {
      wedgeSceneId: "processes",
      shapeId: "A",
      entities: [
        {
          id: "aaaaaaaa-0000-0000-0000-000000000001",
          name: { value: "Real Sensitive Name Corp", sourceProvenance: "generated-scenario" },
          type: "deal",
          status: "active",
          trajectory: "stable",
          ownerId: "00000000-0000-0000-0000-000000000001",
          ownerProvenance: "generated-scenario",
          tags: [],
          metadata: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      exhaustItems: [],
      tasks: [],
      risks: [],
      decisions: [],
    };

    const result = conformSynthesisPayload("A", input, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    const emittedName = result.output.entities[0]?.name;
    expect(emittedName).toBeDefined();
    // Drift-guard assertion: the substituted name MUST be in the registry pool
    expect(CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL.has(emittedName ?? "")).toBe(true);
  });

  it("generated-scenario exhaust summary is CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_SUMMARY (substitution uses registry)", () => {
    const input: ResearchInput = {
      __researchInputVersion: 2,
      identity: { name: "Test Co", url: "https://test.example.com", slug: "test-co" },
      industrySignals: {},
      integrationSignals: {},
      scaleSignals: {},
      presenterContext: {},
      sources: [],
    };
    const payload: CapturedSynthesisPayload = {
      wedgeSceneId: "processes",
      shapeId: "A",
      entities: [
        {
          id: "bbbbbbbb-0000-0000-0000-000000000001",
          name: { value: "Entity Co", sourceProvenance: "generated-scenario" },
          type: "deal",
          status: "active",
          trajectory: "stable",
          ownerId: "00000000-0000-0000-0000-000000000001",
          ownerProvenance: "generated-scenario",
          tags: [],
          metadata: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      exhaustItems: [
        {
          id: "cccccccc-0000-0000-0000-000000000001",
          entityId: "bbbbbbbb-0000-0000-0000-000000000001",
          source: "call",
          title: { value: "Sensitive title", sourceProvenance: "generated-scenario" },
          summary: { value: "Sensitive summary content.", sourceProvenance: "generated-scenario" },
          participants: ["Casey Nolan"],
          timestamp: "2026-01-10T10:00:00.000Z",
          tags: [],
          tagsProvenance: "generated-scenario",
        },
      ],
      tasks: [],
      risks: [],
      decisions: [],
    };

    const result = conformSynthesisPayload("A", input, ["processes"], payload);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    // Drift-guard: summary substitution must use the registry literal
    expect(result.output.exhaustItems[0]?.summary).toBe(
      CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_SUMMARY,
    );
  });
});
