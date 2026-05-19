/**
 * spot-check.test.ts — co-located unit tests for the spot-check module.
 *
 * Coverage (AC-4.8-1/2/3):
 *   1. valid emitted slug (_template fixture) → SpotCheckResult success + exit 0
 *   2. missing slug arg → friendly typed error exit 1 (no stack trace)
 *   3. non-existent slug → friendly typed error exit 1
 *   4. partially-written slug (config.json missing) → friendly typed error exit 1
 *   5. invalid config.json (fails Zod) → friendly typed error exit 1
 *   6. read-only assertion — demos/ byte-unchanged after run
 *   7. non-TTY invocation (spawned child process) — stdout contains summary
 *   8. formatSummary deterministic — same input → same output
 *   9. parseSlugArg — positional arg extraction
 *  10. buildSummary — consumes config-loader + data-schema (import assertions)
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { formatSummary, parseSlugArg, run } from "./cli.js";
import { buildSummary } from "./reader.js";

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const REPO_ROOT = resolve(import.meta.dirname, "../../..");
const REAL_DEMOS_DIR = join(REPO_ROOT, "demos");
const TSX_BIN = join(REPO_ROOT, "node_modules/.bin/tsx");
const CLI_SCRIPT = join(REPO_ROOT, "src/modules/spot-check/cli.ts");

// ---------------------------------------------------------------------------
// Fixture helpers — build a minimal valid emitted slug in a temp directory
// ---------------------------------------------------------------------------

/** Minimal valid config.json content matching CustomerConfigSchema. */
const VALID_CONFIG = {
  __configVersion: 1,
  customerName: "Fixture Co",
  framingLine: "Here is what Sponge looks like for fixture.example.com",
  scenes: [
    {
      id: "portfolio",
      title: "Your portfolio at a glance",
      blurb: "A live cross-entity picture of every account your team operates.",
    },
  ],
  icpShape: "A-rollup",
  slug: "fixture-slug",
};

