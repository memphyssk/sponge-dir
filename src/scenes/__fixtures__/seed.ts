/**
 * seed.ts — M2 in-repo typed seed dataset (source of record for all scene fixtures).
 *
 * Every element is schema.parse()-d at module load — a malformed record fails
 * fast here rather than silently at render time. Scenes and tests import the
 * typed selectors; zero hardcoded prospect strings appear in scene source (Bet-1).
 *
 * M2/M3 boundary: the demos/<slug>/ file-loader (runtime per-customer JSON) is
 * M3 scope. Scenes depend only on the z.infer types, not this file directly —
 * the M3 loader slots in behind the same types with no scene rewrite.
 *
 * Domain coverage: entities × risks × decisions × tasks × agents × exhaust ×
 *                  playbooks × lineage (all 8 data-schema v2 domains).
 *
 * Entity roster summary (deriveRiskState outcomes):
 *   ENT-1  "NovaBridge Series B"     active, accelerating  — open critical risk → at-risk
 *   ENT-2  "Meridian Health Q3"      active, stable        — open high risk + no exhaust → at-risk
 *   ENT-3  "Ironclad Renewables"     stalled, slipping     — status alone → at-risk
 *   ENT-4  "Zenflow CRM Rollout"     active, stable        — open risks only medium/low → on-track
 *   ENT-5  "PulseSync Onboarding"    active, accelerating  — no open risks, has exhaust → on-track
 *   ENT-6  "Archon Capital Fund II"  active, slipping      — open high risk, has exhaust → at-risk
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
} from "../../modules/data-schema/index.js";
import {
  AgentsSchema,
  DecisionsSchema,
  deriveRiskState,
  EntitiesSchema,
  ExhaustSchema,
  LineageSchema,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "../../modules/data-schema/index.js";

// ---------------------------------------------------------------------------
// UUID constants — all IDs defined here so cross-domain FKs are verified at
// a glance (grep the constant name rather than searching raw UUID strings).
// ---------------------------------------------------------------------------

// Entities
const ENT_1 = "11111111-0000-0000-0000-000000000001";
const ENT_2 = "11111111-0000-0000-0000-000000000002";
const ENT_3 = "11111111-0000-0000-0000-000000000003";
const ENT_4 = "11111111-0000-0000-0000-000000000004";
const ENT_5 = "11111111-0000-0000-0000-000000000005";
const ENT_6 = "11111111-0000-0000-0000-000000000006";

// Risks
const RSK_1 = "22222222-0000-0000-0000-000000000001"; // ENT-1 critical
const RSK_2 = "22222222-0000-0000-0000-000000000002"; // ENT-2 high
const RSK_3 = "22222222-0000-0000-0000-000000000003"; // ENT-3 high (stalled)
const RSK_4 = "22222222-0000-0000-0000-000000000004"; // ENT-4 medium
const RSK_5 = "22222222-0000-0000-0000-000000000005"; // ENT-6 high

// Decisions
const DEC_1 = "33333333-0000-0000-0000-000000000001";
const DEC_2 = "33333333-0000-0000-0000-000000000002";
const DEC_3 = "33333333-0000-0000-0000-000000000003";
const DEC_4 = "33333333-0000-0000-0000-000000000004";

// Tasks
const TSK_1 = "44444444-0000-0000-0000-000000000001";
const TSK_2 = "44444444-0000-0000-0000-000000000002";
const TSK_3 = "44444444-0000-0000-0000-000000000003";
const TSK_4 = "44444444-0000-0000-0000-000000000004";
const TSK_5 = "44444444-0000-0000-0000-000000000005";
const TSK_6 = "44444444-0000-0000-0000-000000000006";
const TSK_7 = "44444444-0000-0000-0000-000000000007";
const TSK_8 = "44444444-0000-0000-0000-000000000008";

// Agents
const AGT_1 = "55555555-0000-0000-0000-000000000001";
const AGT_2 = "55555555-0000-0000-0000-000000000002";
const AGT_3 = "55555555-0000-0000-0000-000000000003";
const AGT_4 = "55555555-0000-0000-0000-000000000004";

// Exhaust
const EXH_1 = "66666666-0000-0000-0000-000000000001";
const EXH_2 = "66666666-0000-0000-0000-000000000002";
const EXH_3 = "66666666-0000-0000-0000-000000000003";
const EXH_4 = "66666666-0000-0000-0000-000000000004";
const EXH_5 = "66666666-0000-0000-0000-000000000005";
const EXH_6 = "66666666-0000-0000-0000-000000000006";

// Playbooks
const PBK_1 = "77777777-0000-0000-0000-000000000001";
const PBK_2 = "77777777-0000-0000-0000-000000000002";

// Lineage
const LIN_1 = "88888888-0000-0000-0000-000000000001";
const LIN_2 = "88888888-0000-0000-0000-000000000002";
const LIN_3 = "88888888-0000-0000-0000-000000000003";

// Owner/user IDs (not in data-schema domains; used as ownerId / assigneeId / madeBy)
const USER_A = "aaaaaaaa-0000-0000-0000-000000000001"; // Alice Morrow (AE)
const USER_B = "aaaaaaaa-0000-0000-0000-000000000002"; // Ben Osei (Solutions Eng)
const USER_C = "aaaaaaaa-0000-0000-0000-000000000003"; // Carmen Liu (CS Lead)
const USER_D = "aaaaaaaa-0000-0000-0000-000000000004"; // Darius Khan (PM)

// ---------------------------------------------------------------------------
// ENTITIES
// ---------------------------------------------------------------------------

const rawEntities: Entities[] = [
  {
    __schemaVersion: 2,
    id: ENT_1,
    name: "NovaBridge Series B",
    type: "deal",
    status: "active",
    trajectory: "accelerating",
    riskState: "at-risk", // open critical risk RSK_1
    ownerId: USER_A,
    tags: ["series-b", "fintech", "hot"],
    metadata: { arrEstimate: 3200000, icp: "A" },
    createdAt: "2026-02-10T09:00:00.000Z",
    updatedAt: "2026-05-14T11:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: ENT_2,
    name: "Meridian Health Q3 Deal",
    type: "deal",
    status: "active",
    trajectory: "stable",
    riskState: "at-risk", // open high risk RSK_2 + no recent exhaust
    ownerId: USER_B,
    tags: ["healthcare", "q3-close"],
    metadata: { arrEstimate: 1800000, icp: "B" },
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-05-12T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: ENT_3,
    name: "Ironclad Renewables Expansion",
    type: "project",
    status: "stalled",
    trajectory: "slipping",
    riskState: "at-risk", // status === "stalled"
    ownerId: USER_C,
    tags: ["energy", "stalled", "expansion"],
    metadata: { budget: 500000, region: "EMEA" },
    createdAt: "2025-11-15T09:00:00.000Z",
    updatedAt: "2026-04-30T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: ENT_4,
    name: "Zenflow CRM Rollout",
    type: "project",
    status: "active",
    trajectory: "stable",
    riskState: "on-track", // only medium/low risks
    ownerId: USER_D,
    tags: ["crm", "internal", "tooling"],
    metadata: { teamSize: 12 },
    createdAt: "2026-01-20T09:00:00.000Z",
    updatedAt: "2026-05-10T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: ENT_5,
    name: "PulseSync Onboarding",
    type: "account",
    status: "active",
    trajectory: "accelerating",
    riskState: "on-track", // no open risks, has recent exhaust
    ownerId: USER_A,
    tags: ["onboarding", "saas", "fast-track"],
    metadata: { mrr: 24000 },
    createdAt: "2026-04-01T09:00:00.000Z",
    updatedAt: "2026-05-13T16:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: ENT_6,
    name: "Archon Capital Fund II",
    type: "portfolio-company",
    status: "active",
    trajectory: "slipping",
    riskState: "at-risk", // open high risk RSK_5, has exhaust
    ownerId: USER_C,
    tags: ["venture", "fund-ii", "slipping"],
    metadata: { fundSize: 120000000 },
    createdAt: "2025-09-01T09:00:00.000Z",
    updatedAt: "2026-05-11T09:00:00.000Z",
  },
];

// ---------------------------------------------------------------------------
// RISKS
// ---------------------------------------------------------------------------

const rawRisks: Risks[] = [
  {
    __schemaVersion: 2,
    id: RSK_1,
    entityId: ENT_1,
    title: "Legal review delayed — partner freeze",
    description:
      "NovaBridge's outside counsel has a partner-level freeze on new matters until end of month. Contract review is blocked for 12+ business days, threatening Q2 close.",
    severity: "critical",
    status: "open",
    detectedAt: "2026-05-08T07:00:00.000Z",
    sourceExhaustIds: [EXH_1],
    mitigationNotes: "Explore alternative counsel; escalate to CEO for executive sponsor push.",
  },
  {
    __schemaVersion: 2,
    id: RSK_2,
    entityId: ENT_2,
    title: "Champion unresponsive — 14-day silence",
    description:
      "VP Clinical Ops has not responded to three follow-up touchpoints over 14 days. Previous response time was under 48 hours. Champion risk is elevated.",
    severity: "high",
    status: "open",
    detectedAt: "2026-05-06T08:00:00.000Z",
    sourceExhaustIds: [EXH_2],
    mitigationNotes: "Route escalation to economic buyer. Request introductory call with CMO.",
  },
  {
    __schemaVersion: 2,
    id: RSK_3,
    entityId: ENT_3,
    title: "Scope expansion stalled pending executive sign-off",
    description:
      "The expansion MOU requires C-level approval that has been queued for 6 weeks without a scheduled review. Project is functionally frozen.",
    severity: "high",
    status: "open",
    detectedAt: "2026-03-20T09:00:00.000Z",
    sourceExhaustIds: [EXH_3],
    mitigationNotes: "Escalate to board contact; request interim work authorization.",
  },
  {
    __schemaVersion: 2,
    id: RSK_4,
    entityId: ENT_4,
    title: "Data-migration window constraint",
    description:
      "IT freeze window for legacy CRM migration is only 4 hours on Sundays. Risk of incomplete migration if scope grows.",
    severity: "medium",
    status: "open",
    detectedAt: "2026-05-05T09:00:00.000Z",
    sourceExhaustIds: [],
  },
  {
    __schemaVersion: 2,
    id: RSK_5,
    entityId: ENT_6,
    title: "LP concentration — top LP at 35%",
    description:
      "Single LP represents 35% of committed capital. If they request redemption or reduce follow-on, the fund's deployment capacity is materially impacted.",
    severity: "high",
    status: "open",
    detectedAt: "2026-04-15T09:00:00.000Z",
    sourceExhaustIds: [EXH_6],
    mitigationNotes: "Diversification target set for Q3 close. Secondary LP pipeline in progress.",
  },
];

// ---------------------------------------------------------------------------
// DECISIONS
// ---------------------------------------------------------------------------

const rawDecisions: Decisions[] = [
  {
    __schemaVersion: 2,
    id: DEC_1,
    entityId: ENT_1,
    title: "Escalate NovaBridge legal block to CEO",
    rationale:
      "Partner freeze at outside counsel creates unacceptable risk to Q2 close. CEO relationship with NovaBridge board member is the fastest unblock path.",
    outcome: "approved",
    madeBy: USER_A,
    madeAt: "2026-05-09T10:00:00.000Z",
    relatedTaskIds: [TSK_1],
    relatedRiskIds: [RSK_1],
    threadEntries: [
      {
        id: "dddd0001-0000-0000-0000-000000000001",
        authorId: USER_A,
        body: "Legal is stuck. We need the CEO to call in the relationship before month-end.",
        postedAt: "2026-05-09T09:45:00.000Z",
      },
      {
        id: "dddd0001-0000-0000-0000-000000000002",
        authorId: USER_B,
        body: "Agreed. I'll prep a brief for the call.",
        postedAt: "2026-05-09T10:00:00.000Z",
      },
    ],
  },
  {
    __schemaVersion: 2,
    id: DEC_2,
    entityId: ENT_2,
    title: "Route Meridian escalation to CMO",
    rationale:
      "Champion silence for 14 days signals champion-risk. Economic buyer (CMO) relationship needs to be activated to preserve the Q3 close timeline.",
    outcome: "approved",
    madeBy: USER_B,
    madeAt: "2026-05-10T14:00:00.000Z",
    relatedTaskIds: [TSK_3],
    relatedRiskIds: [RSK_2],
    threadEntries: [
      {
        id: "dddd0002-0000-0000-0000-000000000001",
        authorId: USER_B,
        body: "VP Clinical Ops has gone dark. CMO is the fallback — routing there now.",
        postedAt: "2026-05-10T13:55:00.000Z",
      },
    ],
  },
  {
    __schemaVersion: 2,
    id: DEC_3,
    entityId: ENT_4,
    title: "Approve Sunday-only migration plan",
    rationale:
      "IT freeze window limits migration to 4-hour Sunday slots. Staging plan approved to fit within the constraint with a 3-phase rollout.",
    outcome: "approved",
    madeBy: USER_D,
    madeAt: "2026-05-07T15:00:00.000Z",
    relatedTaskIds: [TSK_5, TSK_6],
    relatedRiskIds: [RSK_4],
    threadEntries: [
      {
        id: "dddd0003-0000-0000-0000-000000000001",
        authorId: USER_D,
        body: "3-phase rollout is the only option within the IT window. Approving.",
        postedAt: "2026-05-07T14:50:00.000Z",
      },
    ],
  },
  {
    __schemaVersion: 2,
    id: DEC_4,
    entityId: ENT_3,
    title: "Pause Ironclad expansion scope pending exec sign-off",
    rationale:
      "No point advancing detailed design while MOU is blocked at exec level. Pause all billable work to preserve budget; resume on approval.",
    outcome: "deferred",
    madeBy: USER_C,
    madeAt: "2026-04-01T09:00:00.000Z",
    relatedTaskIds: [TSK_7],
    relatedRiskIds: [RSK_3],
    threadEntries: [
      {
        id: "dddd0004-0000-0000-0000-000000000001",
        authorId: USER_C,
        body: "Pausing scope work. Will revisit when MOU clears the exec queue.",
        postedAt: "2026-04-01T09:00:00.000Z",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// TASKS
// ---------------------------------------------------------------------------

const rawTasks: Tasks[] = [
  {
    __schemaVersion: 2,
    id: TSK_1,
    entityId: ENT_1,
    title: "Brief CEO on NovaBridge legal block",
    description:
      "Prepare a 1-page brief summarizing the partner freeze, Q2 risk, and requested CEO action (call to NovaBridge board contact).",
    status: "in-progress",
    priority: "critical",
    assigneeId: USER_A,
    dueAt: "2026-05-16T17:00:00.000Z",
    createdAt: "2026-05-09T10:05:00.000Z",
    updatedAt: "2026-05-13T09:00:00.000Z",
    tags: ["legal", "escalation", "ceo-action"],
  },
  {
    __schemaVersion: 2,
    id: TSK_2,
    entityId: ENT_1,
    title: "Identify alternative outside counsel",
    description:
      "Research two alternative firms capable of doing SaaS contract review on short notice. Get quote and timeline.",
    status: "todo",
    priority: "high",
    assigneeId: USER_B,
    dueAt: "2026-05-19T17:00:00.000Z",
    createdAt: "2026-05-09T10:06:00.000Z",
    updatedAt: "2026-05-09T10:06:00.000Z",
    tags: ["legal", "procurement"],
  },
  {
    __schemaVersion: 2,
    id: TSK_3,
    entityId: ENT_2,
    title: "Request intro call with Meridian CMO",
    description:
      "Reach out via CEO connection to schedule a 30-minute exec alignment call with Meridian CMO as primary economic buyer path.",
    status: "todo",
    priority: "high",
    assigneeId: USER_B,
    dueAt: "2026-05-20T17:00:00.000Z",
    createdAt: "2026-05-10T14:05:00.000Z",
    updatedAt: "2026-05-10T14:05:00.000Z",
    tags: ["escalation", "exec-relationship"],
  },
  {
    __schemaVersion: 2,
    id: TSK_4,
    entityId: ENT_5,
    title: "Deliver PulseSync API integration guide",
    description:
      "Write and deliver the step-by-step integration guide for PulseSync's engineering team. Include auth tokens, webhooks, and event schema.",
    status: "done",
    priority: "high",
    assigneeId: USER_A,
    dueAt: "2026-05-12T17:00:00.000Z",
    createdAt: "2026-04-28T09:00:00.000Z",
    updatedAt: "2026-05-12T16:00:00.000Z",
    tags: ["onboarding", "technical"],
  },
  {
    __schemaVersion: 2,
    id: TSK_5,
    entityId: ENT_4,
    title: "Stage CRM data-migration phase 1",
    description:
      "Execute first Sunday migration window: migrate accounts table (3,200 records) and validate 100% checksum match.",
    status: "todo",
    priority: "medium",
    assigneeId: USER_D,
    dueAt: "2026-05-18T07:00:00.000Z",
    createdAt: "2026-05-07T15:05:00.000Z",
    updatedAt: "2026-05-07T15:05:00.000Z",
    tags: ["migration", "crm"],
  },
  {
    __schemaVersion: 2,
    id: TSK_6,
    entityId: ENT_4,
    title: "Stage CRM data-migration phase 2",
    description:
      "Execute second Sunday migration window: migrate contacts + opportunities tables; link to phase-1 accounts.",
    status: "todo",
    priority: "medium",
    assigneeId: USER_D,
    dueAt: "2026-05-25T07:00:00.000Z",
    createdAt: "2026-05-07T15:06:00.000Z",
    updatedAt: "2026-05-07T15:06:00.000Z",
    tags: ["migration", "crm"],
  },
  {
    __schemaVersion: 2,
    id: TSK_7,
    entityId: ENT_3,
    title: "Pause Ironclad billable work — await MOU",
    description:
      "Suspend all design and scoping activities pending executive sign-off on MOU. Notify team; set a calendar checkpoint for 2 weeks out.",
    status: "done",
    priority: "high",
    assigneeId: USER_C,
    createdAt: "2026-04-01T09:05:00.000Z",
    updatedAt: "2026-04-01T11:00:00.000Z",
    tags: ["blocked", "mou", "pause"],
  },
  {
    __schemaVersion: 2,
    id: TSK_8,
    entityId: ENT_6,
    title: "Begin LP diversification outreach",
    description:
      "Contact three secondary LP prospects introduced at Q1 conference. Goal: reduce single-LP concentration below 25% by Q3.",
    status: "in-progress",
    priority: "high",
    assigneeId: USER_C,
    dueAt: "2026-06-30T17:00:00.000Z",
    createdAt: "2026-04-16T09:00:00.000Z",
    updatedAt: "2026-05-11T09:00:00.000Z",
    tags: ["lp-relations", "fundraising"],
  },
];

// ---------------------------------------------------------------------------
// AGENTS
// ---------------------------------------------------------------------------

const rawAgents: Agents[] = [
  {
    __schemaVersion: 2,
    id: AGT_1,
    name: "Deal Stall Detector",
    description:
      "Monitors deal entities for communication gaps and champion-silence patterns. Surfaces risks when follow-ups go unanswered beyond configured thresholds.",
    role: "risk-detector",
    status: "active",
    watchedEntityIds: [ENT_1, ENT_2],
    lastRunAt: "2026-05-14T06:00:00.000Z",
    config: { silenceThresholdDays: 7, velocityDropPercent: 50 },
    createdAt: "2026-02-01T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: AGT_2,
    name: "Portfolio Momentum Summarizer",
    description:
      "Generates weekly cross-entity momentum summaries: trajectory shifts, exhaust signal density, and at-risk entity count deltas.",
    role: "summarizer",
    status: "active",
    watchedEntityIds: [ENT_1, ENT_2, ENT_3, ENT_4, ENT_5, ENT_6],
    lastRunAt: "2026-05-13T07:00:00.000Z",
    config: { cadenceDays: 7, includeTrends: true },
    createdAt: "2026-01-15T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: AGT_3,
    name: "Task Router",
    description:
      "Auto-creates and routes tasks when a risk is surfaced or a decision is approved. Assigns based on entity owner and role-based rules.",
    role: "task-router",
    status: "active",
    watchedEntityIds: [ENT_1, ENT_2, ENT_3, ENT_6],
    lastRunAt: "2026-05-14T08:30:00.000Z",
    config: { maxTasksPerRun: 5 },
    createdAt: "2026-03-01T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: AGT_4,
    name: "Onboarding Process Runner",
    description:
      "Drives multi-entity onboarding playbook execution: tracks phase completion, surfaces blockers, and pings owners on overdue steps.",
    role: "process-runner",
    status: "active",
    watchedEntityIds: [ENT_4, ENT_5],
    lastRunAt: "2026-05-14T09:00:00.000Z",
    config: { playbookId: PBK_2 },
    createdAt: "2026-04-01T09:00:00.000Z",
  },
];

// ---------------------------------------------------------------------------
// EXHAUST
// ---------------------------------------------------------------------------

const rawExhaust: Exhaust[] = [
  {
    __schemaVersion: 2,
    id: EXH_1,
    entityId: ENT_1,
    source: "email",
    sourceApp: "gmail",
    title: "NovaBridge legal counsel OOO notification",
    summary:
      "Auto-reply from NovaBridge counsel: partner OOO, firm freeze on new matters until end of May. All contract review suspended.",
    participants: ["counsel@novabridge-law.com", "alice@sponge.so"],
    timestamp: "2026-05-08T11:30:00.000Z",
    sentiment: "negative",
    tags: ["legal", "blocker"],
  },
  {
    __schemaVersion: 2,
    id: EXH_2,
    entityId: ENT_2,
    source: "chat",
    sourceApp: "slack",
    title: "Internal: Meridian champion follow-up overdue",
    summary:
      "Sponge risk-detector flagged 14-day silence from VP Clinical Ops. Three follow-up messages sent via email and LinkedIn; zero response.",
    participants: ["ben@sponge.so"],
    timestamp: "2026-05-06T09:00:00.000Z",
    sentiment: "negative",
    tags: ["champion-risk", "silence"],
  },
  {
    __schemaVersion: 2,
    id: EXH_3,
    entityId: ENT_3,
    source: "email",
    sourceApp: "gmail",
    title: "Ironclad: MOU approval still pending — exec update",
    summary:
      "Email from Ironclad project sponsor confirming MOU is still in exec review queue. No timeline given. Project on hold.",
    participants: ["sponsor@ironclad.energy", "carmen@sponge.so"],
    timestamp: "2026-04-28T14:00:00.000Z",
    sentiment: "neutral",
    tags: ["mou", "stalled", "exec"],
  },
  {
    __schemaVersion: 2,
    id: EXH_4,
    entityId: ENT_5,
    source: "tracker",
    sourceApp: "linear",
    title: "PulseSync API integration — 7 of 9 tasks complete",
    summary:
      "Linear tracker: PulseSync engineering team closed 7 of 9 onboarding integration tasks. Remaining: webhooks config + production smoke-test.",
    participants: ["eng@pulsesync.io", "alice@sponge.so"],
    timestamp: "2026-05-13T15:00:00.000Z",
    sentiment: "positive",
    tags: ["onboarding", "progress"],
  },
  {
    __schemaVersion: 2,
    id: EXH_5,
    entityId: ENT_4,
    source: "crm",
    sourceApp: "hubspot",
    title: "Zenflow CRM rollout — HubSpot sync validated",
    summary:
      "HubSpot integration confirmed for Zenflow rollout. Deal stage field mapping tested; 98% field accuracy on test dataset.",
    participants: ["darius@sponge.so", "it@zenflow.co"],
    timestamp: "2026-05-10T11:00:00.000Z",
    sentiment: "positive",
    tags: ["crm", "integration", "validated"],
  },
  {
    __schemaVersion: 2,
    id: EXH_6,
    entityId: ENT_6,
    source: "call",
    sourceApp: "zoom",
    title: "Archon LP concentration review call",
    summary:
      "Quarterly LP call surfaced concentration concern: lead LP at 35% asks about dilution timeline. Fund team committed to Q3 diversification plan.",
    participants: ["lead-lp@archoncapital.com", "carmen@sponge.so"],
    timestamp: "2026-04-14T16:00:00.000Z",
    sentiment: "neutral",
    tags: ["lp-relations", "concentration"],
  },
];

// ---------------------------------------------------------------------------
// PLAYBOOKS
// ---------------------------------------------------------------------------

const rawPlaybooks: Playbooks[] = [
  {
    __schemaVersion: 2,
    id: PBK_1,
    name: "Deal — Executive Escalation",
    description:
      "Structured process for escalating a stalled or at-risk deal to executive sponsorship. Spans the AE, CEO/exec, and legal across multiple entities simultaneously.",
    applicableEntityTypes: ["deal"],
    steps: [
      {
        order: 0,
        title: "Identify escalation trigger",
        description:
          "Document the specific block: legal freeze / champion silence / procurement delay.",
        ownerRole: "ae",
        estimatedDays: 1,
      },
      {
        order: 1,
        title: "Brief executive sponsor",
        description:
          "Prepare 1-page brief and secure exec sponsor commitment to make a contact call.",
        ownerRole: "ae",
        estimatedDays: 2,
      },
      {
        order: 2,
        title: "Executive makes contact",
        description: "Exec calls/emails counterpart; outcome logged as exhaust in Sponge.",
        ownerRole: "ceo",
        estimatedDays: 3,
      },
      {
        order: 3,
        title: "Unblock gate — confirm resolution",
        description:
          "AE confirms block is resolved or escalation path updated; risk marked mitigated.",
        ownerRole: "ae",
        estimatedDays: 2,
      },
    ],
    tags: ["escalation", "deal", "executive"],
    createdAt: "2026-02-15T09:00:00.000Z",
    updatedAt: "2026-05-01T09:00:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: PBK_2,
    name: "Account — Onboarding Sprint",
    description:
      "Multi-entity onboarding process spanning technical integration, training, and go-live across multiple new accounts in parallel. Designed for 3-entity simultaneous kickoff.",
    applicableEntityTypes: ["account", "project"],
    steps: [
      {
        order: 0,
        title: "Technical kickoff",
        description:
          "Deliver API guide; confirm integration prerequisites with customer engineering.",
        ownerRole: "solutions-engineer",
        estimatedDays: 2,
      },
      {
        order: 1,
        title: "Integration build",
        description: "Customer builds integration; Sponge AE on standby for async Q&A.",
        ownerRole: "ae",
        estimatedDays: 5,
      },
      {
        order: 2,
        title: "Validation & smoke-test",
        description:
          "Run end-to-end smoke-test against production; sign off on data fidelity checks.",
        ownerRole: "solutions-engineer",
        estimatedDays: 2,
      },
      {
        order: 3,
        title: "Training session",
        description: "90-minute live training for end-users; record for async distribution.",
        ownerRole: "cs-lead",
        estimatedDays: 1,
      },
      {
        order: 4,
        title: "Go-live confirmation",
        description:
          "Customer confirms go-live; CS marks account active; entity trajectory set to accelerating.",
        ownerRole: "cs-lead",
        estimatedDays: 1,
      },
    ],
    tags: ["onboarding", "multi-entity", "account"],
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-05-05T09:00:00.000Z",
  },
];

// ---------------------------------------------------------------------------
// LINEAGE
// ---------------------------------------------------------------------------

const rawLineage: Lineage[] = [
  {
    __schemaVersion: 2,
    id: LIN_1,
    fromEntityId: ENT_1,
    toEntityId: ENT_1,
    relationshipType: "spawned",
    sourceArtifactKind: "decision",
    sourceArtifactId: DEC_1,
    description: "CEO escalation decision spawned the brief-CEO task (TSK_1).",
    createdAt: "2026-05-09T10:06:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: LIN_2,
    fromEntityId: ENT_2,
    toEntityId: ENT_2,
    relationshipType: "spawned",
    sourceArtifactKind: "decision",
    sourceArtifactId: DEC_2,
    description: "CMO escalation decision spawned the intro-call task (TSK_3).",
    createdAt: "2026-05-10T14:06:00.000Z",
  },
  {
    __schemaVersion: 2,
    id: LIN_3,
    fromEntityId: ENT_1,
    toEntityId: ENT_2,
    relationshipType: "depends-on",
    sourceArtifactKind: "exhaust",
    sourceArtifactId: EXH_1,
    description:
      "NovaBridge legal outcome depends on Meridian CMO relationship being activated (shared exec sponsor path).",
    createdAt: "2026-05-10T15:00:00.000Z",
  },
];

// ---------------------------------------------------------------------------
// PARSE AT MODULE LOAD — fails fast on malformed data
// ---------------------------------------------------------------------------

export const entities: Entities[] = rawEntities.map((e) => EntitiesSchema.parse(e));
export const risks: Risks[] = rawRisks.map((r) => RisksSchema.parse(r));
export const decisions: Decisions[] = rawDecisions.map((d) => DecisionsSchema.parse(d));
export const tasks: Tasks[] = rawTasks.map((t) => TasksSchema.parse(t));
export const agents: Agents[] = rawAgents.map((a) => AgentsSchema.parse(a));
export const exhaust: Exhaust[] = rawExhaust.map((e) => ExhaustSchema.parse(e));
export const playbooks: Playbooks[] = rawPlaybooks.map((p) => PlaybooksSchema.parse(p));
export const lineage: Lineage[] = rawLineage.map((l) => LineageSchema.parse(l));

// ---------------------------------------------------------------------------
// TYPED SEED OBJECT — scenes import this or the per-domain selectors below
// ---------------------------------------------------------------------------

export const seed = {
  entities,
  risks,
  decisions,
  tasks,
  agents,
  exhaust,
  playbooks,
  lineage,
} as const;

export type Seed = typeof seed;

// ---------------------------------------------------------------------------
// PER-DOMAIN SELECTOR HELPERS
// ---------------------------------------------------------------------------

/** All entities in the seed. */
export function getEntities(): Entities[] {
  return entities;
}

