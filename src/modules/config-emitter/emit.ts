/**
 * config-emitter/emit.ts — pure deterministic emitter.
 *
 * emitConfig(input) → EmitResult
 *
 * Contract:
 *   1. Assemble config.json + data/*.json in memory from the 4.4/4.5 outputs.
 *   2. Zod-validate ALL generated files against CustomerConfigSchema + data-schema v2.
 *   3. If ANY parse fails → return EmitError("validation-error"), write ZERO files (AC-4.7-2).
 *   4. Write all files atomically (build in-memory, write-all-then-done; no partial state).
 *   5. Deterministic serialization: stable key order, no Date/random/locale (AC-4.7-3).
 *   6. Emitted scenes[] are prospect-distinct from the _template default (AC-4.7-5 / #17).
 *   7. Realism-policy classification from 4.5 ConformedOutput is preserved exactly —
 *      no un-redaction; no real-name leak (AC-4.7-5).
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 * BOARD-V-2: consumes data-schema v2 frozen barrels; never re-derives schema.
 */

import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CUSTOMER_CONFIG_VERSION, CustomerConfigSchema } from "@/modules/config-loader/types.js";
import {
  type Agents,
  AgentsSchema,
  DATA_SCHEMA_VERSION,
  DecisionsSchema,
  type Entities,
  EntitiesSchema,
  ExhaustSchema,
  type Lineage,
  LineageSchema,
  type Playbooks,
  PlaybooksSchema,
  RisksSchema,
  TasksSchema,
} from "@/modules/data-schema/index.js";
import type { ConformedOutput } from "@/modules/entity-exhaust-generator/index.js";
import { SCENE_CATALOG } from "@/modules/scene-catalog/index.js";

import type { EmitInput, EmitResult, ProspectScene } from "./types.js";

// ---------------------------------------------------------------------------
// Constants — shared with validate-configs.ts (both derive from REQUIRED_DOMAINS)
// ---------------------------------------------------------------------------

const REQUIRED_DOMAINS = [
  "entities",
  "risks",
  "decisions",
  "tasks",
  "agents",
  "exhaust",
  "playbooks",
  "lineage",
] as const;

type DomainKey = (typeof REQUIRED_DOMAINS)[number];

// ---------------------------------------------------------------------------
// Stable JSON serialization — deterministic key order, no Math.random / Date
//
// JSON.stringify with a replacer that sorts object keys alphabetically.
// Arrays preserve their element order (no key-sort on array indices).
// This is the single source of serialization for ALL emitted JSON files so
// a re-run on identical inputs produces byte-identical output (AC-4.7-3).
// ---------------------------------------------------------------------------

function stableJson(value: unknown, indent = 2): string {
  return JSON.stringify(value, stableReplacer, indent);
}

function stableReplacer(_key: string, value: unknown): unknown {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    // Sort keys alphabetically — deterministic regardless of insertion order.
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[k] = (value as Record<string, unknown>)[k];
    }
    return sorted;
  }
  return value;
}

// ---------------------------------------------------------------------------
// Slug safety guard — no path separators, no dotdot
// ---------------------------------------------------------------------------

function isSlugSafe(slug: string): boolean {
  // Reject empty, dotdot traversal, and any OS path separator.
  if (slug.length === 0) return false;
  if (slug.includes("/") || slug.includes("\\") || slug.includes("..")) return false;
  // Restrict to alphanumeric + hyphen + underscore (safe directory names).
  return /^[a-zA-Z0-9_-]+$/.test(slug);
}

// ---------------------------------------------------------------------------
// Scene title / blurb derivation — prospect-distinct per AC-4.7-5 / #17
//
// The template/_default share byte-identical generic scenes[].  The emitter
// MUST produce prospect-specific text using the research + shape inputs so
// the emitted scenes[] differ from the template default.
//
// Strategy: use the catalog entry's default text as a base, then weave in the
// prospect's name (customerName from research) to make every title/blurb
// demonstrably distinct.  Shape-specific language reinforces the differentiation.
// ---------------------------------------------------------------------------