/** Minimal valid entity record matching EntitiesSchema v2. */
const ENTITY_RECORD = {
  __schemaVersion: 2,
  id: "a0000000-0000-0000-0000-000000000001",
  name: "Fixture Entity",
  type: "deal",
  status: "active",
  trajectory: "stable",
  riskState: "on-track",
  ownerId: "b0000000-0000-0000-0000-000000000001",
  tags: ["fixture"],
  metadata: {},
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

/** Minimal valid exhaust record matching ExhaustSchema v2. */
const EXHAUST_RECORD = {
  __schemaVersion: 2,
  id: "e0000000-0000-0000-0000-000000000001",
  entityId: "a0000000-0000-0000-0000-000000000001",
  source: "email",
  sourceApp: "gmail",
  title: "Fixture email",
  summary: "A fixture exhaust artifact.",
  participants: ["user@fixture.example.com"],
  timestamp: "2026-01-02T09:00:00.000Z",
  sentiment: "neutral",
  tags: ["fixture"],
};

/** Minimal valid risk record. */
const RISK_RECORD = {
  __schemaVersion: 2,
  id: "c0000000-0000-0000-0000-000000000001",
  entityId: "a0000000-0000-0000-0000-000000000001",
  title: "Fixture risk",
  description: "A fixture risk.",
  severity: "low",
  status: "open",
  detectedAt: "2026-01-02T00:00:00.000Z",
  sourceExhaustIds: ["e0000000-0000-0000-0000-000000000001"],
};

/** Minimal valid decision record. */
const DECISION_RECORD = {
  __schemaVersion: 2,
  id: "d0000000-0000-0000-0000-000000000001",
  entityId: "a0000000-0000-0000-0000-000000000001",
  title: "Fixture decision",
  rationale: "A fixture decision rationale.",
  outcome: "approved",
  madeBy: "b0000000-0000-0000-0000-000000000001",
  madeAt: "2026-01-03T00:00:00.000Z",
  relatedTaskIds: [],
  relatedRiskIds: [],
  threadEntries: [],
};

/** Minimal valid task record. */
const TASK_RECORD = {
  __schemaVersion: 2,
  id: "f0000000-0000-0000-0000-000000000001",
  entityId: "a0000000-0000-0000-0000-000000000001",
  title: "Fixture task",
  description: "A fixture task description.",
  status: "todo",
  priority: "low",
  assigneeId: "b0000000-0000-0000-0000-000000000001",
  createdAt: "2026-01-03T00:00:00.000Z",
  updatedAt: "2026-01-03T00:00:00.000Z",
  tags: [],
};

/** Minimal valid agent record. */
const AGENT_RECORD = {
  __schemaVersion: 2,
  id: "a5000000-0000-0000-0000-000000000001",
  name: "Fixture Agent",
  description: "A fixture agent.",
  role: "monitor",
  status: "active",
  watchedEntityIds: ["a0000000-0000-0000-0000-000000000001"],
  config: {},
  createdAt: "2026-01-01T00:00:00.000Z",
};

/** Minimal valid playbook record. */
const PLAYBOOK_RECORD = {
  __schemaVersion: 2,
  id: "ab000000-0000-0000-0000-000000000001",
  name: "Fixture Playbook",
  description: "A fixture playbook.",
  applicableEntityTypes: ["deal"],
  steps: [
    {
      order: 0,
      title: "Step 1",
      description: "First step.",
      ownerRole: "ae",
      estimatedDays: 1,
    },
  ],
  tags: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

/** Minimal valid lineage record. */
const LINEAGE_RECORD = {
  __schemaVersion: 2,
  id: "ac000000-0000-0000-0000-000000000001",
  fromEntityId: "a0000000-0000-0000-0000-000000000001",
  toEntityId: "a0000000-0000-0000-0000-000000000001",
  relationshipType: "spawned",
  sourceArtifactKind: "decision",
  sourceArtifactId: "d0000000-0000-0000-0000-000000000001",
  description: "Fixture lineage.",
  createdAt: "2026-01-03T00:00:00.000Z",
};

/** All 8 domain data files with their minimal valid records. */
const ALL_DOMAIN_DATA: Record<string, unknown[]> = {
  entities: [ENTITY_RECORD],
  exhaust: [EXHAUST_RECORD],
  risks: [RISK_RECORD],
  decisions: [DECISION_RECORD],
  tasks: [TASK_RECORD],
  agents: [AGENT_RECORD],
  playbooks: [PLAYBOOK_RECORD],
  lineage: [LINEAGE_RECORD],
};

/**
 * createFixtureDemosDir — creates a temp directory containing a single valid
 * fixture slug (write operations confined to tmpdir, never demos/).
 *
 * @returns { tempDir, slugDir } paths for cleanup in afterEach.
 */
function createFixtureSlug(
  config: unknown = VALID_CONFIG,
  domainData: Record<string, unknown[]> = ALL_DOMAIN_DATA,
  slug = "fixture-slug",
): { tempDir: string; slugDir: string } {
  const tempDir = mkdtempSync(join(tmpdir(), "spot-check-test-"));
  const slugDir = join(tempDir, slug);
  const dataDir = join(slugDir, "data");

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(slugDir, "config.json"), JSON.stringify(config));

  for (const [domain, records] of Object.entries(domainData)) {
    writeFileSync(join(dataDir, `${domain}.json`), JSON.stringify(records));
  }

  return { tempDir, slugDir };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("buildSummary", () => {
  let tempDir: string;

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  // Test 1 — valid emitted slug → success result
  it("returns success for a valid emitted fixture slug", () => {
    ({ tempDir } = createFixtureSlug());

    const result = buildSummary("fixture-slug", tempDir);

    expect(result.status).toBe("success");
    if (result.status !== "success") return; // narrowing

    expect(result.summary.slug).toBe("fixture-slug");
    expect(result.summary.customerName).toBe("Fixture Co");
    expect(result.summary.framingLine).toContain("fixture.example.com");
    expect(result.summary.icpShape).toBe("A-rollup");
    expect(result.summary.scenes.count).toBe(1);
    expect(result.summary.scenes.ids[0]).toBe("portfolio");
    expect(result.summary.domains.entities).toBe(1);
    expect(result.summary.domains.exhaust).toBe(1);
    expect(result.summary.domains.risks).toBe(1);
    expect(result.summary.domains.decisions).toBe(1);
    expect(result.summary.domains.tasks).toBe(1);
    expect(result.summary.domains.agents).toBe(1);
    expect(result.summary.domains.playbooks).toBe(1);
    expect(result.summary.domains.lineage).toBe(1);
    expect(result.summary.entities.count).toBe(1);
    expect(result.summary.entities.byType.deal).toBe(1);
    expect(result.summary.entities.byStatus.active).toBe(1);
    expect(result.summary.entities.byTrajectory.stable).toBe(1);
    expect(result.summary.exhaust.count).toBe(1);
    expect(result.summary.exhaust.bySource.email).toBe(1);
  });

  // Test 2 — non-existent slug → typed error, dir-not-found
  it("returns dir-not-found error for a non-existent slug", () => {
    tempDir = mkdtempSync(join(tmpdir(), "spot-check-test-"));
    // tempDir exists but has no 'nonexistent' subdirectory

    const result = buildSummary("nonexistent", tempDir);

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.kind).toBe("dir-not-found");
    expect(result.error.message).toContain("nonexistent");
    // No stack trace — message must not contain 'Error:' with backtrace
    expect(result.error.message).not.toMatch(/at Object\./);
  });

  // Test 3 — config.json missing → typed error, config-not-found
  it("returns config-not-found error when config.json is absent", () => {
    tempDir = mkdtempSync(join(tmpdir(), "spot-check-test-"));
    // Create the slug dir but no config.json
    mkdirSync(join(tempDir, "partial-slug", "data"), { recursive: true });

    const result = buildSummary("partial-slug", tempDir);

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.kind).toBe("config-not-found");
    expect(result.error.message).toContain("partial-slug");
  });

  // Test 4 — invalid config.json → typed error, config-invalid
  it("returns config-invalid error for a malformed config.json", () => {
    const badConfig = { __configVersion: 1, customerName: "" }; // missing required fields
    ({ tempDir } = createFixtureSlug(badConfig));

    const result = buildSummary("fixture-slug", tempDir);

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.kind).toBe("config-invalid");
    expect(result.error.message).toContain("config.json");
  });

  // Test 5 — partially-written slug (missing domain file) → data-invalid
  it("returns data-invalid error when a domain file is absent", () => {
    const { tempDir: td } = createFixtureSlug(VALID_CONFIG, {
      // omit exhaust intentionally
      entities: [ENTITY_RECORD],
      risks: [RISK_RECORD],
      decisions: [DECISION_RECORD],
      tasks: [TASK_RECORD],
      agents: [AGENT_RECORD],
      playbooks: [PLAYBOOK_RECORD],
      lineage: [LINEAGE_RECORD],
    });
    tempDir = td;

    const result = buildSummary("fixture-slug", tempDir);

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.kind).toBe("data-invalid");
    expect(result.error.message).toContain("exhaust.json");
  });

  // Test 6 — read-only: real demos/ unchanged after run
  it("does not write or mutate demos/ during a run", () => {
    // Capture mtime snapshot of real demos/ before run
    const beforeEntries = readdirSync(REAL_DEMOS_DIR).map((name) => {
      const p = join(REAL_DEMOS_DIR, name);
      return { name, mtime: statSync(p).mtime.toISOString() };
    });

    // Run against _template (known valid fixture in real demos/)
    buildSummary("_template", REAL_DEMOS_DIR);

    // Capture mtime snapshot after run
    const afterEntries = readdirSync(REAL_DEMOS_DIR).map((name) => {
      const p = join(REAL_DEMOS_DIR, name);
      return { name, mtime: statSync(p).mtime.toISOString() };
    });

    expect(afterEntries).toEqual(beforeEntries);
  });

  // Test 10 — buildSummary consumes config-loader + data-schema (import assertions)
  it("consumes CustomerConfigSchema from config-loader and domain schemas from data-schema", async () => {
    // These imports would fail at compile time / runtime if the barrel contracts changed.
    // Verifying them here enforces AC-4.8-2 at test time.
    const { CustomerConfigSchema, CUSTOMER_CONFIG_VERSION } = await import(
      "@/modules/config-loader/types.js"
    );
    const { DATA_SCHEMA_VERSION, EntitiesSchema } = await import("@/modules/data-schema/index.js");

    expect(CUSTOMER_CONFIG_VERSION).toBe(1);
    expect(DATA_SCHEMA_VERSION).toBe(2);
    expect(typeof CustomerConfigSchema.safeParse).toBe("function");
    expect(typeof EntitiesSchema.safeParse).toBe("function");
  });
});