/** Single entity by id. Throws if not found (fast-fail for misconfigured selectors). */
export function getEntity(id: string): Entities {
  const found = entities.find((e) => e.id === id);
  if (!found) throw new Error(`seed: no entity with id "${id}"`);
  return found;
}

/** All risks belonging to an entity. */
export function getRisksFor(entityId: string): Risks[] {
  return risks.filter((r) => r.entityId === entityId);
}

/** Open risks (status === "open") for an entity. */
export function getOpenRisksFor(entityId: string): Risks[] {
  return risks.filter((r) => r.entityId === entityId && r.status === "open");
}

/** Tasks belonging to an entity. */
export function getTasksFor(entityId: string): Tasks[] {
  return tasks.filter((t) => t.entityId === entityId);
}

/** Decisions belonging to an entity. */
export function getDecisionsFor(entityId: string): Decisions[] {
  return decisions.filter((d) => d.entityId === entityId);
}

/** Exhaust items belonging to an entity, most-recent first. */
export function getExhaustFor(entityId: string): Exhaust[] {
  return exhaust
    .filter((e) => e.entityId === entityId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

/** Lineage edges originating from an entity. */
export function getLineageFrom(entityId: string): Lineage[] {
  return lineage.filter((l) => l.fromEntityId === entityId);
}

/** Agents that watch a given entity. */
export function getAgentsFor(entityId: string): Agents[] {
  return agents.filter((a) => a.watchedEntityIds.includes(entityId));
}

/**
 * Derived risk state for an entity using the hardened deriveRiskState with an
 * explicit exhaust signal (CF-W2-2 compliant — no legacy empty-array ambiguity).
 *
 * @param entityId - The entity to derive state for.
 */
export function getDerivedRiskState(entityId: string): "on-track" | "at-risk" {
  const entity = getEntity(entityId);
  const openRisks = getOpenRisksFor(entityId);
  const hasRecentExhaust = getExhaustFor(entityId).length > 0;
  return deriveRiskState(entity, openRisks, { hasRecentExhaust });
}

// Re-export ID constants so scenes can use them for route params without
// importing raw UUIDs inline (Bet-1: no literal UUIDs in scene source).
export const ENTITY_IDS = {
  NOVABRIDGE: ENT_1,
  MERIDIAN_HEALTH: ENT_2,
  IRONCLAD_RENEWABLES: ENT_3,
  ZENFLOW_CRM: ENT_4,
  PULSESYNC: ENT_5,
  ARCHON_CAPITAL: ENT_6,
} as const;

export type EntityId = (typeof ENTITY_IDS)[keyof typeof ENTITY_IDS];
