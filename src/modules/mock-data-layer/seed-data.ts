/**
 * mock-data-layer/seed-data.ts — deterministic per-scene seeded state.
 *
 * This module supersedes src/scenes/__fixtures__/seed.ts as the M3 source for
 * mock state consumed by the demo runtime (W2+ scenes). The M2 seed.ts
 * remains the M2 source — it is NOT deleted or rewritten; it continues to
 * satisfy M2 scene tests. This module surfaces the same underlying data
 * behind the same z.infer<data-schema-v2> types with no scene rewrite.
 *
 * M3/M2 boundary: scenes import their state from the mock-data-layer; the
 * M2 seed.ts is their previous direct source. The type contract is identical.
 *
 * All IDs are the same stable UUIDs as seed.ts so FK references remain
 * consistent across modules (entity → risk → exhaust FK graph).
 */

import type {
  Agents,
  Decisions,
  Entities,
  Exhaust,
  Lineage,
  Playbooks,
  Risks,
  Tasks,
} from "../data-schema/index.js";
import {
  AgentsSchema,
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "../data-schema/index.js";

// ---------------------------------------------------------------------------
// UUID constants (mirror seed.ts for FK consistency)
// ---------------------------------------------------------------------------

// Entities
export const ENT_1 = "11111111-0000-0000-0000-000000000001";
export const ENT_2 = "11111111-0000-0000-0000-000000000002";
export const ENT_3 = "11111111-0000-0000-0000-000000000003";
export const ENT_4 = "11111111-0000-0000-0000-000000000004";
export const ENT_5 = "11111111-0000-0000-0000-000000000005";
export const ENT_6 = "11111111-0000-0000-0000-000000000006";

// Risks
export const RSK_1 = "22222222-0000-0000-0000-000000000001";
export const RSK_2 = "22222222-0000-0000-0000-000000000002";
export const RSK_3 = "22222222-0000-0000-0000-000000000003";
export const RSK_4 = "22222222-0000-0000-0000-000000000004";
export const RSK_5 = "22222222-0000-0000-0000-000000000005";

// Decisions
export const DEC_1 = "33333333-0000-0000-0000-000000000001";
export const DEC_2 = "33333333-0000-0000-0000-000000000002";
export const DEC_3 = "33333333-0000-0000-0000-000000000003";
export const DEC_4 = "33333333-0000-0000-0000-000000000004";

// Tasks
export const TSK_1 = "44444444-0000-0000-0000-000000000001";
export const TSK_2 = "44444444-0000-0000-0000-000000000002";
export const TSK_3 = "44444444-0000-0000-0000-000000000003";
export const TSK_4 = "44444444-0000-0000-0000-000000000004";
export const TSK_5 = "44444444-0000-0000-0000-000000000005";
export const TSK_6 = "44444444-0000-0000-0000-000000000006";
export const TSK_7 = "44444444-0000-0000-0000-000000000007";
export const TSK_8 = "44444444-0000-0000-0000-000000000008";

// Agents
export const AGT_1 = "55555555-0000-0000-0000-000000000001";
export const AGT_2 = "55555555-0000-0000-0000-000000000002";
export const AGT_3 = "55555555-0000-0000-0000-000000000003";
export const AGT_4 = "55555555-0000-0000-0000-000000000004";

// Exhaust
export const EXH_1 = "66666666-0000-0000-0000-000000000001";
export const EXH_2 = "66666666-0000-0000-0000-000000000002";
export const EXH_3 = "66666666-0000-0000-0000-000000000003";
export const EXH_4 = "66666666-0000-0000-0000-000000000004";
export const EXH_5 = "66666666-0000-0000-0000-000000000005";
export const EXH_6 = "66666666-0000-0000-0000-000000000006";

// Playbooks
export const PBK_1 = "77777777-0000-0000-0000-000000000001";
export const PBK_2 = "77777777-0000-0000-0000-000000000002";

// Lineage
export const LIN_1 = "88888888-0000-0000-0000-000000000001";
export const LIN_2 = "88888888-0000-0000-0000-000000000002";
export const LIN_3 = "88888888-0000-0000-0000-000000000003";

// Users (not data-schema domains; used as owner/assignee/madeBy references)
export const USER_A = "aaaaaaaa-0000-0000-0000-000000000001"; // Alice Morrow (AE)
export const USER_B = "aaaaaaaa-0000-0000-0000-000000000002"; // Ben Osei (Solutions Eng)
export const USER_C = "aaaaaaaa-0000-0000-0000-000000000003"; // Carmen Liu (CS Lead)
export const USER_D = "aaaaaaaa-0000-0000-0000-000000000004"; // Darius Khan (PM)

// ---------------------------------------------------------------------------
// ENTITIES — Zod-parsed at module load (fast-fail on schema drift)
// ---------------------------------------------------------------------------

export const SEED_ENTITIES: readonly Entities[] = Object.freeze([
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_1,
    name: "NovaBridge Series B",
    type: "deal",
    status: "active",
    trajectory: "accelerating",
    riskState: "at-risk",
    ownerId: USER_A,
    tags: ["series-b", "fintech", "hot"],
    metadata: { arrEstimate: 3200000, icp: "A" },
    createdAt: "2026-02-10T09:00:00.000Z",
    updatedAt: "2026-05-14T11:00:00.000Z",
  }),
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_2,
    name: "Meridian Health Q3 Deal",
    type: "deal",
    status: "active",
    trajectory: "stable",
    riskState: "at-risk",
    ownerId: USER_B,
    tags: ["healthcare", "q3-close"],
    metadata: { arrEstimate: 1800000, icp: "B" },
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-05-12T09:00:00.000Z",
  }),
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_3,
    name: "Ironclad Renewables Expansion",
    type: "project",
    status: "stalled",
    trajectory: "slipping",
    riskState: "at-risk",
    ownerId: USER_C,
    tags: ["energy", "stalled", "expansion"],
    metadata: { budget: 500000, region: "EMEA" },
    createdAt: "2025-11-15T09:00:00.000Z",
    updatedAt: "2026-04-30T09:00:00.000Z",
  }),
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_4,
    name: "Zenflow CRM Rollout",
    type: "project",
    status: "active",
    trajectory: "stable",
    riskState: "on-track",
    ownerId: USER_D,
    tags: ["crm", "internal", "tooling"],
    metadata: { teamSize: 12 },
    createdAt: "2026-01-20T09:00:00.000Z",
    updatedAt: "2026-05-10T09:00:00.000Z",
  }),
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_5,
    name: "PulseSync Onboarding",
    type: "account",
    status: "active",
    trajectory: "accelerating",
    riskState: "on-track",
    ownerId: USER_A,
    tags: ["onboarding", "saas", "fast-track"],
    metadata: { mrr: 24000 },
    createdAt: "2026-04-01T09:00:00.000Z",
    updatedAt: "2026-05-13T16:00:00.000Z",
  }),
  EntitiesSchema.parse({
    __schemaVersion: 2,
    id: ENT_6,
    name: "Archon Capital Fund II",
    type: "portfolio-company",
    status: "active",
    trajectory: "slipping",
    riskState: "at-risk",
    ownerId: USER_C,
    tags: ["venture", "fund-ii", "slipping"],
    metadata: { fundSize: 120000000 },
    createdAt: "2025-09-01T09:00:00.000Z",
    updatedAt: "2026-05-11T09:00:00.000Z",
  }),
]);

