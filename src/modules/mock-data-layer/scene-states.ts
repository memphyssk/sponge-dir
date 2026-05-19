/**
 * mock-data-layer/scene-states.ts — per-scene typed state + SD-2 transitions.
 *
 * Each exported `SceneStateMachine` instance is the canonical state source for
 * its scene. Consumers (W2+ scene components) call:
 *   machine.snapshot()  — read current state
 *   machine.advance()   — presenter-driven progression (SD-2 i)
 *   machine.reset()     — return to seeded state (SD-2 iii)
 *
 * SD-2 design constraints applied here:
 *   (i)  NO timer/autoplay anywhere in this file — progression is purely via
 *        advance() calls driven by the presenter.
 *   (ii) Every Transition has at least two phases: one with progress < 1
 *        (intermediate/in-flight) and one with progress === 1 (committed).
 *        This guarantees the "observable as it happens" continuity contract.
 *   (iii) The seed state passed to SceneStateMachine is deep-frozen at
 *        construction; reset() reconstructs from it deterministically.
 *
 * F1 / 3.3 AC-1 seam: buildSceneMachines(data: CustomerData) derives ALL
 * per-scene seeded state from the loaded per-customer CustomerData. Two
 * distinct CustomerData inputs produce demonstrably distinct seeded state.
 * The module-level singleton machines (portfolioMachine, etc.) are built from
 * the static SEED_* constants via STATIC_SEED_DATA — M2 behaviour unchanged.
 */

import type { CustomerData } from "../config-loader/index.js";
import type { Agents, Entities, Exhaust, Risks, Tasks } from "../data-schema/index.js";
import { EntitiesSchema } from "../data-schema/index.js";
import {
  ENT_1,
  SEED_AGENTS,
  SEED_ENTITIES,
  SEED_EXHAUST,
  SEED_RISKS,
  SEED_TASKS,
} from "./seed-data.js";
import type { Transition } from "./state-machine.js";
import { SceneStateMachine } from "./state-machine.js";

// ---------------------------------------------------------------------------
// Static seed shim — wraps the module-level SEED_* constants as CustomerData
// so the singleton machines below remain M2-compatible while sharing the same
// buildSceneMachines() code path.
// ---------------------------------------------------------------------------

/**
 * STATIC_SEED_DATA — wraps the existing SEED_* constants as CustomerData.
 *
 * Used internally to construct the module-level singleton machines. This means
 * buildSceneMachines(STATIC_SEED_DATA) produces the same seeded state as the
 * prior hardcoded machine definitions, preserving M2 compat with zero scene rewrite.
 */
const STATIC_SEED_DATA: CustomerData = {
  entities: [...SEED_ENTITIES],
  risks: [...SEED_RISKS],
  decisions: [],
  tasks: [...SEED_TASKS],
  agents: [...SEED_AGENTS],
  exhaust: [...SEED_EXHAUST],
  playbooks: [],
  lineage: [],
};

// ---------------------------------------------------------------------------
// Fallback synthetic entity — used when CustomerData has no entities
// ---------------------------------------------------------------------------

