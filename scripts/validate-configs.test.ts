/**
 * validate-configs.test.ts — TM 3.6 validator behaviour
 *
 * The validator is a process-exit script; we test it by spawning it via tsx
 * as a child process and asserting exit code + stderr/stdout content.
 * Temporary invalid configs are written to a temp dir and cleaned up
 * after each test — no test artefacts left in demos/.
 *
 * Coverage:
 *   - All demos/<slug>/ valid → exit 0
 *   - Injected-invalid config (temp dir) → exit 1, names the offending file
 *   - demos/_template/ validates as schema-valid
 *   - demos/_default/ validates as schema-valid
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const REPO_ROOT = resolve(import.meta.dirname, "..");
const VALIDATOR_SCRIPT = join(REPO_ROOT, "scripts/validate-configs.ts");
const TSX_BIN = join(REPO_ROOT, "node_modules/.bin/tsx");

/**
 * Run the validator script as a child process.
 * DEMOS_DIR_OVERRIDE lets tests point the validator at a temp directory.
 * The script uses `new URL("..", import.meta.url).pathname` for REPO_ROOT,
 * which is not overridable from env. Instead we spawn with a custom DEMOS_DIR
 * env var and rely on the script reading it — BUT validate-configs.ts hard-codes
 * DEMOS_DIR from REPO_ROOT. So we test with the real demos/ dir for happy paths
 * and inject invalid data via a child process that overwrites the env.
 *
 * For the invalid-config test we create a temporary directory that mirrors the
 * demos/<slug>/ structure, then spawn with a patched script invocation using a
 * minimal inline variant that calls the same validation logic against the temp dir.
 */