// ---------------------------------------------------------------------------
// RISKS
// ---------------------------------------------------------------------------

export const SEED_RISKS: readonly Risks[] = Object.freeze([
  RisksSchema.parse({
    __schemaVersion: 2,
    id: RSK_1,
    entityId: ENT_1,
    title: "Series B term-sheet counter not responded",
    description:
      "Lead investor sent revised terms 6 days ago; no response from NovaBridge legal team. Risk of deal expiry.",
    severity: "critical",
    status: "open",
    detectedAt: "2026-05-08T10:00:00.000Z",
    sourceExhaustIds: [EXH_1],
  }),
  RisksSchema.parse({
    __schemaVersion: 2,
    id: RSK_2,
    entityId: ENT_2,
    title: "Clinical stakeholder silent since March",
    description:
      "Meridian's primary clinical sponsor has not replied to any outreach in 11 weeks — Q3 close at risk.",
    severity: "high",
    status: "open",
    detectedAt: "2026-05-01T09:00:00.000Z",
    sourceExhaustIds: [EXH_2],
  }),
  RisksSchema.parse({
    __schemaVersion: 2,
    id: RSK_3,
    entityId: ENT_3,
    title: "EMEA vendor contracts unsigned at 90-day mark",
    description:
      "Three EMEA sub-contractors have not returned signed SOWs; expansion timeline stalled.",
    severity: "high",
    status: "open",
    detectedAt: "2026-04-20T09:00:00.000Z",
    sourceExhaustIds: [],
  }),
  RisksSchema.parse({
    __schemaVersion: 2,
    id: RSK_4,
    entityId: ENT_4,
    title: "CRM data migration dependency on legacy system",
    description: "Legacy CRM export not completed; blocks rollout by ~2 weeks if unresolved.",
    severity: "medium",
    status: "open",
    detectedAt: "2026-05-05T09:00:00.000Z",
    sourceExhaustIds: [EXH_3],
  }),
  RisksSchema.parse({
    __schemaVersion: 2,
    id: RSK_5,
    entityId: ENT_6,
    title: "Fund II portfolio company underperforming Q1 covenant",
    description: "One LP-covenant metric is tracking below threshold; board packet due in 10 days.",
    severity: "high",
    status: "open",
    detectedAt: "2026-05-10T09:00:00.000Z",
    sourceExhaustIds: [EXH_6],
  }),
]);

