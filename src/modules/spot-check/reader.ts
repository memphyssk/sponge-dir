/**
 * spot-check/reader.ts — read-only loader for emitted demos/<slug>/.
 *
 * NEVER writes or mutates any file. Uses only node:fs read APIs.
 * Consumes @/modules/config-loader (CustomerConfigSchema, CUSTOMER_CONFIG_VERSION)
 * and @/modules/data-schema (all 8 domain schemas + DATA_SCHEMA_VERSION) — no
 * parallel re-implemented parser.
 *
 * AC-4.8-2: consumes the frozen barrels only.
 * AC-4.8-3: read-only; typed friendly errors; deterministic on identical inputs.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

import type {
  DomainCounts,
  EntitySummary,
  ExhaustSummary,
  SpotCheckError,
  SpotCheckResult,
  SpotCheckSummary,
} from "./types.js";

// ---------------------------------------------------------------------------
// Domain schema registry — mirrors config-loader + validate-configs; no duplication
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
// Internal helpers — read-only, no writes, safe errors
// ---------------------------------------------------------------------------

/** Attempt JSON.parse from a file path; returns typed result never throws. */
function tryReadJson(
  filePath: string,
):
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly message: string } {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf-8");
  } catch (e) {
    return { ok: false, message: `cannot read file: ${String(e)}` };
  }
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch (e) {
    return { ok: false, message: `JSON parse error: ${String(e)}` };
  }
}

/** Build a friendly error object (no stack traces). */
function err(kind: SpotCheckError["kind"], message: string): SpotCheckError {
  return { kind, message };
}

// ---------------------------------------------------------------------------
// buildSummary — exported pure function; accepts demosDir so tests can inject
// a fixture directory without touching the real demos/ tree.
//
// AC-4.8-3 read-only: only readFileSync / existsSync are used here.
// ---------------------------------------------------------------------------

/**
 * buildSummary — loads and summarises an emitted demos/<slug>/ via the
 * config-loader + data-schema Zod schemas (no parallel parser).
 *
 * @param slug     - The customer slug (directory name under demosDir).
 * @param demosDir - Absolute path to the demos/ root. Defaults to the repo's
 *                   demos/ directory (resolved relative to this file).
 * @returns SpotCheckResult — either summary (success) or a typed friendly error.
 */