function makeFallbackEntity(id: string): Entities {
  return EntitiesSchema.parse({
    __schemaVersion: 2,
    id,
    name: id,
    type: "deal",
    status: "active",
    trajectory: "stable",
    riskState: "on-track",
    ownerId: "00000000-0000-0000-0000-000000000001",
    tags: [],
    metadata: {},
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
}

// ---------------------------------------------------------------------------
// Per-scene state type definitions
// ---------------------------------------------------------------------------

/** State shape for the portfolio overview scene. */
export type PortfolioSceneState = {
  /** All entities visible in the portfolio grid. */
  readonly entities: readonly Entities[];
  /**
   * Currently highlighted entity id for the risk-drill-down narrative moment.
   * Null when no entity is highlighted (initial state).
   */
  readonly highlightedEntityId: string | null;
  /**
   * Risks surfaced for the highlighted entity.
   * Empty until the presenter advances to the risk-reveal phase.
   */
  readonly surfacedRisks: readonly Risks[];
};

/** State shape for the risk feed scene. */
export type RiskFeedSceneState = {
  /** All risks in the feed (initially all open risks). */
  readonly risks: readonly Risks[];
  /** Exhaust items associated with the selected risk. */
  readonly linkedExhaust: readonly Exhaust[];
  /** The risk card currently expanded for detail. */
  readonly expandedRiskId: string | null;
};

/** State shape for the task assignment scene. */
export type TaskSceneState = {
  readonly tasks: readonly Tasks[];
  /** When true, the "dispatch" animation is running (agent routing the task). */
  readonly isDispatching: boolean;
  /** The task id most recently dispatched. */
  readonly lastDispatchedTaskId: string | null;
};

/** State shape for the agent dispatch scene. */
export type AgentSceneState = {
  readonly agents: readonly Agents[];
  /** Agent currently running its detection pass. */
  readonly runningAgentId: string | null;
  /** Findings surfaced by the running agent. */
  readonly findings: readonly string[];
};

/** State shape for the entity detail scene. */
export type EntityDetailSceneState = {
  readonly entity: Entities;
  readonly risks: readonly Risks[];
  readonly tasks: readonly Tasks[];
  readonly exhaust: readonly Exhaust[];
};

/** Minimal state for integration mock scenes (Slack, Email, CRM). */
export type IntegrationMockState = {
  readonly entityId: string;
  readonly entityName: string;
  readonly risks: readonly Risks[];
  readonly tasks: readonly Tasks[];
  readonly exhaust: readonly Exhaust[];
};

// ---------------------------------------------------------------------------
// SceneMachineSet — the full collection of per-scene machines for one customer
// ---------------------------------------------------------------------------

/**
 * SceneMachineSet — all per-scene machines derived from one CustomerData.
 *
 * Returned by buildSceneMachines(). Each field is a SceneStateMachine whose
 * seeded state is derived from the CustomerData passed at construction time.
 * Two distinct CustomerData inputs → two distinct SceneMachineSet outputs.
 */
export type SceneMachineSet = {
  portfolioMachine: SceneStateMachine<PortfolioSceneState>;
  riskFeedMachine: SceneStateMachine<RiskFeedSceneState>;
  taskMachine: SceneStateMachine<TaskSceneState>;
  agentMachine: SceneStateMachine<AgentSceneState>;
  entityDetailMachine: SceneStateMachine<EntityDetailSceneState>;
  slackMockMachine: SceneStateMachine<IntegrationMockState>;
  emailMockMachine: SceneStateMachine<IntegrationMockState>;
  crmMockMachine: SceneStateMachine<IntegrationMockState>;
};

// ---------------------------------------------------------------------------
// buildSceneMachines — F1 / 3.3 AC-1 factory
// ---------------------------------------------------------------------------

/**
 * buildSceneMachines — derive all per-scene state machines from a CustomerData.
 *
 * This is the F1 seam: mock-data-layer now derives seeded per-scene state from
 * the loaded CustomerData (from config-loader), NOT from a module-static constant.
 * Two distinct CustomerData inputs produce demonstrably different seeded state
 * (e.g. different entity names appear in portfolioMachine's seed).
 *
 * SD-2 guarantees are preserved:
 *   (i)  Only advance() drives state — no timer, no autoplay.
 *   (ii) Every Transition has ≥1 phase with progress < 1 (in-flight continuity).
 *   (iii) deepFreeze is applied at SceneStateMachine construction; reset() is
 *         deterministic and idempotent.
 *
 * B-6 #2/#3 are preserved: deepFreeze recurses unconditionally (no isFrozen
 * early-return); the entire transition graph + seed are frozen at construction.
 *
 * Edge cases from 3.3 spec:
 *   - reset mid-transition → exact seeded state (handled by SceneStateMachine)
 *   - advance past last → idempotent no-op (handled by SceneStateMachine)
 *   - CustomerData with no entities → falls back to a synthetic entity (never throws)
 *
 * Entity selection strategy: picks the first at-risk entity as the narrative anchor.
 * Falls back to first entity, then a synthetic fallback if domains are empty.
 */
export function buildSceneMachines(data: CustomerData): SceneMachineSet {
  const entities: readonly Entities[] = data.entities;
  const allRisks: readonly Risks[] = data.risks;
  const allTasks: readonly Tasks[] = data.tasks;
  const allAgents: readonly Agents[] = data.agents;
  const allExhaust: readonly Exhaust[] = data.exhaust;

  // ---------------------------------------------------------------------------
  // Entity selection — pick first available entity for narrative anchor
  // ---------------------------------------------------------------------------

  const primaryEntity: Entities =
    entities.find((e) => e.riskState === "at-risk") ??
    entities[0] ??
    makeFallbackEntity("00000000-0000-0000-0001-000000000001");

  const secondaryEntity: Entities =
    entities.find((e) => e.id !== primaryEntity.id && e.riskState === "at-risk") ??
    entities.find((e) => e.id !== primaryEntity.id) ??
    makeFallbackEntity("00000000-0000-0000-0001-000000000002");

  const tertiaryEntity: Entities =
    entities.find((e) => e.id !== primaryEntity.id && e.id !== secondaryEntity.id) ??
    makeFallbackEntity("00000000-0000-0000-0001-000000000003");

  // ---------------------------------------------------------------------------
  // Risk / exhaust selection — first open risks for narrative entities
  // ---------------------------------------------------------------------------

  const openRisks: readonly Risks[] = allRisks.filter((r) => r.status === "open");
  const primaryRisks: readonly Risks[] = openRisks.filter((r) => r.entityId === primaryEntity.id);

  const primaryRisk: Risks | undefined = primaryRisks[0] ?? openRisks[0];
  const secondaryRisk: Risks | undefined = primaryRisks[1] ?? openRisks[1];

  const primaryExhaust: readonly Exhaust[] = allExhaust.filter(
    (x) => x.entityId === primaryEntity.id,
  );

  const exhaustForRisk: Exhaust | undefined =
    primaryRisk !== undefined
      ? (allExhaust.find(
          (x) => x.entityId === primaryRisk.entityId && primaryRisk.sourceExhaustIds.includes(x.id),
        ) ?? primaryExhaust[0])
      : primaryExhaust[0];

  const secondExhaustForRisk: Exhaust | undefined =
    primaryExhaust.find((x) => x.id !== exhaustForRisk?.id) ?? allExhaust[1];

  // ---------------------------------------------------------------------------
  // Agent / task selection
  // ---------------------------------------------------------------------------

  const primaryAgent: Agents | undefined =
    allAgents.find((a) => a.watchedEntityIds.includes(primaryEntity.id)) ?? allAgents[0];

  const secondaryAgent: Agents | undefined =
    allAgents.find((a) => a.id !== primaryAgent?.id) ?? allAgents[1];

  const firstTask: Tasks | undefined =
    allTasks.find((t) => t.entityId === primaryEntity.id) ?? allTasks[0];

  // ---------------------------------------------------------------------------
  // Portfolio scene
  // ---------------------------------------------------------------------------

  const portfolioSeed: PortfolioSceneState = {
    entities,
    highlightedEntityId: null,
    surfacedRisks: [],
  };

  const portfolioTransitions: readonly Transition<PortfolioSceneState>[] = [
    {
      id: "highlight-entity",
      name: "Highlight at-risk entity",
      phases: [
        {
          label: "entity-focusing",
          progress: 0.4,
          state: {
            entities,
            highlightedEntityId: primaryEntity.id,
            surfacedRisks: [],
          },
        },
        {
          label: "entity-focused",
          progress: 1,
          state: {
            entities,
            highlightedEntityId: primaryEntity.id,
            surfacedRisks: [],
          },
        },
      ],
    },
    {
      id: "surface-risks",
      name: "Surface entity risks from exhaust",
      phases: [
        {
          label: "scanning-exhaust",
          progress: 0.3,
          state: {
            entities,
            highlightedEntityId: primaryEntity.id,
            surfacedRisks: [],
          },
        },
        {
          label: "first-risk-found",
          progress: 0.7,
          state: {
            entities,
            highlightedEntityId: primaryEntity.id,
            surfacedRisks: primaryRisk !== undefined ? [primaryRisk] : [],
          },
        },
        {
          label: "risks-surfaced",
          progress: 1,
          state: {
            entities,
            highlightedEntityId: primaryEntity.id,
            surfacedRisks:
              primaryRisk !== undefined && secondaryRisk !== undefined
                ? [primaryRisk, secondaryRisk]
                : primaryRisk !== undefined
                  ? [primaryRisk]
                  : [],
          },
        },
      ],
    },
  ];

  const portfolioMachine = new SceneStateMachine<PortfolioSceneState>(
    portfolioSeed,
    portfolioTransitions,
  );

  // ---------------------------------------------------------------------------
  // Risk feed scene
  // ---------------------------------------------------------------------------

  const riskFeedSeed: RiskFeedSceneState = {
    risks: openRisks,
    linkedExhaust: [],
    expandedRiskId: null,
  };

  const riskFeedTransitions: readonly Transition<RiskFeedSceneState>[] = [
    {
      id: "expand-risk",
      name: "Expand critical risk card",
      phases: [
        {
          label: "risk-expanding",
          progress: 0.5,
          state: {
            risks: openRisks,
            linkedExhaust: [],
            expandedRiskId: primaryRisk?.id ?? null,
          },
        },
        {
          label: "risk-expanded",
          progress: 1,
          state: {
            risks: openRisks,
            linkedExhaust: [],
            expandedRiskId: primaryRisk?.id ?? null,
          },
        },
      ],
    },
    {
      id: "surface-exhaust",
      name: "Surface exhaust source for risk",
      phases: [
        {
          label: "exhaust-loading",
          progress: 0.4,
          state: {
            risks: openRisks,
            linkedExhaust: [],
            expandedRiskId: primaryRisk?.id ?? null,
          },
        },
        {
          label: "exhaust-partial",
          progress: 0.75,
          state: {
            risks: openRisks,
            linkedExhaust: exhaustForRisk !== undefined ? [exhaustForRisk] : [],
            expandedRiskId: primaryRisk?.id ?? null,
          },
        },
        {
          label: "exhaust-surfaced",
          progress: 1,
          state: {
            risks: openRisks,
            linkedExhaust:
              exhaustForRisk !== undefined && secondExhaustForRisk !== undefined
                ? [exhaustForRisk, secondExhaustForRisk]
                : exhaustForRisk !== undefined
                  ? [exhaustForRisk]
                  : [],
            expandedRiskId: primaryRisk?.id ?? null,
          },
        },
      ],
    },
  ];

  const riskFeedMachine = new SceneStateMachine<RiskFeedSceneState>(
    riskFeedSeed,
    riskFeedTransitions,
  );

  // ---------------------------------------------------------------------------
  // Task scene
  // ---------------------------------------------------------------------------

  const taskSeed: TaskSceneState = {
    tasks: allTasks,
    isDispatching: false,
    lastDispatchedTaskId: null,
  };

  const taskTransitions: readonly Transition<TaskSceneState>[] = [
    {
      id: "dispatch-task",
      name: "Dispatch escalation task to owner",
      phases: [
        {
          label: "dispatch-initiated",
          progress: 0.3,
          state: {
            tasks: allTasks,
            isDispatching: true,
            lastDispatchedTaskId: firstTask?.id ?? null,
          },
        },
        {
          label: "dispatch-routing",
          progress: 0.7,
          state: {
            tasks:
              firstTask !== undefined
                ? allTasks.map((t) =>
                    t.id === firstTask.id ? { ...t, status: "in-progress" as const } : t,
                  )
                : allTasks,
            isDispatching: true,
            lastDispatchedTaskId: firstTask?.id ?? null,
          },
        },
        {
          label: "dispatch-complete",
          progress: 1,
          state: {
            tasks:
              firstTask !== undefined
                ? allTasks.map((t) =>
                    t.id === firstTask.id ? { ...t, status: "in-progress" as const } : t,
                  )
                : allTasks,
            isDispatching: false,
            lastDispatchedTaskId: firstTask?.id ?? null,
          },
        },
      ],
    },
  ];

  const taskMachine = new SceneStateMachine<TaskSceneState>(taskSeed, taskTransitions);

  // ---------------------------------------------------------------------------
  // Agent scene
  // ---------------------------------------------------------------------------

  const agentSeed: AgentSceneState = {
    agents: allAgents,
    runningAgentId: null,
    findings: [],
  };

  const primaryEntityName = primaryEntity.name;

  const agentTransitions: readonly Transition<AgentSceneState>[] = [
    {
      id: "dispatch-agent",
      name: "Dispatch risk-detector agent",
      phases: [
        {
          label: "agent-dispatched",
          progress: 0.25,
          state: {
            agents:
              primaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === primaryAgent.id ? { ...a, status: "active" as const } : a,
                  )
                : allAgents,
            runningAgentId: primaryAgent?.id ?? null,
            findings: [],
          },
        },
        {
          label: "agent-scanning",
          progress: 0.6,
          state: {
            agents:
              primaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === primaryAgent.id ? { ...a, status: "active" as const } : a,
                  )
                : allAgents,
            runningAgentId: primaryAgent?.id ?? null,
            findings: [`Scanning ${primaryEntityName} exhaust streams…`],
          },
        },
        {
          label: "agent-found-signal",
          progress: 0.85,
          state: {
            agents:
              primaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === primaryAgent.id ? { ...a, status: "active" as const } : a,
                  )
                : allAgents,
            runningAgentId: primaryAgent?.id ?? null,
            findings: [
              `Scanning ${primaryEntityName} exhaust streams…`,
              primaryRisk !== undefined
                ? `Signal: ${primaryRisk.title}`
                : `Signal detected in ${primaryEntityName}.`,
            ],
          },
        },
        {
          label: "agent-complete",
          progress: 1,
          state: {
            agents:
              primaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === primaryAgent.id
                      ? {
                          ...a,
                          status: "active" as const,
                          lastRunAt: "2026-05-15T10:00:00.000Z",
                        }
                      : a,
                  )
                : allAgents,
            runningAgentId: null,
            findings: [
              `Scanning ${primaryEntityName} exhaust streams…`,
              primaryRisk !== undefined
                ? `Signal: ${primaryRisk.title}`
                : `Signal detected in ${primaryEntityName}.`,
              firstTask !== undefined
                ? `Risk surfaced → ${firstTask.title} dispatched.`
                : `Risk surfaced and task dispatched.`,
            ],
          },
        },
      ],
    },
    {
      id: "show-portfolio-agent",
      name: "Show portfolio momentum summariser running",
      phases: [
        {
          label: "summariser-queued",
          progress: 0.5,
          state: {
            agents:
              secondaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === secondaryAgent.id ? { ...a, status: "active" as const } : a,
                  )
                : allAgents,
            runningAgentId: secondaryAgent?.id ?? null,
            findings: [
              `Scanning ${primaryEntityName} exhaust streams…`,
              primaryRisk !== undefined
                ? `Signal: ${primaryRisk.title}`
                : `Signal detected in ${primaryEntityName}.`,
              firstTask !== undefined
                ? `Risk surfaced → ${firstTask.title} dispatched.`
                : `Risk surfaced and task dispatched.`,
            ],
          },
        },
        {
          label: "summariser-running",
          progress: 1,
          state: {
            agents:
              secondaryAgent !== undefined
                ? allAgents.map((a) =>
                    a.id === secondaryAgent.id
                      ? {
                          ...a,
                          status: "active" as const,
                          lastRunAt: "2026-05-15T10:01:00.000Z",
                        }
                      : a,
                  )
                : allAgents,
            runningAgentId: null,
            findings: [
              `Scanning ${primaryEntityName} exhaust streams…`,
              primaryRisk !== undefined
                ? `Signal: ${primaryRisk.title}`
                : `Signal detected in ${primaryEntityName}.`,
              firstTask !== undefined
                ? `Risk surfaced → ${firstTask.title} dispatched.`
                : `Risk surfaced and task dispatched.`,
              `Portfolio summary generated and dispatched to #portfolio-updates.`,
            ],
          },
        },
      ],
    },
  ];

  const agentMachine = new SceneStateMachine<AgentSceneState>(agentSeed, agentTransitions);

  // ---------------------------------------------------------------------------
  // Entity detail machine (default: primary entity)
  // ---------------------------------------------------------------------------

  const entityDetailMachine = _buildEntityDetailMachineFromData(data, primaryEntity.id);

  // ---------------------------------------------------------------------------
  // Integration mock scenes (Slack / Email / CRM) — static, no transitions
  // ---------------------------------------------------------------------------

  const slackMockMachine = new SceneStateMachine<IntegrationMockState>(
    {
      entityId: primaryEntity.id,
      entityName: primaryEntity.name,
      risks: allRisks.filter((r) => r.entityId === primaryEntity.id),
      tasks: allTasks.filter((t) => t.entityId === primaryEntity.id),
      exhaust: allExhaust.filter((x) => x.entityId === primaryEntity.id),
    },
    [],
  );

  const emailEntityId =
    entities.find((e) => e.id !== primaryEntity.id && e.riskState === "at-risk")?.id ??
    tertiaryEntity.id;

  const emailMockMachine = new SceneStateMachine<IntegrationMockState>(
    {
      entityId: emailEntityId,
      entityName: entities.find((e) => e.id === emailEntityId)?.name ?? emailEntityId,
      risks: allRisks.filter((r) => r.entityId === emailEntityId),
      tasks: allTasks.filter((t) => t.entityId === emailEntityId),
      exhaust: allExhaust.filter((x) => x.entityId === emailEntityId),
    },
    [],
  );

  const crmEntityId =
    entities.find((e) => e.id !== primaryEntity.id && e.id !== emailEntityId)?.id ??
    secondaryEntity.id;

  const crmMockMachine = new SceneStateMachine<IntegrationMockState>(
    {
      entityId: crmEntityId,
      entityName: entities.find((e) => e.id === crmEntityId)?.name ?? crmEntityId,
      risks: allRisks.filter((r) => r.entityId === crmEntityId),
      tasks: allTasks.filter((t) => t.entityId === crmEntityId),
      exhaust: allExhaust.filter((x) => x.entityId === crmEntityId),
    },
    [],
  );

  return {
    portfolioMachine,
    riskFeedMachine,
    taskMachine,
    agentMachine,
    entityDetailMachine,
    slackMockMachine,
    emailMockMachine,
    crmMockMachine,
  };
}