// ---------------------------------------------------------------------------
// DECISIONS
// ---------------------------------------------------------------------------

export const SEED_DECISIONS: readonly Decisions[] = Object.freeze([
  DecisionsSchema.parse({
    __schemaVersion: 2,
    id: DEC_1,
    entityId: ENT_1,
    title: "Escalate NovaBridge term-sheet to GP",
    rationale: "No response from legal in 6 days; partner-level escalation required before expiry.",
    outcome: "approved",
    madeBy: USER_A,
    madeAt: "2026-05-14T14:00:00.000Z",
    relatedTaskIds: [TSK_1],
    relatedRiskIds: [RSK_1],
    threadEntries: [
      {
        id: "33333333-0001-0000-0000-000000000001",
        authorId: USER_A,
        body: "Flagged to GP — need a response from legal by EOD Friday or we lose the slot.",
        postedAt: "2026-05-14T14:05:00.000Z",
      },
    ],
  }),
  DecisionsSchema.parse({
    __schemaVersion: 2,
    id: DEC_2,
    entityId: ENT_2,
    title: "Re-engage Meridian through alternate clinical contact",
    rationale:
      "Primary sponsor unresponsive; route through VP of Digital Health as backup champion.",
    outcome: "approved",
    madeBy: USER_B,
    madeAt: "2026-05-12T10:00:00.000Z",
    relatedTaskIds: [TSK_3],
    relatedRiskIds: [RSK_2],
    threadEntries: [],
  }),
  DecisionsSchema.parse({
    __schemaVersion: 2,
    id: DEC_3,
    entityId: ENT_3,
    title: "Defer EMEA vendor kickoff by 3 weeks",
    rationale: "Unsigned SOWs make kickoff logistically impossible; legal review underway.",
    outcome: "deferred",
    madeBy: USER_C,
    madeAt: "2026-04-28T09:00:00.000Z",
    relatedTaskIds: [TSK_5, TSK_6],
    relatedRiskIds: [RSK_3],
    threadEntries: [
      {
        id: "33333333-0003-0000-0000-000000000001",
        authorId: USER_C,
        body: "Legal says 3-week review minimum. Adjusting timeline.",
        postedAt: "2026-04-28T09:10:00.000Z",
      },
    ],
  }),
  DecisionsSchema.parse({
    __schemaVersion: 2,
    id: DEC_4,
    entityId: ENT_6,
    title: "Prepare LP covenant remediation memo",
    rationale: "One portfolio company tracking below threshold; memo needed before board packet.",
    outcome: "approved",
    madeBy: USER_C,
    madeAt: "2026-05-11T11:00:00.000Z",
    relatedTaskIds: [TSK_7, TSK_8],
    relatedRiskIds: [RSK_5],
    threadEntries: [],
  }),
]);

// ---------------------------------------------------------------------------
// TASKS
// ---------------------------------------------------------------------------

