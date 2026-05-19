/**
 * validate-configs.ts
 *
 * WD-1 RE-POINT (wave-6 B-3 task 3.6): formerly walked
 * src/modules/data-schema/__fixtures__/ and checked *.valid.json /
 * *.invalid.json fixture pairs. Re-targeted at the real customer demo
 * configs under demos/<slug>/ — the surface that actually needs drift
 * protection in CI.
 *
 * NEW TARGET:
 *   demos/<slug>/config.json        — Zod-validated against CustomerConfigSchema
 *   demos/<slug>/data/*.json        — Zod-validated against the matching
 *                                     data-schema v2 domain schema (8 domains:
 *                                     entities, risks, decisions, tasks, agents,
 *                                     exhaust, playbooks, lineage).
 *   Each data file must be a JSON array of domain records.
 *
 * SCOPE BOUNDARY — scene-id catalog resolution:
 *   This validator does NOT re-implement scene-catalog id resolution.
 *   config-loader (src/modules/config-loader/index.tsx) owns that check at
 *   runtime via isValidSceneId(). The CI config validator's job is Zod schema
 *   validity of config.json + the 8 data domains only. Keeping that boundary
 *   avoids a circular dependency between the validator script and the Vite
 *   import.meta.glob-wired scene-catalog module.
 *
 * CREDIBILITY CHECK (wave-12 AC-21.4-2 / AC-21.4-4):
 *   After Zod validation, detectPooledNarrative() scans every slug's narrative
 *   fields for CREDIBLE_PLACEHOLDER_LITERALS members (pooled placeholders that
 *   signal a generated-scenario emit, not a credible synthesis).
 *   AC-21.4-4 SCOPING: the shipped launch trio (goautonomous / zinco / gostalabs)
 *   plus the static fixture slugs (_template / _default) are the documented
 *   known-empty baseline and are EXCLUDED from the credibility gate. Only NEW
 *   emits (slugs added by the M9 acceptance set or later) are checked. This
 *   prevents retroactive CI breakage on the archived trio.
 *
 * EXIT BEHAVIOUR:
 *   0 — all demos valid (including empty demos/ or demos/ that only contains
 *       _template, which is validated for shape-correctness so the exemplar
 *       can never silently drift).
 *   1 — any invalid/missing file; offending file + schema + Zod issue path
 *       printed in presenter-readable form (not a raw stack trace).
 *       Also 1 if any NEW-emit slug has a non-blocklisted narrative field
 *       whose full value matches a CREDIBLE_PLACEHOLDER_LITERALS member.
 *
 * Run: pnpm run validate-configs  (tsx scripts/validate-configs.ts)
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { ZodTypeAny } from "zod";
// CustomerConfigSchema lives in types.ts (pure Zod, no Vite imports).
// We import from the types module directly rather than config-loader/index.tsx
// because index.tsx uses import.meta.glob (Vite-only) which fails in Node.js.
import {
  CUSTOMER_CONFIG_VERSION,
  CustomerConfigSchema,
} from "../src/modules/config-loader/types.js";
// Credibility gate (wave-12 AC-21.4-2): detectPooledNarrative scans narrative
// fields for CREDIBLE_PLACEHOLDER_LITERALS members (imports, never re-transcribes).
import { detectPooledNarrative } from "../src/modules/credibility-check/index.js";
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
} from "../src/modules/data-schema/index.js";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const REPO_ROOT = new URL("..", import.meta.url).pathname;
const DEMOS_DIR = join(REPO_ROOT, "demos");

/**
 * CREDIBILITY_BASELINE_SLUGS — AC-21.4-4 scoping.
 *
 * The shipped launch trio (goautonomous / zinco / gostalabs) plus the static
 * fixture slugs (_template / _default) are the documented known-empty baseline.
 * These slugs were emitted before the M9 credibility gate existed; their
 * placeholder fields are EXPECTED and known. They are EXCLUDED from the
 * credibility check so validate-configs does not break retroactively.
 *
 * Any slug NOT in this set is treated as a new emit subject to the gate.
 * Proof: `pnpm run validate-configs` exits 0 on the trio before and after
 * this gate is introduced (AC-21.4-4 invariant).
 */
const CREDIBILITY_BASELINE_SLUGS = new Set<string>([
  "goautonomous",
  "zinco",
  "gostalabs",
  "_template",
  "_default",
]);

/** All 8 required domain file stems — every slug must supply all of them. */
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

/**
 * Domain schema registry — mirrors DOMAIN_SCHEMAS in config-loader/index.tsx
 * (filename stem → corresponding Zod schema). Kept in sync manually; a mismatch
 * would surface immediately as a Zod validation failure on real configs.
 */
const DOMAIN_SCHEMAS: Record<DomainKey, ZodTypeAny> = {
  entities: EntitiesSchema,
  risks: RisksSchema,
  decisions: DecisionsSchema,
  tasks: TasksSchema,
  agents: AgentsSchema,
  exhaust: ExhaustSchema,
  playbooks: PlaybooksSchema,
  lineage: LineageSchema,
};

// ---------------------------------------------------------------------------
// Version guards
// ---------------------------------------------------------------------------

if (DATA_SCHEMA_VERSION !== 2) {
  console.error(`  ERROR  DATA_SCHEMA_VERSION expected 2, got ${DATA_SCHEMA_VERSION}`);
  process.exit(1);
}