// ---------------------------------------------------------------------------
// buildEntityDetailMachine — public factory for a specific entity by id
// ---------------------------------------------------------------------------

/**
 * buildEntityDetailMachine — construct a state machine for a specific entity.
 *
 * The entity-detail route requires a concrete entityId (requiresEntityId: true
 * in the scene catalog). The runtime passes an entityId resolved from the URL
 * param; this factory constructs the machine for that entity.
 *
 * Falls back to ENT_1 if the requested entity is not in the seed (presenter
 * safety net — never throws on unknown id).
 *
 * Uses the module-level static SEED_* constants (M2 compat). For CustomerData-
 * derived entity detail machines, use buildEntityDetailMachineFrom(data, entityId).
 */
export function buildEntityDetailMachine(
  entityId: string,
): SceneStateMachine<EntityDetailSceneState> {
  const entity =
    SEED_ENTITIES.find((e) => e.id === entityId) ??
    SEED_ENTITIES.find((e) => e.id === ENT_1) ??
    SEED_ENTITIES[0] ??
    makeFallbackEntity(entityId);
  const entityRisks = SEED_RISKS.filter((r) => r.entityId === entity.id);
  const entityTasks = SEED_TASKS.filter((t) => t.entityId === entity.id);
  const entityExhaust = SEED_EXHAUST.filter((x) => x.entityId === entity.id);
  return _buildEntityDetailMachineFromArrays(entity, entityRisks, entityTasks, entityExhaust);
}