export function buildSummary(slug: string, demosDir: string): SpotCheckResult {
  // -------------------------------------------------------------------
  // Version guards — same discipline as validate-configs.ts
  // -------------------------------------------------------------------
  if (DATA_SCHEMA_VERSION !== 2) {
    return {
      status: "error",
      error: err(
        "data-invalid",
        `unexpected DATA_SCHEMA_VERSION=${DATA_SCHEMA_VERSION} (expected 2)`,
      ),
    };
  }
  if (CUSTOMER_CONFIG_VERSION !== 1) {
    return {
      status: "error",
      error: err(
        "config-invalid",
        `unexpected CUSTOMER_CONFIG_VERSION=${CUSTOMER_CONFIG_VERSION} (expected 1)`,
      ),
    };
  }

  // -------------------------------------------------------------------
  // 1. Verify demos/<slug>/ directory exists
  // -------------------------------------------------------------------
  const slugDir = join(demosDir, slug);
  if (!existsSync(slugDir)) {
    return {
      status: "error",
      error: err(
        "dir-not-found",
        `demos/${slug}/ not found — run the customer-config skill to emit this slug first`,
      ),
    };
  }

  // -------------------------------------------------------------------
  // 2. Load + Zod-validate config.json
  // -------------------------------------------------------------------
  const configPath = join(slugDir, "config.json");
  if (!existsSync(configPath)) {
    return {
      status: "error",
      error: err(
        "config-not-found",
        `demos/${slug}/config.json not found — slug may be partially written`,
      ),
    };
  }

  const configRead = tryReadJson(configPath);
  if (!configRead.ok) {
    return {
      status: "error",
      error: err("json-parse-error", `demos/${slug}/config.json — ${configRead.message}`),
    };
  }

  const configParse = CustomerConfigSchema.safeParse(configRead.data);
  if (!configParse.success) {
    const issues = configParse.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return {
      status: "error",
      error: err("config-invalid", `demos/${slug}/config.json failed validation — ${issues}`),
    };
  }

  const config = configParse.data;

  // -------------------------------------------------------------------
  // 3. Load + Zod-validate all 8 domain data files; collect validated arrays
  // -------------------------------------------------------------------
  const dataDir = join(slugDir, "data");

  type DomainArrays = {
    [K in DomainKey]: unknown[];
  };
  const domainArrays: DomainArrays = {
    entities: [],
    risks: [],
    decisions: [],
    tasks: [],
    agents: [],
    exhaust: [],
    playbooks: [],
    lineage: [],
  };

  for (const domain of REQUIRED_DOMAINS) {
    const dataPath = join(dataDir, `${domain}.json`);

    if (!existsSync(dataPath)) {
      // Missing domain file — treat slug as partially-written
      return {
        status: "error",
        error: err(
          "data-invalid",
          `demos/${slug}/data/${domain}.json not found — slug may be partially written`,
        ),
      };
    }

    const fileRead = tryReadJson(dataPath);
    if (!fileRead.ok) {
      return {
        status: "error",
        error: err("json-parse-error", `demos/${slug}/data/${domain}.json — ${fileRead.message}`),
      };
    }

    if (!Array.isArray(fileRead.data)) {
      return {
        status: "error",
        error: err("data-invalid", `demos/${slug}/data/${domain}.json must be a JSON array`),
      };
    }

    const schema = DOMAIN_SCHEMAS[domain];
    for (let i = 0; i < fileRead.data.length; i++) {
      const itemResult = schema.safeParse((fileRead.data as unknown[])[i]);
      if (!itemResult.success) {
        const issues = itemResult.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ");
        return {
          status: "error",
          error: err(
            "data-invalid",
            `demos/${slug}/data/${domain}.json[${i}] failed ${domain}Schema — ${issues}`,
          ),
        };
      }
      domainArrays[domain].push(itemResult.data);
    }
  }

  // -------------------------------------------------------------------
  // 4. Build aggregates for the human-readable summary
  // -------------------------------------------------------------------

  // Entity aggregates
  type EntityRecord = { type: string; status: string; trajectory: string };
  const entityRecords = domainArrays.entities as EntityRecord[];

  const entityByType: Record<string, number> = {};
  const entityByStatus: Record<string, number> = {};
  const entityByTrajectory: Record<string, number> = {};

  for (const e of entityRecords) {
    entityByType[e.type] = (entityByType[e.type] ?? 0) + 1;
    entityByStatus[e.status] = (entityByStatus[e.status] ?? 0) + 1;
    entityByTrajectory[e.trajectory] = (entityByTrajectory[e.trajectory] ?? 0) + 1;
  }

  const entitySummary: EntitySummary = {
    count: domainArrays.entities.length,
    byType: entityByType,
    byStatus: entityByStatus,
    byTrajectory: entityByTrajectory,
  };

  // Exhaust aggregates
  type ExhaustRecord = { source: string };
  const exhaustRecords = domainArrays.exhaust as ExhaustRecord[];

  const exhaustBySource: Record<string, number> = {};
  for (const ex of exhaustRecords) {
    exhaustBySource[ex.source] = (exhaustBySource[ex.source] ?? 0) + 1;
  }

  const exhaustSummary: ExhaustSummary = {
    count: domainArrays.exhaust.length,
    bySource: exhaustBySource,
  };

  // Domain counts
  const domainCounts: DomainCounts = {
    entities: domainArrays.entities.length,
    exhaust: domainArrays.exhaust.length,
    risks: domainArrays.risks.length,
    decisions: domainArrays.decisions.length,
    tasks: domainArrays.tasks.length,
    agents: domainArrays.agents.length,
    playbooks: domainArrays.playbooks.length,
    lineage: domainArrays.lineage.length,
  };

  // Scene summary
  const sceneSummary = {
    count: config.scenes.length,
    ids: config.scenes.map((s) => s.id),
    titles: config.scenes.map((s) => s.title),
  };

  // -------------------------------------------------------------------
  // 5. Assemble and return success
  // -------------------------------------------------------------------
  const summary: SpotCheckSummary = {
    slug,
    customerName: config.customerName,
    framingLine: config.framingLine,
    icpShape: config.icpShape,
    scenes: sceneSummary,
    domains: domainCounts,
    entities: entitySummary,
    exhaust: exhaustSummary,
  };

  return { status: "success", summary };
}