export const SEED_TASKS: readonly Tasks[] = Object.freeze([
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_1,
    entityId: ENT_1,
    title: "Contact NovaBridge legal re: term-sheet response",
    description: "Send follow-up and cc GP on escalation thread.",
    status: "in-progress",
    priority: "critical",
    assigneeId: USER_A,
    dueAt: "2026-05-16T17:00:00.000Z",
    createdAt: "2026-05-14T14:00:00.000Z",
    updatedAt: "2026-05-14T14:00:00.000Z",
    tags: ["escalation", "term-sheet"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_2,
    entityId: ENT_1,
    title: "Update deal stage in CRM to reflect escalation",
    description: "Mark as 'Partner Review' in HubSpot deal record.",
    status: "todo",
    priority: "high",
    assigneeId: USER_A,
    createdAt: "2026-05-14T14:05:00.000Z",
    updatedAt: "2026-05-14T14:05:00.000Z",
    tags: ["crm", "admin"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_3,
    entityId: ENT_2,
    title: "Draft outreach to VP of Digital Health at Meridian",
    description: "Route via LinkedIn and shared connection; avoid cold email after prior silence.",
    status: "todo",
    priority: "high",
    assigneeId: USER_B,
    dueAt: "2026-05-17T12:00:00.000Z",
    createdAt: "2026-05-12T10:00:00.000Z",
    updatedAt: "2026-05-12T10:00:00.000Z",
    tags: ["re-engagement", "clinical"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_4,
    entityId: ENT_4,
    title: "Coordinate legacy CRM export with IT ops",
    description: "Schedule export window; confirm data mapping with Zenflow PM.",
    status: "in-progress",
    priority: "medium",
    assigneeId: USER_D,
    dueAt: "2026-05-19T17:00:00.000Z",
    createdAt: "2026-05-05T09:00:00.000Z",
    updatedAt: "2026-05-10T09:00:00.000Z",
    tags: ["migration", "crm"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_5,
    entityId: ENT_3,
    title: "Chase EMEA sub-contractor SOW signatures",
    description: "Send countersigned drafts to all three vendors; set 5-day deadline.",
    status: "blocked",
    priority: "critical",
    assigneeId: USER_C,
    createdAt: "2026-04-20T09:00:00.000Z",
    updatedAt: "2026-04-28T09:00:00.000Z",
    tags: ["legal", "emea", "contracts"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_6,
    entityId: ENT_3,
    title: "Revise EMEA project timeline for 3-week slip",
    description: "Update Gantt chart and notify steering committee of adjusted kickoff date.",
    status: "todo",
    priority: "high",
    assigneeId: USER_C,
    createdAt: "2026-04-28T09:00:00.000Z",
    updatedAt: "2026-04-28T09:00:00.000Z",
    tags: ["timeline", "emea"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_7,
    entityId: ENT_6,
    title: "Draft LP covenant remediation memo",
    description: "Summarise underperforming metric, root cause, and remediation plan for board.",
    status: "in-progress",
    priority: "critical",
    assigneeId: USER_C,
    dueAt: "2026-05-21T09:00:00.000Z",
    createdAt: "2026-05-11T11:00:00.000Z",
    updatedAt: "2026-05-11T11:00:00.000Z",
    tags: ["board", "lp", "covenant"],
  }),
  TasksSchema.parse({
    __schemaVersion: 2,
    id: TSK_8,
    entityId: ENT_6,
    title: "Update Fund II board packet with covenant status",
    description: "Insert remediation memo section and update exec summary.",
    status: "todo",
    priority: "high",
    assigneeId: USER_C,
    dueAt: "2026-05-21T09:00:00.000Z",
    createdAt: "2026-05-11T11:00:00.000Z",
    updatedAt: "2026-05-11T11:00:00.000Z",
    tags: ["board", "fund-ii"],
  }),
]);

// ---------------------------------------------------------------------------
// AGENTS
// ---------------------------------------------------------------------------

export const SEED_AGENTS: readonly Agents[] = Object.freeze([
  AgentsSchema.parse({
    __schemaVersion: 2,
    id: AGT_1,
    name: "Risk Detector — NovaBridge",
    description: "Monitors NovaBridge exhaust streams for term-sheet response signals.",
    role: "risk-detector",
    status: "active",
    watchedEntityIds: [ENT_1],
    lastRunAt: "2026-05-14T12:00:00.000Z",
    config: { alertThresholdDays: 5 },
    createdAt: "2026-05-01T09:00:00.000Z",
  }),
  AgentsSchema.parse({
    __schemaVersion: 2,
    id: AGT_2,
    name: "Momentum Summariser — Portfolio",
    description: "Generates weekly momentum summaries across all active entities.",
    role: "summarizer",
    status: "active",
    watchedEntityIds: [ENT_1, ENT_2, ENT_3, ENT_4, ENT_5, ENT_6],
    lastRunAt: "2026-05-13T08:00:00.000Z",
    config: { cadence: "weekly", outputFormat: "slack-digest" },
    createdAt: "2026-02-01T09:00:00.000Z",
  }),
  AgentsSchema.parse({
    __schemaVersion: 2,
    id: AGT_3,
    name: "Task Router — Escalations",
    description:
      "Routes escalation tasks to the correct owner based on entity type and risk severity.",
    role: "task-router",
    status: "active",
    watchedEntityIds: [ENT_1, ENT_2, ENT_6],
    lastRunAt: "2026-05-14T14:00:00.000Z",
    config: { escalationThreshold: "high" },
    createdAt: "2026-03-01T09:00:00.000Z",
  }),
  AgentsSchema.parse({
    __schemaVersion: 2,
    id: AGT_4,
    name: "Stall Monitor — EMEA Projects",
    description: "Detects stall patterns on EMEA expansion projects and surfaces recovery tasks.",
    role: "monitor",
    status: "paused",
    watchedEntityIds: [ENT_3],
    lastRunAt: "2026-04-30T09:00:00.000Z",
    config: { stallThresholdDays: 14 },
    createdAt: "2025-12-01T09:00:00.000Z",
  }),
]);

// ---------------------------------------------------------------------------
// EXHAUST
// ---------------------------------------------------------------------------

export const SEED_EXHAUST: readonly Exhaust[] = Object.freeze([
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_1,
    entityId: ENT_1,
    source: "email",
    sourceApp: "gmail",
    title: "RE: NovaBridge Series B — revised term sheet",
    summary:
      "Lead investor sent revised term sheet 2026-05-08. NovaBridge legal has not responded as of 2026-05-14.",
    participants: ["alice@sponge.io", "gp@leadvcs.com", "legal@novabridge.io"],
    timestamp: "2026-05-08T10:00:00.000Z",
    sentiment: "negative",
    tags: ["term-sheet", "legal", "escalation"],
  }),
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_2,
    entityId: ENT_2,
    source: "email",
    sourceApp: "gmail",
    title: "Meridian Health — Q3 clinical stakeholder thread",
    summary:
      "No reply from primary clinical sponsor since March outreach. Three follow-ups sent; all unanswered.",
    participants: ["ben@sponge.io", "clinical-lead@meridianhealth.org"],
    timestamp: "2026-03-15T09:00:00.000Z",
    sentiment: "negative",
    tags: ["clinical", "silence", "q3"],
  }),
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_3,
    entityId: ENT_4,
    source: "tracker",
    sourceApp: "linear",
    title: "Zenflow CRM — Legacy Export Epic",
    summary:
      "Linear epic tracking the legacy CRM export; 3 of 9 sub-tasks blocked on IT ops capacity.",
    participants: ["darius@sponge.io"],
    timestamp: "2026-05-10T09:00:00.000Z",
    sentiment: "neutral",
    tags: ["crm", "migration", "linear"],
  }),
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_4,
    entityId: ENT_5,
    source: "chat",
    sourceApp: "slack",
    title: "PulseSync — onboarding check-in (Slack)",
    summary: "CS team confirmed PulseSync completed all onboarding milestones; NPS 9/10.",
    participants: ["alice@sponge.io", "cto@pulsesync.io"],
    timestamp: "2026-05-13T16:00:00.000Z",
    sentiment: "positive",
    tags: ["onboarding", "nps", "milestone"],
  }),
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_5,
    entityId: ENT_5,
    source: "call",
    sourceApp: "zoom",
    title: "PulseSync — QBR kick-off call",
    summary: "QBR kick-off with PulseSync leadership; expansion conversation opened for Q3.",
    participants: ["alice@sponge.io", "ceo@pulsesync.io", "cto@pulsesync.io"],
    timestamp: "2026-05-14T11:00:00.000Z",
    sentiment: "positive",
    tags: ["qbr", "expansion", "saas"],
  }),
  ExhaustSchema.parse({
    __schemaVersion: 2,
    id: EXH_6,
    entityId: ENT_6,
    source: "email",
    sourceApp: "gmail",
    title: "Archon Fund II — Q1 covenant tracking report",
    summary: "Portfolio company covenant metric at 87% of threshold; board packet due in 10 days.",
    participants: ["carmen@sponge.io", "cfo@archoncapital.com"],
    timestamp: "2026-05-10T09:00:00.000Z",
    sentiment: "negative",
    tags: ["covenant", "lp", "board"],
  }),
]);