/**
 * buildEntityDetailMachineFrom — construct an entity detail machine from CustomerData.
 *
 * For use when the runtime has a loaded CustomerData (F1 seam). Falls back to
 * the first entity in data if entityId is not found.
 */
export function buildEntityDetailMachineFrom(
  data: CustomerData,
  entityId: string,
): SceneStateMachine<EntityDetailSceneState> {
  return _buildEntityDetailMachineFromData(data, entityId);
}

function _buildEntityDetailMachineFromData(
  data: CustomerData,
  entityId: string,
): SceneStateMachine<EntityDetailSceneState> {
  const entity =
    data.entities.find((e) => e.id === entityId) ??
    data.entities[0] ??
    makeFallbackEntity(entityId);
  const entityRisks = data.risks.filter((r) => r.entityId === entity.id);
  const entityTasks = data.tasks.filter((t) => t.entityId === entity.id);
  const entityExhaust = data.exhaust.filter((x) => x.entityId === entity.id);
  return _buildEntityDetailMachineFromArrays(entity, entityRisks, entityTasks, entityExhaust);
}

function _buildEntityDetailMachineFromArrays(
  entity: Entities,
  entityRisks: readonly Risks[],
  entityTasks: readonly Tasks[],
  entityExhaust: readonly Exhaust[],
): SceneStateMachine<EntityDetailSceneState> {
  const seed: EntityDetailSceneState = {
    entity,
    risks: [],
    tasks: [],
    exhaust: [],
  };

  const transitions: readonly Transition<EntityDetailSceneState>[] = [
    {
      id: "load-risks",
      name: "Surface entity risks",
      phases: [
        {
          label: "risks-loading",
          progress: 0.5,
          state: { entity, risks: [], tasks: [], exhaust: [] },
        },
        {
          label: "risks-loaded",
          progress: 1,
          state: { entity, risks: entityRisks, tasks: [], exhaust: [] },
        },
      ],
    },
    {
      id: "load-tasks",
      name: "Surface entity tasks",
      phases: [
        {
          label: "tasks-loading",
          progress: 0.5,
          state: { entity, risks: entityRisks, tasks: [], exhaust: [] },
        },
        {
          label: "tasks-loaded",
          progress: 1,
          state: { entity, risks: entityRisks, tasks: entityTasks, exhaust: [] },
        },
      ],
    },
    {
      id: "load-exhaust",
      name: "Surface entity exhaust streams",
      phases: [
        {
          label: "exhaust-loading",
          progress: 0.5,
          state: { entity, risks: entityRisks, tasks: entityTasks, exhaust: [] },
        },
        {
          label: "exhaust-loaded",
          progress: 1,
          state: { entity, risks: entityRisks, tasks: entityTasks, exhaust: entityExhaust },
        },
      ],
    },
  ];

  return new SceneStateMachine<EntityDetailSceneState>(seed, transitions);
}