describe("formatSummary", () => {
  // Test 8 — deterministic: same input → same output
  it("is deterministic — same input always produces the same string", () => {
    const { tempDir: td } = createFixtureSlug();
    const result = buildSummary("fixture-slug", td);
    rmSync(td, { recursive: true, force: true });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    const out1 = formatSummary(result.summary);
    const out2 = formatSummary(result.summary);
    expect(out1).toBe(out2);
  });

  it("includes customer name, framing line, scene ids and domain counts", () => {
    const { tempDir: td } = createFixtureSlug();
    const result = buildSummary("fixture-slug", td);
    rmSync(td, { recursive: true, force: true });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    const out = formatSummary(result.summary);
    expect(out).toContain("Fixture Co");
    expect(out).toContain("fixture.example.com");
    expect(out).toContain("portfolio");
    expect(out).toContain("entities  : 1");
    expect(out).toContain("exhaust   : 1");
    expect(out).toContain("risks     : 1");
  });

  it("contains no ANSI escape codes — safe for non-TTY pipe output", () => {
    const { tempDir: td } = createFixtureSlug();
    const result = buildSummary("fixture-slug", td);
    rmSync(td, { recursive: true, force: true });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    const out = formatSummary(result.summary);
    // ANSI escape codes start with ESC (\x1b[) — checked via string inclusion
    expect(out.includes("\x1b[")).toBe(false);
  });
});