// ---------------------------------------------------------------------------
// PLAYBOOKS
// ---------------------------------------------------------------------------

export const SEED_PLAYBOOKS: readonly Playbooks[] = Object.freeze([
  PlaybooksSchema.parse({
    __schemaVersion: 2,
    id: PBK_1,
    name: "Deal Escalation Protocol",
    description:
      "Structured escalation for stalled or at-risk deals requiring partner-level review.",
    applicableEntityTypes: ["deal"],
    steps: [
      {
        order: 0,
        title: "Identify escalation trigger",
        description: "Confirm the risk signal (silence, expiry, counter-party delay).",
        ownerRole: "AE",
        estimatedDays: 1,
      },
      {
        order: 1,
        title: "Notify GP / partner",
        description: "Send structured escalation summary with context and recommended action.",
        ownerRole: "AE",
        estimatedDays: 1,
      },
      {
        order: 2,
        title: "Schedule escalation call",
        description: "Book a call within 48h of notification with GP + counterparty.",
        ownerRole: "GP",
        estimatedDays: 2,
      },
      {
        order: 3,
        title: "Document outcome and update CRM",
        description: "Record decision and next step in HubSpot deal record.",
        ownerRole: "AE",
        estimatedDays: 1,
      },
    ],
    tags: ["deal", "escalation", "partner"],
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-05-01T09:00:00.000Z",
  }),
  PlaybooksSchema.parse({
    __schemaVersion: 2,
    id: PBK_2,
    name: "EMEA Project Recovery",
    description: "Recovery playbook for stalled EMEA expansion projects awaiting vendor SOWs.",
    applicableEntityTypes: ["project"],
    steps: [
      {
        order: 0,
        title: "Audit unsigned SOWs",
        description: "Identify all unsigned vendor contracts and their current status.",
        ownerRole: "CS Lead",
        estimatedDays: 2,
      },
      {
        order: 1,
        title: "Set hard deadline with legal",
        description: "Issue countersigned drafts with a binding 5-day response deadline.",
        ownerRole: "CS Lead",
        estimatedDays: 1,
      },
      {
        order: 2,
        title: "Revise project timeline",
        description: "Update Gantt and communicate revised kickoff date to steering committee.",
        ownerRole: "PM",
        estimatedDays: 2,
      },
    ],
    tags: ["emea", "recovery", "contracts"],
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-04-28T09:00:00.000Z",
  }),
]);