// ---------------------------------------------------------------------------
// Module-level singleton machines — built from the static SEED_* constants
// (M2-compat: scenes that import these directly continue to work unchanged)
// ---------------------------------------------------------------------------

const _defaultMachines = buildSceneMachines(STATIC_SEED_DATA);

/**
 * portfolioMachine — the portfolio overview scene state machine.
 *
 * Presenter narrative:
 *   seed  → "Here's your full portfolio at a glance"
 *   step1 → focus NovaBridge (at-risk entity highlighted)
 *   step2 → Sponge surfaces risks from exhaust streams
 */
export const portfolioMachine: SceneStateMachine<PortfolioSceneState> =
  _defaultMachines.portfolioMachine;

/**
 * riskFeedMachine — the risk feed scene state machine.
 *
 * Presenter narrative:
 *   seed  → "Risks forming before they hit the forecast"
 *   step1 → expand the critical NovaBridge risk
 *   step2 → surface the email exhaust that surfaced the risk
 */
export const riskFeedMachine: SceneStateMachine<RiskFeedSceneState> =
  _defaultMachines.riskFeedMachine;

/**
 * taskMachine — the task assignment scene state machine.
 *
 * Presenter narrative:
 *   seed  → "Write side: dispatching work with context attached"
 *   step1 → dispatch TSK_1 to Alice with the escalation exhaust attached
 */