if (CUSTOMER_CONFIG_VERSION !== 1) {
  console.error(`  ERROR  CUSTOMER_CONFIG_VERSION expected 1, got ${CUSTOMER_CONFIG_VERSION}`);
  process.exit(1);
}

console.log(
  `validate-configs  DATA_SCHEMA_VERSION=${DATA_SCHEMA_VERSION}  CUSTOMER_CONFIG_VERSION=${CUSTOMER_CONFIG_VERSION}\n`,
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Attempt JSON.parse; returns { ok, data } or { ok: false, message }. */
function tryParseJson(
  filePath: string,
): { ok: true; data: unknown } | { ok: false; message: string } {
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

/** Format a Zod issue list into a compact, presenter-readable string. */
function formatZodIssues(issues: { path: (string | number)[]; message: string }[]): string {
  return issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `[${issue.path.join(".")}]` : "[root]";
      return `${path} ${issue.message}`;
    })
    .join("; ");
}

// ---------------------------------------------------------------------------
// Main validation logic
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;

// Guard: demos/ directory must exist
if (!existsSync(DEMOS_DIR)) {
  console.error(`  ERROR  demos/ directory not found at ${DEMOS_DIR}`);
  process.exit(1);
}

// Enumerate slug directories: any direct child of demos/ that is a directory.
// _template is included deliberately (WD-3: validate-not-exclude so the
// exemplar can never silently drift from the schema).
const slugs = readdirSync(DEMOS_DIR)
  .filter((entry) => {
    const fullPath = join(DEMOS_DIR, entry);
    return statSync(fullPath).isDirectory();
  })
  .sort();

if (slugs.length === 0) {
  // No demo slugs at all — exit 0 (empty demos/ is vacuously valid).
  console.log("  (no demo slugs found — nothing to validate)");
  console.log("\n0 passed, 0 failed");
  process.exit(0);
}

for (const slug of slugs) {
  const slugDir = join(DEMOS_DIR, slug);
  console.log(`--- slug: ${slug} ---`);

  // -------------------------------------------------------------------------
  // 1. Validate config.json against CustomerConfigSchema
  // -------------------------------------------------------------------------

  const configPath = join(slugDir, "config.json");

  if (!existsSync(configPath)) {
    console.error(`  FAIL   ${slug}/config.json  — file missing`);
    failed++;
  } else {
    const parsed = tryParseJson(configPath);
    if (!parsed.ok) {
      console.error(`  FAIL   ${slug}/config.json  — ${parsed.message}`);
      failed++;
    } else {
      const result = CustomerConfigSchema.safeParse(parsed.data);
      if (result.success) {
        console.log(`  PASS   ${slug}/config.json`);
        passed++;
      } else {
        const issues = formatZodIssues(result.error.issues);
        console.error(`  FAIL   ${slug}/config.json  — CustomerConfigSchema: ${issues}`);
        failed++;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Validate each of the 8 required data domain files
  // -------------------------------------------------------------------------

  const dataDir = join(slugDir, "data");

  for (const domain of REQUIRED_DOMAINS) {
    const dataFilePath = join(dataDir, `${domain}.json`);
    const label = `${slug}/data/${domain}.json`;

    if (!existsSync(dataFilePath)) {
      console.error(`  FAIL   ${label}  — required domain file missing`);
      failed++;
      continue;
    }

    const parsed = tryParseJson(dataFilePath);
    if (!parsed.ok) {
      console.error(`  FAIL   ${label}  — ${parsed.message}`);
      failed++;
      continue;
    }

    if (!Array.isArray(parsed.data)) {
      console.error(`  FAIL   ${label}  — expected a JSON array, got ${typeof parsed.data}`);
      failed++;
      continue;
    }

    const schema = DOMAIN_SCHEMAS[domain];
    let domainFailed = false;

    for (let i = 0; i < parsed.data.length; i++) {
      const itemResult = schema.safeParse((parsed.data as unknown[])[i]);
      if (!itemResult.success) {
        const issues = formatZodIssues(itemResult.error.issues);
        console.error(`  FAIL   ${label}[${i}]  — ${domain}Schema: ${issues}`);
        failed++;
        domainFailed = true;
        break; // report first failing record per file; keeps output scannable
      }
    }

    if (!domainFailed) {
      console.log(`  PASS   ${label}  (${(parsed.data as unknown[]).length} records)`);
      passed++;
    }
  }

  console.log("");
}

// ---------------------------------------------------------------------------
// Credibility gate — wave-12 AC-21.4-2 (new emits only, AC-21.4-4 scoped)
// ---------------------------------------------------------------------------

const newEmitSlugs = slugs.filter((s) => !CREDIBILITY_BASELINE_SLUGS.has(s));

if (newEmitSlugs.length > 0) {
  console.log("--- credibility-check (new-emit slugs only) ---");
  for (const slug of newEmitSlugs) {
    const credResult = detectPooledNarrative(slug, DEMOS_DIR);
    if (credResult.status === "pass") {
      console.log(`  PASS   ${slug}  credibility-check (0 pooled-placeholder fields)`);
    } else {
      for (const offense of credResult.offenses) {
        console.error(
          `  FAIL   credibility-check  slug=${offense.slug}  family=${offense.family}  path=${offense.path}  value="${offense.value}"`,
        );
        failed++;
      }
    }
  }
  console.log("");
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
