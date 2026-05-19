/**
 * data-schema — single source of truth for all domain Zod schemas and
 * inferred TypeScript types. Bottom of the dependency graph: imports nothing
 * outside this module; every other module imports from here.
 *
 * DATA_SCHEMA_VERSION is the change-safety mechanism: consumers that vendor
 * these types can assert the version at runtime to detect drift.
 *
 * __schemaVersion 2 additions (BOARD V-2-schema-underspec-wave-2, Option A):
 *   entities: trajectory (required), riskState (optional), deriveRiskState()
 *   exhaust:  sourceApp (optional), sourceChannelToApp map
 *   all domains: __schemaVersion literal bumped 1→2
 */

export const DATA_SCHEMA_VERSION = 2;

export type { Agents } from "./agents.js";
export { AgentsSchema } from "./agents.js";
export type { Decisions } from "./decisions.js";
export { DecisionsSchema } from "./decisions.js";
export type { DeriveRiskStateOpts, Entities } from "./entities.js";
export { deriveRiskState, EntitiesSchema } from "./entities.js";
export type { Exhaust } from "./exhaust.js";
export { ExhaustSchema, sourceChannelToApp } from "./exhaust.js";
export type { Lineage } from "./lineage.js";
export { LineageSchema } from "./lineage.js";
export type { Playbooks } from "./playbooks.js";
export { PlaybooksSchema } from "./playbooks.js";
export type { Risks } from "./risks.js";
export { RisksSchema } from "./risks.js";
export type { Tasks } from "./tasks.js";
export { TasksSchema } from "./tasks.js";