export const taskMachine: SceneStateMachine<TaskSceneState> = _defaultMachines.taskMachine;

/**
 * agentMachine — the agent dispatch scene state machine.
 *
 * Presenter narrative:
 *   seed  → "Agents watching your entities"
 *   step1 → dispatch risk-detector, watch it scan and surface a risk
 *   step2 → portfolio summariser runs — shows cross-entity agent coverage
 */
export const agentMachine: SceneStateMachine<AgentSceneState> = _defaultMachines.agentMachine;

/**
 * entityDetailMachine — the default entity detail machine (ENT_1: NovaBridge Series B).
 *
 * Pre-constructed so tests and the default demo can import it directly without
 * calling buildEntityDetailMachine(). The runtime may call buildEntityDetailMachine()
 * with a different entityId for other entities.
 */
export const entityDetailMachine: SceneStateMachine<EntityDetailSceneState> =
  _defaultMachines.entityDetailMachine;

/** slackMockMachine — static Slack integration scene (no transitions). */
export const slackMockMachine: SceneStateMachine<IntegrationMockState> =
  _defaultMachines.slackMockMachine;

/** emailMockMachine — static Email digest scene (no transitions). */
export const emailMockMachine: SceneStateMachine<IntegrationMockState> =
  _defaultMachines.emailMockMachine;

