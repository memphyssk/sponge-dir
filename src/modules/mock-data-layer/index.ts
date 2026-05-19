/**
 * mock-data-layer — vendorable barrel.
 *
 * SD-2 Bet-3 credibility acceptance contract:
 *
 *   (i)  PRESENTER-DRIVEN progression — state advances ONLY via `advance()`.
 *        No timer, no autoplay, no polling. The presenter controls the
 *        beat on a live screen-share.
 *
 *   (ii) IN-FLIGHT CONTINUITY — every Transition exposes intermediate phases
 *        with `progress` in (0, 1) before the committed phase at progress === 1.
 *        A change is always observable as it happens; never an instant snap.
 *
 *   (iii) DETERMINISTIC IDEMPOTENT RESET — `reset()` reconstructs from the
 *         deep-frozen seed state. Two successive reset() calls return
 *         structurally equal snapshots; no drift between takes.
 *
 * NEGATIVE AC (SD-2): NO live data, NO LLM, NO backend, NO network.
 * This module is a pure typed in-memory state machine.
 *
 * Vendoring boundary (M3/M4 boundary note):
 *   This barrel is the ONLY import surface for consumers. W2+ scene wiring
 *   imports from here; never from state-machine.ts, scene-states.ts, or
 *   seed-data.ts directly.
 */

// ---------------------------------------------------------------------------
// State machine engine (type-level exports; consumers bind to SceneStateMachine)
// ---------------------------------------------------------------------------

export type { MachineSnapshot, Transition, TransitionPhase } from "./state-machine.js";
export { SceneStateMachine } from "./state-machine.js";

// ---------------------------------------------------------------------------
// Per-scene machines (presenter-driven, SD-2-compliant)
// ---------------------------------------------------------------------------

export {
  agentMachine,
  buildEntityDetailMachine,
  buildEntityDetailMachineFrom,
  buildSceneMachines,
  crmMockMachine,
  emailMockMachine,
  entityDetailMachine,
  getMachineForScene,
  portfolioMachine,
  riskFeedMachine,
  SCENE_MACHINES,
  slackMockMachine,
  taskMachine,
} from "./scene-states.js";

// ---------------------------------------------------------------------------
// Per-scene state types (typed consumption surface for W2 wiring)
// ---------------------------------------------------------------------------

export type {
  AgentSceneState,
  EntityDetailSceneState,
  IntegrationMockState,
  PortfolioSceneState,
  RiskFeedSceneState,
  SceneMachineId,
  SceneMachineSet,
  SceneStateMap,
  TaskSceneState,
} from "./scene-states.js";

// ---------------------------------------------------------------------------
// Seeded domain data (scenes that render static lists import from here)
// ---------------------------------------------------------------------------

// UUID constants (stable FKs across modules — tests and scenes import these)
export {
  AGT_1,
  AGT_2,
  AGT_3,
  AGT_4,
  DEC_1,
  DEC_2,
  DEC_3,
  DEC_4,
  ENT_1,
  ENT_2,
  ENT_3,
  ENT_4,
  ENT_5,
  ENT_6,
  EXH_1,
  EXH_2,
  EXH_3,
  EXH_4,
  EXH_5,
  EXH_6,
  LIN_1,
  LIN_2,
  LIN_3,
  PBK_1,
  PBK_2,
  RSK_1,
  RSK_2,
  RSK_3,
  RSK_4,
  RSK_5,
  SEED_AGENTS,
  SEED_DECISIONS,
  SEED_ENTITIES,
  SEED_EXHAUST,
  SEED_LINEAGE,
  SEED_PLAYBOOKS,
  SEED_RISKS,
  SEED_TASKS,
  TSK_1,
  TSK_2,
  TSK_3,
  TSK_4,
  TSK_5,
  TSK_6,
  TSK_7,
  TSK_8,
  USER_A,
  USER_B,
  USER_C,
  USER_D,
} from "./seed-data.js";