function deriveSceneTitle(catalogId: string, customerName: string, icpShape: string): string {
  switch (catalogId) {
    case "portfolio":
      return `${customerName}'s portfolio at a glance`;
    case "risks":
      return `Risks before they reach ${customerName}'s forecast`;
    case "agents":
      return `Agents working across ${customerName}'s entities`;
    case "processes":
      if (icpShape === "B-complex-enterprise") {
        return `Cross-team processes tracked end-to-end at ${customerName}`;
      }
      if (icpShape === "C-multi-client-agency") {
        return `Cross-client processes tracked end-to-end at ${customerName}`;
      }
      return `Cross-entity processes tracked end-to-end at ${customerName}`;
    case "tasks":
      return `Task dispatch across ${customerName}'s entities`;
    case "decisions":
      return `Decision routing for ${customerName}`;
    case "entity-detail":
      return `Entity deep-dive — ${customerName}`;
    case "slack-mock":
      return `Sponge inside ${customerName}'s Slack`;
    case "email-mock":
      return `Daily digest for ${customerName}'s team`;
    case "crm-mock":
      return `Sponge in ${customerName}'s CRM`;
    default:
      return `${customerName} — ${catalogId}`;
  }
}

function deriveSceneBlurb(catalogId: string, customerName: string, icpShape: string): string {
  const entityLabel =
    icpShape === "A-rollup"
      ? "portfolio companies"
      : icpShape === "C-multi-client-agency"
        ? "client projects"
        : "accounts and deals";

  switch (catalogId) {
    case "portfolio":
      return `A live cross-entity picture of every ${entityLabel} ${customerName} is operating, surfaced from existing exhaust — no manual entry.`;
    case "risks":
      return `Risks forming on ${customerName}'s ${entityLabel} that haven't hit the forecast yet — surfaced from chats, emails, and signals.`;
    case "agents":
      return `Dispatch specialised agents across ${customerName}'s ${entityLabel} to detect stalls, summarize momentum, and route tasks automatically.`;
    case "processes":
      return `A structured process spanning ${customerName}'s ${entityLabel}, tracked end-to-end with a full audit trail.`;
    case "tasks":
      return `Dispatching work across ${customerName}'s ${entityLabel} with the underlying exhaust attached — not a Slack one-liner.`;
    case "decisions":
      return `Route decisions across ${customerName}'s ${entityLabel} to the right owner — with full exhaust context surfaced inline.`;
    case "entity-detail":
      return `Deep-dive into a single ${customerName} entity: risks, tasks, exhaust, decisions and lineage — all in one view.`;
    case "slack-mock":
      return `See Sponge surface ${customerName} entity state inside a Slack channel — no tab-switching, no context loss.`;
    case "email-mock":
      return `A structured exhaust digest for ${customerName} delivered as a daily email — entity state in your inbox, not another dashboard.`;
    case "crm-mock":
      return `Sponge entity context surfaced inside ${customerName}'s CRM deal records — risk signals without leaving HubSpot.`;
    default:
      return `${customerName}: ${catalogId} — value moment.`;
  }
}

// ---------------------------------------------------------------------------
// buildScenes — resolve selection → prospect-distinct ConfigSceneEntry[]
// ---------------------------------------------------------------------------

function buildScenes(
  sceneIds: readonly [string, ...string[]],
  customerName: string,
  icpShape: string,
): ProspectScene[] {
  const scenes: ProspectScene[] = [];
  for (const id of sceneIds) {
    const catalogEntry = SCENE_CATALOG.entries.find((e) => e.id === id);
    // Guard: selection comes from 4.4 (catalog-validated upstream); catalog miss is defence-in-depth.
    if (catalogEntry === undefined) continue;
    scenes.push({
      id,
      title: deriveSceneTitle(id, customerName, icpShape),
      blurb: deriveSceneBlurb(id, customerName, icpShape),
      // thumbnail: not emitted (undefined → omit from JSON via stableReplacer)
    });
  }
  return scenes;
}

// ---------------------------------------------------------------------------
// buildDataFiles — map ConformedOutput → per-domain arrays for data/*.json
//
// Agents, Playbooks, and Lineage are NOT in ConformedOutput (4.5 synthesis
// covers entities/exhaust/tasks/risks/decisions).  We emit the agent watchers
// derived from the entity set, an empty lineage array, and an empty playbooks
// array.  These are valid v2 records that give validate-configs something to
// pass on the required domains without fabricating rich content.
// ---------------------------------------------------------------------------