/** crmMockMachine — static CRM sidebar scene (no transitions). */
export const crmMockMachine: SceneStateMachine<IntegrationMockState> =
  _defaultMachines.crmMockMachine;

// ---------------------------------------------------------------------------
// Machine registry — consumed by the runtime to look up a machine by scene id
// ---------------------------------------------------------------------------

/**
 * SCENE_MACHINES — map from scene catalog id to its state machine.
 *
 * The runtime (W2 wiring) looks up a machine by scene id. Entity-detail is
 * not in this map because it requires an entityId param; use
 * buildEntityDetailMachine() for that route.
 *
 * Consumer: W2 runtime; mock-data-layer index.ts barrel.
 */
export const SCENE_MACHINES = {
  portfolio: portfolioMachine,
  risks: riskFeedMachine,
  tasks: taskMachine,
  agents: agentMachine,
  "entity-detail": entityDetailMachine,
  "slack-mock": slackMockMachine,
  "email-mock": emailMockMachine,
  "crm-mock": crmMockMachine,
} as const;

/** Union of all scene ids that have a registered machine. */
export type SceneMachineId = keyof typeof SCENE_MACHINES;

/**
 * getMachineForScene — look up a state machine by scene catalog id.
 *
 * Returns undefined for unknown ids (not silent — callers should handle).
 * For "entity-detail" returns the default ENT_1 machine; use
 * buildEntityDetailMachine() to get a machine for a specific entity.
 */