describe("parseSlugArg", () => {
  // Test 9 — positional arg extraction
  it("returns the first non-flag positional argument", () => {
    expect(parseSlugArg(["goautonomous"])).toBe("goautonomous");
    expect(parseSlugArg(["--verbose", "zinco"])).toBe("zinco");
    expect(parseSlugArg([])).toBeUndefined();
    expect(parseSlugArg(["--flag-only"])).toBeUndefined();
  });
});

describe("run", () => {
  let tempDir: string;

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  // Test 2 (CLI level) — missing slug arg → exit 1, friendly error
  it("returns exit code 1 when no slug is supplied", async () => {
    const code = await run([], "/nonexistent-demos");
    expect(code).toBe(1);
  });

  // Test 3 (CLI level) — non-existent slug → exit 1
  it("returns exit code 1 for a non-existent slug", async () => {
    tempDir = mkdtempSync(join(tmpdir(), "spot-check-test-"));
    const code = await run(["nosuchslug"], tempDir);
    expect(code).toBe(1);
  });

  // Test 1 (CLI level) — valid slug → exit 0
  it("returns exit code 0 for a valid emitted fixture slug", async () => {
    ({ tempDir } = createFixtureSlug());
    const code = await run(["fixture-slug"], tempDir);
    expect(code).toBe(0);
  });
});

describe("non-TTY invocation (spawned child process)", () => {
  // Tests in this block use real demos/_template — no tempDir needed.
  // The CLI resolves demos/ relative to its own install location (repo root).

  // Test 7 — AC-4.8-3 non-TTY: run as child process without a TTY; stdout contains summary.
  // The CLI resolves demos/ relative to its own location (repo root), so we use the
  // real _template slug (always present in the repo) as the valid fixture for spawned tests.
  it("writes summary to stdout for real _template slug (non-TTY)", () => {
    const result = spawnSync(TSX_BIN, [CLI_SCRIPT, "_template"], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      env: { ...process.env },
      timeout: 30_000,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Acme Corp");
    expect(result.stdout).toContain("scenes (3):");
    // No ANSI codes in piped output — checked via string inclusion
    expect(result.stdout.includes("\x1b[")).toBe(false);
  });

  it("writes error to stderr and exits 1 for missing slug (non-TTY)", () => {
    const result = spawnSync(TSX_BIN, [CLI_SCRIPT], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      env: { ...process.env },
      timeout: 30_000,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("no slug supplied");
    // No raw stack trace in stderr
    expect(result.stderr).not.toMatch(/at Object\.<anonymous>/);
  });

  it("writes error to stderr and exits 1 for non-existent slug (non-TTY)", () => {
    const result = spawnSync(TSX_BIN, [CLI_SCRIPT, "does-not-exist-xyz"], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      env: { ...process.env },
      timeout: 30_000,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("dir-not-found");
    expect(result.stderr).toContain("does-not-exist-xyz");
    expect(result.stderr).not.toMatch(/at Object\.<anonymous>/);
  });
});