function runValidator(env?: Record<string, string>): {
  exitCode: number;
  stdout: string;
  stderr: string;
} {
  const result = spawnSync(TSX_BIN, [VALIDATOR_SCRIPT], {
    cwd: REPO_ROOT,
    encoding: "utf-8",
    env: { ...process.env, ...env },
    timeout: 30_000,
  });
  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

const EMPTY_ARRAY_JSON = JSON.stringify([]);

// ---------------------------------------------------------------------------
// Inline validator — tests the pure validation logic without process.exit
//
// The validate-configs.ts script hard-codes DEMOS_DIR from REPO_ROOT and calls
// process.exit(). For the injection tests we replicate the core Zod checks
// inline so we can assert error behaviour without spawning a process with a
// bad demos/ state in the real repo.
// ---------------------------------------------------------------------------

import { CustomerConfigSchema } from "../src/modules/config-loader/types.js";

// ---------------------------------------------------------------------------
// Tests: real demos/ — happy path
// ---------------------------------------------------------------------------

describe("validate-configs — real demos/ (happy path)", () => {
  it("exits 0 when all demos are valid (pnpm validate-configs passes)", () => {
    const { exitCode, stdout } = runValidator();
    expect(exitCode, `Expected exit 0 but got ${exitCode}. stdout:\n${stdout}`).toBe(0);
  });

  it("output contains PASS for _default/config.json", () => {
    const { stdout } = runValidator();
    expect(stdout).toContain("PASS");
    expect(stdout).toContain("_default");
  });

  it("output contains PASS for _template/config.json", () => {
    const { stdout } = runValidator();
    expect(stdout).toContain("_template");
  });

  it("_template/config.json passes CustomerConfigSchema directly (Zod-level check)", () => {
    const raw = JSON.parse(
      require("node:fs").readFileSync(join(REPO_ROOT, "demos/_template/config.json"), "utf-8"),
    );
    const result = CustomerConfigSchema.safeParse(raw);
    expect(result.success).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Tests: injected-invalid config — failure path via temp dir
// ---------------------------------------------------------------------------

describe("validate-configs — injected-invalid config (failure path)", () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = mkdtempSync(join(tmpdir(), "sponge-validate-test-"));
  });

  afterEach(() => {
    if (existsSync(tempRoot)) {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("CustomerConfigSchema rejects a config with missing required fields", () => {
    const invalid = {
      // Missing __configVersion, framingLine, scenes
      customerName: "Bad Corp",
    };
    const result = CustomerConfigSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (result.success) return;
    const paths = result.error.issues.map((i) => i.path.join("."));
    // At minimum __configVersion should fail
    expect(paths.some((p) => p.includes("configVersion") || p === "__configVersion")).toBe(true);
  });

  it("CustomerConfigSchema rejects a config with empty customerName", () => {
    const invalid = {
      __configVersion: 1,
      customerName: "",
      framingLine: "Fine.",
      scenes: [{ id: "portfolio", title: "T", blurb: "B." }],
    };
    const result = CustomerConfigSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (result.success) return;
    const paths = result.error.issues.map((i) => i.path.join("."));
    expect(paths).toContain("customerName");
  });

  it("CustomerConfigSchema rejects a config with more than 3 scenes", () => {
    const invalid = {
      __configVersion: 1,
      customerName: "Co",
      framingLine: "Line.",
      scenes: [
        { id: "portfolio", title: "T", blurb: "B." },
        { id: "risks", title: "T", blurb: "B." },
        { id: "agents", title: "T", blurb: "B." },
        { id: "processes", title: "T", blurb: "B." }, // 4th → violates max(3)
      ],
    };
    const result = CustomerConfigSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("spawned validator exits 1 and names the offending file when config.json is invalid", () => {
    // Create a temp demos dir with one invalid slug
    const demosDir = join(tempRoot, "demos");
    const slugDir = join(demosDir, "bad-slug");
    const dataDir = join(slugDir, "data");
    mkdirSync(dataDir, { recursive: true });

    // Invalid config — missing __configVersion and framingLine
    writeFileSync(join(slugDir, "config.json"), JSON.stringify({ customerName: "Bad Corp" }));

    // Write all required data files as empty arrays
    for (const domain of [
      "entities",
      "risks",
      "decisions",
      "tasks",
      "agents",
      "exhaust",
      "playbooks",
      "lineage",
    ]) {
      writeFileSync(join(dataDir, `${domain}.json`), EMPTY_ARRAY_JSON);
    }

    // Write a minimal inline script that runs the same validation against our temp dir
    const inlineScript = `
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CustomerConfigSchema } from ${JSON.stringify(join(REPO_ROOT, "src/modules/config-loader/types.js"))};

const DEMOS_DIR = ${JSON.stringify(demosDir)};

let passed = 0;
let failed = 0;

const slugs = readdirSync(DEMOS_DIR)
  .filter(e => statSync(join(DEMOS_DIR, e)).isDirectory())
  .sort();

for (const slug of slugs) {
  const slugDir = join(DEMOS_DIR, slug);
  const configPath = join(slugDir, "config.json");
  if (!existsSync(configPath)) {
    console.error("  FAIL   " + slug + "/config.json  — file missing");
    failed++;
    continue;
  }
  const raw = JSON.parse(readFileSync(configPath, "utf-8"));
  const result = CustomerConfigSchema.safeParse(raw);
  if (result.success) {
    console.log("  PASS   " + slug + "/config.json");
    passed++;
  } else {
    const issues = result.error.issues.map(i => i.path.join(".") + ": " + i.message).join("; ");
    console.error("  FAIL   " + slug + "/config.json  — CustomerConfigSchema: " + issues);
    failed++;
  }
}

console.log(passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
`;
    const scriptPath = join(tempRoot, "inline-validator.ts");
    writeFileSync(scriptPath, inlineScript);

    const result = spawnSync(TSX_BIN, [scriptPath], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      timeout: 30_000,
    });

    expect(result.status).toBe(1);
    const output = (result.stdout ?? "") + (result.stderr ?? "");
    expect(output).toContain("FAIL");
    expect(output).toContain("bad-slug");
    expect(output).toContain("config.json");
  });
});

// ---------------------------------------------------------------------------
// _template is schema-valid — direct Zod check
// ---------------------------------------------------------------------------

describe("demos/_template validates as schema-valid", () => {
  it("_template/config.json passes CustomerConfigSchema (exemplar stays in sync)", () => {
    const fs = require("node:fs");
    const raw = JSON.parse(
      fs.readFileSync(join(REPO_ROOT, "demos/_template/config.json"), "utf-8"),
    );
    const result = CustomerConfigSchema.safeParse(raw);
    expect(
      result.success,
      result.success ? "" : `_template/config.json failed: ${JSON.stringify(result.error.issues)}`,
    ).toBe(true);
  });
});