export function getMachineForScene(
  sceneId: string,
): (typeof SCENE_MACHINES)[SceneMachineId] | undefined {
  if (sceneId in SCENE_MACHINES) {
    return SCENE_MACHINES[sceneId as SceneMachineId];
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Per-scene state type map — for typed consumption without casting
// ---------------------------------------------------------------------------

/**
 * SceneStateMap — maps each scene id to its typed state shape.
 *
 * Consumers use this to get the correct TState without a cast:
 *   const machine = SCENE_MACHINES.portfolio;
 *   const snapshot = machine.snapshot(); // typed as MachineSnapshot<PortfolioSceneState>
 */
export type SceneStateMap = {
  portfolio: PortfolioSceneState;
  risks: RiskFeedSceneState;
  tasks: TaskSceneState;
  agents: AgentSceneState;
  "entity-detail": EntityDetailSceneState;
  "slack-mock": IntegrationMockState;
  "email-mock": IntegrationMockState;
  "crm-mock": IntegrationMockState;
};

// ---------------------------------------------------------------------------
// Re-export seed UUID constants for consumers that import them from scene-states
// (Tests and scenes that previously imported AGT_1, ENT_1, etc. from this module)
// ---------------------------------------------------------------------------

export {
  AGT_1,
  AGT_2,
  ENT_1,
  ENT_2,
  ENT_6,
  EXH_1,
  EXH_2,
  RSK_1,
  RSK_2,
  TSK_1,
} from "./seed-data.js";