// ---------------------------------------------------------------------------
// LINEAGE
// ---------------------------------------------------------------------------

export const SEED_LINEAGE: readonly Lineage[] = Object.freeze([
  LineageSchema.parse({
    __schemaVersion: 2,
    id: LIN_1,
    fromEntityId: ENT_1,
    relationshipType: "spawned",
    sourceArtifactKind: "exhaust",
    sourceArtifactId: EXH_1,
    description: "Risk RSK_1 spawned from term-sheet email thread EXH_1.",
    createdAt: "2026-05-08T10:01:00.000Z",
  }),
  LineageSchema.parse({
    __schemaVersion: 2,
    id: LIN_2,
    fromEntityId: ENT_3,
    relationshipType: "blocked-by",
    sourceArtifactKind: "task",
    sourceArtifactId: TSK_5,
    description: "EMEA expansion blocked by unsigned SOW task TSK_5.",
    createdAt: "2026-04-20T09:05:00.000Z",
  }),
  LineageSchema.parse({
    __schemaVersion: 2,
    id: LIN_3,
    fromEntityId: ENT_6,
    relationshipType: "derived-from",
    sourceArtifactKind: "decision",
    sourceArtifactId: DEC_4,
    description: "Board packet update task TSK_8 derived from decision DEC_4.",
    createdAt: "2026-05-11T11:05:00.000Z",
  }),
]);