function buildAgents(entities: Entities[], slug: string): Agents[] {
  if (entities.length === 0) return [];

  // One monitor agent watching all entities — deterministic (no Date.now/random).
  // Agent id is derived from the slug (stable, not random).
  const agentId = deterministicUuid(`agent-monitor-${slug}`);
  const watchedEntityIds = entities.map((e) => e.id);

  const agent: Agents = {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id: agentId,
    name: `${slug} portfolio monitor`,
    description: `Monitors all entities in the ${slug} portfolio for stalls, risk signals, and momentum changes.`,
    role: "monitor",
    status: "active",
    watchedEntityIds,
    config: { slug },
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  return [agent];
}

function buildLineage(entities: Entities[]): Lineage[] {
  // Emit lineage edges only when we have ≥2 entities (at least one pair).
  if (entities.length < 2) return [];

  // Safe: destructuring after length >= 2 guard; noUncheckedIndexedAccess requires spreading.
  const [first, second, ...rest] = entities;
  if (first === undefined || second === undefined) return [];
  void rest; // consumed only for destructuring; unused remainder is intentional

  const lineageId = deterministicUuid(`lineage-${first.id}-${second.id}`);

  const edge: Lineage = {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id: lineageId,
    fromEntityId: first.id,
    toEntityId: second.id,
    relationshipType: "derived-from",
    sourceArtifactKind: "entity",
    sourceArtifactId: first.id,
    description: `Causal link from ${first.name} to ${second.name}.`,
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  return [edge];
}

function buildPlaybooks(slug: string): Playbooks[] {
  // One canonical playbook per slug — deterministic.
  const playbookId = deterministicUuid(`playbook-stall-${slug}`);

  const playbook: Playbooks = {
    __schemaVersion: DATA_SCHEMA_VERSION as 2,
    id: playbookId,
    name: "Stall recovery",
    description: `Standard stall-recovery process for ${slug} entities.`,
    applicableEntityTypes: ["deal", "portfolio-company", "project", "account", "other"],
    steps: [
      {
        order: 1,
        title: "Identify stall signals",
        description: "Review recent exhaust for silence or negative sentiment.",
        ownerRole: "account-manager",
        estimatedDays: 1,
      },
      {
        order: 2,
        title: "Schedule re-engagement",
        description: "Dispatch re-engagement task to the entity owner.",
        ownerRole: "account-manager",
        estimatedDays: 2,
      },
    ],
    tags: ["stall", "recovery", slug],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  return [playbook];
}

// ---------------------------------------------------------------------------
// deterministicUuid — produce a stable UUID-shaped string from a seed string.
//
// Uses a simple FNV-1a 128-bit hash split into UUID segments.
// No crypto, no Math.random, no Date — deterministic for any given seed.
// ---------------------------------------------------------------------------

function deterministicUuid(seed: string): string {
  // FNV-1a 32-bit over the seed to get 4 stable numeric blocks.
  const h = (s: string, offset: number): number => {
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      hash ^= s.charCodeAt(i) + offset;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  };

  const a = h(seed, 0).toString(16).padStart(8, "0");
  const b = h(seed, 1).toString(16).padStart(8, "0");
  const c = h(seed, 2).toString(16).padStart(8, "0");
  const d = h(seed, 3).toString(16).padStart(8, "0");

  // UUID format: 8-4-4-4-12 hex segments
  return `${a}-${b.slice(0, 4)}-4${b.slice(5, 8)}-${c.slice(0, 4)}-${c.slice(4, 8)}${d}`;
}

// ---------------------------------------------------------------------------
// buildDataFileMap — assemble all 8 domain arrays in memory
// ---------------------------------------------------------------------------

type DataFileMap = Record<DomainKey, unknown[]>;

function buildDataFileMap(conformed: ConformedOutput, slug: string): DataFileMap {
  const agents = buildAgents(conformed.entities, slug);
  const lineage = buildLineage(conformed.entities);
  const playbooks = buildPlaybooks(slug);

  return {
    entities: conformed.entities,
    risks: conformed.risks,
    decisions: conformed.decisions,
    tasks: conformed.tasks,
    exhaust: conformed.exhaustItems,
    agents,
    lineage,
    playbooks,
  };
}

// ---------------------------------------------------------------------------
// Domain schema registry for validation (mirrors validate-configs.ts)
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
} as const satisfies Record<
  DomainKey,
  { safeParse: (v: unknown) => { success: boolean; error?: { issues: unknown[] } } }
>;

// ---------------------------------------------------------------------------
// validateAll — parse config + all data files BEFORE writing anything (AC-4.7-2)
// ---------------------------------------------------------------------------

type ValidationResult =
  | { ok: true; configJson: string; dataJsons: Record<DomainKey, string> }
  | { ok: false; message: string };

function validateAll(configShape: unknown, dataFileMap: DataFileMap): ValidationResult {
  // 1. Validate config.json
  const configResult = CustomerConfigSchema.safeParse(configShape);
  if (!configResult.success) {
    const issues = configResult.error.issues
      .map((i) => `${(i.path as (string | number)[]).join(".")}: ${i.message}`)
      .join("; ");
    return { ok: false, message: `config.json failed CustomerConfigSchema: ${issues}` };
  }

  // 2. Validate each data domain array item-by-item
  const dataJsons = {} as Record<DomainKey, string>;
  for (const domain of REQUIRED_DOMAINS) {
    const items = dataFileMap[domain];
    const schema = DOMAIN_SCHEMAS[domain];
    for (let i = 0; i < items.length; i++) {
      const result = schema.safeParse(items[i]);
      if (!result.success) {
        const issues = (
          result.error as { issues: { path: (string | number)[]; message: string }[] }
        ).issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ");
        return {
          ok: false,
          message: `data/${domain}.json[${i}] failed ${domain}Schema: ${issues}`,
        };
      }
    }
    dataJsons[domain] = stableJson(items);
  }

  return {
    ok: true,
    configJson: stableJson(configShape),
    dataJsons,
  };
}

// ---------------------------------------------------------------------------
// emitConfig — main entry point (AC-4.7-1..5)
// ---------------------------------------------------------------------------

/**
 * emitConfig — pure deterministic emitter.
 *
 * Assembles config.json + data/*.json in memory, Zod-validates ALL before any
 * fs write, then writes atomically (validate-all → write-all).
 *
 * Returns EmitSuccess with writtenPaths on success.
 * Returns EmitError with zero files written on any failure.
 */
export function emitConfig(input: EmitInput): EmitResult {
  const { shape, research, selection, conformed, slug, demosRootDir } = input;

  // -------------------------------------------------------------------------
  // 0. Slug safety guard
  // -------------------------------------------------------------------------
  if (!isSlugSafe(slug)) {
    return {
      kind: "emit-error",
      errorKind: "invalid-slug",
      message: `slug "${slug}" is unsafe — must be [a-zA-Z0-9_-] with no path separators`,
    };
  }

  // -------------------------------------------------------------------------
  // 1. Derive customer-facing values from research + shape
  // -------------------------------------------------------------------------
  const customerName = research.identity.name;
  const icpShapeId = shape.shape; // "A-rollup" | "B-complex-enterprise" | "C-multi-client-agency" | "neither"

  const framingLine = `Here's what Sponge looks like for ${customerName}`;

  // -------------------------------------------------------------------------
  // 2. Build scenes[] — prospect-distinct (AC-4.7-5 / #17 fix)
  // -------------------------------------------------------------------------
  const scenes = buildScenes(selection.sceneIds, customerName, icpShapeId);

  // -------------------------------------------------------------------------
  // 3. Assemble config.json shape (not yet serialised)
  // Only include icpShape when the shape is a known non-"neither" value.
  // -------------------------------------------------------------------------
  const namedShape =
    icpShapeId !== "neither"
      ? (icpShapeId as "A-rollup" | "B-complex-enterprise" | "C-multi-client-agency")
      : undefined;

  const configShape = {
    __configVersion: CUSTOMER_CONFIG_VERSION,
    customerName,
    framingLine,
    scenes,
    ...(namedShape !== undefined ? { icpShape: namedShape } : {}),
    slug,
  };

  // -------------------------------------------------------------------------
  // 4. Assemble data/*.json shapes (in memory)
  // -------------------------------------------------------------------------
  const dataFileMap = buildDataFileMap(conformed, slug);

  // -------------------------------------------------------------------------
  // 5. Validate ALL before writing (AC-4.7-2 — no partial writes on failure)
  // -------------------------------------------------------------------------
  const validation = validateAll(configShape, dataFileMap);
  if (!validation.ok) {
    return {
      kind: "emit-error",
      errorKind: "validation-error",
      message: validation.message,
    };
  }

  // -------------------------------------------------------------------------
  // 6. Write atomically via temp-dir + rename (option b — atomic by construction).
  //
  // Strategy:
  //   a. Build all 9 files under a temp sibling dir  demos/.<slug>.tmp
  //      (same filesystem as demos/<slug>/ → renameSync is an atomic POSIX rename).
  //   b. renameSync(tmpDir, slugDir) as the single commit step.
  //      On POSIX, rename(2) atomically replaces the target directory if it is
  //      an empty directory, but Linux does NOT replace a non-empty target dir
  //      atomically via rename.  We handle the pre-existing-slug case with:
  //        rename(slugDir, oldDir)  [aside the current]
  //        rename(tmpDir,  slugDir) [install the new]
  //        rmSync(oldDir, ...)      [best-effort remove old; failure is non-fatal]
  //   c. Any I/O failure before the final rename leaves demos/<slug>/ entirely
  //      untouched.  A failure during the aside-rename step is caught and the
  //      tmp dir is cleaned up best-effort; the original slugDir is left intact.
  //
  // The temp dir name  .<slug>.tmp  is derived from the slug (collision-safe
  // within a run; slugs are unique per call), contains no Date/random, and
  // does NOT leak into any emitted file content (only the transient dir name).
  // AC-4.7-3 (byte-stable) is unaffected: emitted bytes are identical to before.
  // -------------------------------------------------------------------------
  const slugDir = join(demosRootDir, slug);
  const tmpDir = join(demosRootDir, `.${slug}.tmp`);
  const tmpDataDir = join(tmpDir, "data");
  const oldDir = join(demosRootDir, `.${slug}.old`);

  // Best-effort cleanup of any stale staging artifacts from a previous aborted run.
  // Both .<slug>.tmp and .<slug>.old can be left behind by a crash at any point in
  // the rename sequence.  Reaping both here before touching anything else makes
  // every emit idempotent regardless of which crash point was hit previously:
  //   - stale .tmp  → reaped; fresh .tmp is recreated below
  //   - stale .old  → reaped; renameSync(slugDir, oldDir) below targets a clear path
  // Without the .old reap, a crash between the aside-rename and rmSync(oldDir) leaves
  // a non-empty .<slug>.old/ that causes the NEXT aside-rename to fail with ENOTEMPTY,
  // permanently wedging that slug until manual intervention (H-2).
  try {
    rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // Non-fatal; mkdirSync below will fail if tmpDir truly cannot be removed.
  }
  try {
    rmSync(oldDir, { recursive: true, force: true });
  } catch {
    // Non-fatal; the rename below will fail with ENOTEMPTY if oldDir truly cannot be removed.
  }

  try {
    mkdirSync(tmpDataDir, { recursive: true });

    writeFileSync(join(tmpDir, "config.json"), validation.configJson, "utf-8");

    for (const domain of REQUIRED_DOMAINS) {
      writeFileSync(join(tmpDataDir, `${domain}.json`), validation.dataJsons[domain], "utf-8");
    }
  } catch (err) {
    // Write to tmp failed — clean up the partial tmp dir then return io-error.
    // The real demos/<slug>/ was never touched.
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Cleanup failure must not mask the original I/O error.
    }
    return {
      kind: "emit-error",
      errorKind: "io-error",
      message: `I/O error writing demos/${slug}/: ${String(err)}`,
      cause: err,
    };
  }

  // All 9 files written to tmpDir.  Now atomically install tmpDir as slugDir.
  // Handle the pre-existing slugDir case: rename it aside first so that Linux
  // rename(2) can replace it (Linux rejects rename over a non-empty directory).
  // oldDir was declared and reaped at start-of-run above — it is clear at this point.
  let asideDone = false;

  try {
    // Try to rename existing slugDir aside (no-op if slugDir does not exist).
    try {
      renameSync(slugDir, oldDir);
      asideDone = true;
    } catch (asideErr: unknown) {
      // ENOENT means slugDir does not exist yet — that is fine; skip aside.
      const code = (asideErr as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") {
        throw asideErr; // Unexpected error — propagate to outer catch.
      }
    }

    // Atomically install the new directory.
    renameSync(tmpDir, slugDir);

    // Remove the old aside dir best-effort (failure is non-fatal).
    if (asideDone) {
      try {
        rmSync(oldDir, { recursive: true, force: true });
      } catch {
        // Non-fatal: stale .<slug>.old will be reaped at start-of-run on the next emit call for this slug.
      }
    }
  } catch (err) {
    // Rename failed.  Attempt to restore original if we moved it aside.
    if (asideDone) {
      try {
        renameSync(oldDir, slugDir);
      } catch {
        // Best-effort restore; leave oldDir in place as recovery artefact.
      }
    }
    // Clean up the tmp dir.
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Non-fatal.
    }
    return {
      kind: "emit-error",
      errorKind: "io-error",
      message: `I/O error installing demos/${slug}/: ${String(err)}`,
      cause: err,
    };
  }

  // Build the writtenPaths list from the final installed location (slugDir).
  const writtenPaths: string[] = [join(slugDir, "config.json")];
  for (const domain of REQUIRED_DOMAINS) {
    writtenPaths.push(join(slugDir, "data", `${domain}.json`));
  }

  return {
    kind: "ok",
    slug,
    writtenPaths,
  };
}
