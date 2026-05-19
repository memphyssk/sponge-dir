/**
 * spot-check/cli.ts — CLI entry point for `pnpm run spot-check -- <slug>`.
 *
 * Renders a human-readable summary of an emitted demos/<slug>/ WITHOUT
 * launching the full Vite demo (AC-4.8-1).
 *
 * Non-TTY/CI safe: all output is written to stdout/stderr via process.stdout.write
 * and process.stderr.write — no ANSI escapes that would corrupt pipe output
 * (AC-4.8-3 non-TTY).
 *
 * Read-only: this file never writes or mutates anything in demos/ (AC-4.8-3).
 *
 * Exit codes:
 *   0 — valid emitted slug; summary printed to stdout
 *   1 — missing slug arg or invalid/missing/partially-written slug; typed
 *       friendly error printed to stderr (never a raw stack trace)
 */

import { resolve } from "node:path";

import { buildSummary } from "./reader.js";
import type { SpotCheckSummary } from "./types.js";

// ---------------------------------------------------------------------------
// Repo root — resolved relative to this compiled file's location.
// scripts/validate-configs.ts uses the same `new URL("..", import.meta.url)`
// pattern to locate demos/; we mirror it here.
// ---------------------------------------------------------------------------

const REPO_ROOT = new URL("../../..", import.meta.url).pathname;
const DEFAULT_DEMOS_DIR = resolve(REPO_ROOT, "demos");

// ---------------------------------------------------------------------------
// formatSummary — pure, deterministic; works identically in TTY and non-TTY.
// No ANSI colour codes — CI/pipe safe (AC-4.8-3).
// ---------------------------------------------------------------------------

/**
 * formatSummary — renders a SpotCheckSummary as a human-readable multi-line
 * string. Deterministic on identical inputs (same output every call).
 */
export function formatSummary(summary: SpotCheckSummary): string {
  const lines: string[] = [];

  lines.push(`spot-check: ${summary.slug}`);
  lines.push(`${"=".repeat(40)}`);
  lines.push(`customer : ${summary.customerName}`);
  lines.push(`framing  : ${summary.framingLine}`);
  if (summary.icpShape !== undefined) {
    lines.push(`icp-shape: ${summary.icpShape}`);
  }
  lines.push("");

  // Scenes
  lines.push(`scenes (${summary.scenes.count}):`);
  for (let i = 0; i < summary.scenes.count; i++) {
    const id = summary.scenes.ids[i] ?? "(unknown)";
    const title = summary.scenes.titles[i] ?? "(unknown)";
    lines.push(`  [${i + 1}] ${id} — ${title}`);
  }
  lines.push("");

  // Domain counts
  lines.push("domain record counts:");
  lines.push(`  entities  : ${summary.domains.entities}`);
  lines.push(`  exhaust   : ${summary.domains.exhaust}`);
  lines.push(`  risks     : ${summary.domains.risks}`);
  lines.push(`  decisions : ${summary.domains.decisions}`);
  lines.push(`  tasks     : ${summary.domains.tasks}`);
  lines.push(`  agents    : ${summary.domains.agents}`);
  lines.push(`  playbooks : ${summary.domains.playbooks}`);
  lines.push(`  lineage   : ${summary.domains.lineage}`);
  lines.push("");

  // Entity breakdown
  lines.push(`entities (${summary.entities.count}):`);
  lines.push(`  by-type      : ${formatRecord(summary.entities.byType)}`);
  lines.push(`  by-status    : ${formatRecord(summary.entities.byStatus)}`);
  lines.push(`  by-trajectory: ${formatRecord(summary.entities.byTrajectory)}`);
  lines.push("");

  // Exhaust breakdown
  lines.push(`exhaust (${summary.exhaust.count}):`);
  lines.push(`  by-source: ${formatRecord(summary.exhaust.bySource)}`);

  return lines.join("\n");
}

/** Format a Record<string,number> as "key:n, key:n" — compact, pipe-safe. */
function formatRecord(rec: Readonly<Record<string, number>>): string {
  const entries = Object.entries(rec);
  if (entries.length === 0) return "(none)";
  return entries.map(([k, v]) => `${k}:${v}`).join(", ");
}

// ---------------------------------------------------------------------------
// parseSlugArg — extract slug from argv; exported for unit-testing.
// Mirrors parseCustomerSlug() in scripts/demo.ts.
// ---------------------------------------------------------------------------

/**
 * parseSlugArg — extract the first positional arg from argv as the slug.
 *
 * @param argv - Argument vector (typically process.argv.slice(2)).
 * @returns The slug string, or undefined when no positional arg is present.
 */
export function parseSlugArg(argv: string[]): string | undefined {
  // Accept the first non-flag argument as the slug.
  const positional = argv.find((a) => !a.startsWith("-"));
  return positional === "" ? undefined : positional;
}

// ---------------------------------------------------------------------------
// run — main CLI logic; exported for unit-testing and the guard below.
//
// AC-4.8-3 non-TTY: output via process.stdout.write / process.stderr.write.
// AC-4.8-3 friendly-typed-error: all failures go through SpotCheckError.
// ---------------------------------------------------------------------------

/**
 * run — executes the spot-check CLI logic.
 *
 * @param argv     - Argument vector (process.argv.slice(2)).
 * @param demosDir - Absolute path to demos/ root (injectable for tests).
 * @returns Exit code: 0 on success, 1 on any error.
 */
export async function run(argv: string[], demosDir: string = DEFAULT_DEMOS_DIR): Promise<number> {
  const slug = parseSlugArg(argv);

  if (slug === undefined) {
    process.stderr.write(
      [
        "spot-check: error — no slug supplied",
        "usage: pnpm run spot-check -- <slug>",
        "       slug = the directory name under demos/ (e.g. goautonomous)",
        "",
      ].join("\n"),
    );
    return 1;
  }

  const result = buildSummary(slug, demosDir);

  if (result.status === "error") {
    process.stderr.write(
      [`spot-check: error [${result.error.kind}]`, result.error.message, ""].join("\n"),
    );
    return 1;
  }

  process.stdout.write(`${formatSummary(result.summary)}\n`);
  return 0;
}

// ---------------------------------------------------------------------------
// Entry-point guard — only run when this file is the direct entry point.
// Same ES-module pattern used by scripts/demo.ts.
// ---------------------------------------------------------------------------

if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) {
  const code = await run(process.argv.slice(2));
  process.exit(code);
}
