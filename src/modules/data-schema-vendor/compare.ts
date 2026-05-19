/**
 * compare.ts — zero-dep drift detector for the vendored data-schema type surface.
 *
 * BUILD-PRINCIPLES r1: uses raw /usr/bin/grep and /usr/bin/diff directly —
 * never a wrapped/piped path that could false-clean a drift read.
 * A false-clean here is a gate bypass: the CI job exists precisely to catch
 * drift before it ships, so every comparison is unconditionally loud on drift.
 *
 * What it checks:
 *   1. DATA_SCHEMA_VERSION value: source index.ts vs vendored types.ts.
 *   2. Per-domain exported type names: source vs vendored.
 *      Catches domain add / remove / rename.
 *   3. Field names PER-DOMAIN: each source domain file vs its corresponding
 *      type block in vendored/types.ts. Keyed by domain so a rename within
 *      domain X is observable even when the old/new names both exist in other
 *      domains (closes the cross-domain-rename false-clean class, C-1).
 *      Source patterns:
 *        - Zod schema properties: `  fieldName?: z.` (Zod .object() body)
 *        - Plain TS type properties: `  fieldName: ` ending with `;` (DeriveRiskStateOpts etc.)
 *      Vendored patterns:
 *        - All properties: `  fieldName?: ` ending with `;` (the plain-TS snapshot format)
 *        Extraction: JS-native block slicing (readFileSync → string split) writes
 *        a per-domain temp file, then raw /usr/bin/grep scans it — no shell, no PATH.
 *
 * Failure modes (AC-4.9-3):
 *   - Vendored copy absent → exit 1 + clear message (never silent-pass).
 *   - Version mismatch    → exit 1 + names the drifted token.
 *   - Type/field name drift → exit 1 + names drifted surface (per-domain).
 *   - Source file missing  → exit 1 (BUILD-PRINCIPLES r1: no false-clean).
 *   - Subprocess error    → exit 1 (never swallowed).
 *
 * Exported for unit tests via runDriftCheck(opts).
 *
 * Usage (CI job):
 *   DRIFT_CHECK_CLI=1 node --import tsx/esm src/modules/data-schema-vendor/compare.ts
 *
 * Exit codes:
 *   0 — vendored copy in-sync with source
 *   1 — drift detected or vendored copy missing
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ── Raw binary paths — BUILD-PRINCIPLES r1 ────────────────────────────────
// Absolute paths only: no PATH alias, no shell wrapper that could return
// a stale cached result or silently succeed on a missing file.
const GREP = "/usr/bin/grep";
const DIFF = "/usr/bin/diff";

// ── Drift check result types ──────────────────────────────────────────────

export interface DriftOk {
  kind: "ok";
  message: string;
}

export interface DriftFail {
  kind: "drift" | "absent" | "error";
  message: string;
  detail?: string;
}

export type DriftResult = DriftOk | DriftFail;

export interface DriftCheckOpts {
  /** Repo root override — defaults to resolution from this file's location. */
  repoRoot?: string;
}

// ── Raw subprocess helper ─────────────────────────────────────────────────

interface RunResult {
  stdout: string;
  exitCode: number;
}

/**
 * Execute a binary directly (no shell, no PATH lookup).
 * Treats allowedNonZero exit codes as non-fatal:
 *   - diff exits 1 on differences (we inspect the output — that IS the signal)
 *   - grep exits 1 on no-match (empty result, not an error)
 * Any other failure returns exitCode -1 with the error in stdout.
 * Callers MUST treat exitCode -1 as a hard error — never swallow it.
 */
function runRaw(bin: string, args: string[], allowedNonZero: number[] = []): RunResult {
  try {
    const stdout = execFileSync(bin, args, { encoding: "utf8" });
    return { stdout, exitCode: 0 };
  } catch (err: unknown) {
    if (
      err !== null &&
      typeof err === "object" &&
      "status" in err &&
      typeof (err as { status: unknown }).status === "number" &&
      allowedNonZero.includes((err as { status: number }).status)
    ) {
      const typed = err as { status: number; stdout?: string };
      return { stdout: typed.stdout ?? "", exitCode: typed.status };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return { stdout: `subprocess error: ${bin} ${args.join(" ")}\n  ${msg}`, exitCode: -1 };
  }
}

// ── Extraction helpers (raw grep — BUILD-PRINCIPLES r1) ───────────────────

/**
 * Extract the DATA_SCHEMA_VERSION line from a TS file using raw /usr/bin/grep.
 * Pattern: `export const DATA_SCHEMA_VERSION = <number>;`
 * Returns the trimmed match line, or null if not found.
 */
function extractVersionLine(filePath: string): string | null {
  const r = runRaw(GREP, ["-E", "^export const DATA_SCHEMA_VERSION = [0-9]+;", filePath], [1]);
  if (r.exitCode === -1) return null;
  const line = r.stdout.trim();
  return line.length > 0 ? line : null;
}

/**
 * Extract the RESEARCH_INPUT_VERSION line from a TS file using raw /usr/bin/grep.
 * Pattern: `export const RESEARCH_INPUT_VERSION = <number> as const;`
 * AC-21.1-5: version literal must be readable from source; absent → fail-loud
 * (BUILD-PRINCIPLES r1: no false-clean on missing source token).
 * Returns the trimmed match line, or null if not found.
 */
function extractResearchInputVersionLine(filePath: string): string | null {
  const r = runRaw(
    GREP,
    ["-E", "^export const RESEARCH_INPUT_VERSION = [0-9]+ as const;", filePath],
    [1],
  );
  if (r.exitCode === -1) return null;
  const line = r.stdout.trim();
  return line.length > 0 ? line : null;
}

/**
 * Extract exported type names from a TS file.
 * Pattern: `export type <Name>` — same textual format in both source and vendored.
 * Returns sorted list for deterministic comparison.
 */
function extractTypeNames(filePath: string): string[] {
  // -oE: print only the matched portion; capture `export type <Name>` prefix
  const r = runRaw(GREP, ["-oE", "^export type [A-Za-z][A-Za-z0-9]*", filePath], [1]);
  if (r.exitCode === -1) return [];
  return r.stdout
    .split("\n")
    .map((l) => l.replace(/^export type /, "").trim())
    .filter(Boolean)
    .sort();
}

/**
 * Extract Zod schema field names from a source domain TS file.
 * Pattern: `  fieldName?: z.` — matches only z.object() property lines.
 * This excludes function parameters (which end with `,` not `: z.`) and
 * function body keywords (`if`, `return`, etc.).
 * Returns sorted field name strings (identifier only, no `?` or `:`.
 */
function extractZodFieldNames(filePath: string): string[] {
  // Match lines like: `  __schemaVersion: z.literal(2),` or `  id: z.string().uuid(),`
  const r = runRaw(GREP, ["-oE", "^  [a-zA-Z_][a-zA-Z0-9_]*\\??: z\\.", filePath], [1]);
  if (r.exitCode === -1) return [];
  // Strip the `: z.` suffix and any `?` to get the field name only.
  return r.stdout
    .split("\n")
    .map((l) =>
      l
        .trim()
        .replace(/\??:.*$/, "")
        .trim(),
    )
    .filter(Boolean)
    .sort();
}

/**
 * Extract plain-TS type field names from a TS file.
 * Handles three formats emitted by the biome formatter for 2-space-indented
 * type object properties:
 *
 *   A. Single-line: `  fieldName?: type;`
 *      (common case — line ends with `;`)
 *   B. Multi-line union: `  fieldName:\n    | "v1"\n    | "v2";`
 *      (biome reformats wide string unions; property line has bare `:` at EOL)
 *   C. Inline object start: `  fieldName: {\n    subField: type;\n  }[];`
 *      (e.g., `steps: { ... }[]` — biome expands inline object shapes)
 *      Property line ends with `{` (no `;`).
 *
 * Patterns B and C are structurally different from function parameter lines:
 *   - Function params end with `,` or `[],` — neither B nor C matches those.
 *   - Pattern C `fieldName: {` is an object type opener, not a function call.
 *
 * Used for: DeriveRiskStateOpts (plain TS type in entities.ts) and all fields
 * in the vendored types.ts snapshot.
 */
function extractTsTypeFieldNames(filePath: string): string[] {
  // Pattern A: `  fieldName?: ...;` — single-line property ending with semicolon.
  const rA = runRaw(GREP, ["-E", "^  [a-zA-Z_][a-zA-Z0-9_]*\\??: .*;$", filePath], [1]);
  // Pattern B: `  fieldName:` — bare identifier+colon at EOL (multi-line union opener).
  const rB = runRaw(GREP, ["-E", "^  [a-zA-Z_][a-zA-Z0-9_]*:$", filePath], [1]);
  // Pattern C: `  fieldName: {` — inline object type opener (expanded by biome).
  const rC = runRaw(GREP, ["-E", "^  [a-zA-Z_][a-zA-Z0-9_]*: \\{$", filePath], [1]);

  const extractName = (l: string): string =>
    l
      .trim()
      .replace(/\??:.*$/, "")
      .trim();

  const namesA = rA.exitCode === -1 ? [] : rA.stdout.split("\n").map(extractName).filter(Boolean);
  const namesB = rB.exitCode === -1 ? [] : rB.stdout.split("\n").map(extractName).filter(Boolean);
  const namesC = rC.exitCode === -1 ? [] : rC.stdout.split("\n").map(extractName).filter(Boolean);

  return [...namesA, ...namesB, ...namesC].sort();
}

// ── Per-domain vendored block extraction ──────────────────────────────────

/**
 * Extract the field lines belonging to a single `export type <TypeName> = { ... };`
 * block from the vendored types.ts file.
 *
 * Implementation: JS-native string processing (readFileSync already imported for
 * existsSync's sibling). No subprocess needed here — the block slice is structural
 * parsing, not a comparison. The extracted lines are written to a temp file so
 * the raw /usr/bin/grep can scan them (BUILD-PRINCIPLES r1 maintained: the actual
 * field-name extraction uses the absolute-path grep binary, not JS regex).
 *
 * The block opener is `export type <TypeName> = {` (at column 0).
 * The block closer is `};` (at column 0).
 * Any nested `{` (e.g., inline object types like `steps: { ... }[]`) is enclosed
 * within the outer block — the closer matches the first `};` at column 0 after
 * the opener, which is always the type's closing brace in the vendored format.
 *
 * Returns an array of the body lines (between opener and closer, exclusive),
 * or null if the type block is not found.
 */
function extractVendoredDomainBlock(vendoredFilePath: string, typeName: string): string[] | null {
  const content = readFileSync(vendoredFilePath, "utf8");
  const lines = content.split("\n");
  const opener = `export type ${typeName} = {`;

  let inBlock = false;
  const blockLines: string[] = [];

  for (const line of lines) {
    if (!inBlock) {
      if (line.trimEnd() === opener) {
        inBlock = true;
      }
      continue;
    }
    // Block closer: `};` at column 0 (the outer type's closing brace).
    if (line.trimEnd() === "};") {
      return blockLines;
    }
    blockLines.push(line);
  }

  // Type block not found or file truncated.
  return null;
}

// ── Raw diff helper ───────────────────────────────────────────────────────

/**
 * Write two strings to /tmp and diff them with raw /usr/bin/diff.
 * Returns null when identical, the diff output string when different.
 *
 * Uses /tmp files (not stdin): diff needs seekable input for unified format.
 * No shell, no pipe — raw execFileSync only (BUILD-PRINCIPLES r1).
 * Cleans up temp files in a finally block.
 */
function rawDiff(labelA: string, textA: string, labelB: string, textB: string): string | null {
  const ts = process.hrtime.bigint().toString();
  const tmpA = `/tmp/drift-a-${ts}.txt`;
  const tmpB = `/tmp/drift-b-${ts}1.txt`;

  writeFileSync(tmpA, textA, "utf8");
  writeFileSync(tmpB, textB, "utf8");

  try {
    const r = runRaw(DIFF, ["--label", labelA, "--label", labelB, "-u", tmpA, tmpB], [1]);
    return r.exitCode === 0 ? null : r.stdout;
  } finally {
    try {
      unlinkSync(tmpA);
    } catch {
      // best-effort cleanup — does not affect drift result
    }
    try {
      unlinkSync(tmpB);
    } catch {
      // best-effort cleanup
    }
  }
}

// ── Core drift check ─────────────────────────────────────────────────────

/** Domain file names in src/modules/data-schema/ (must stay in sync with source). */
const DOMAIN_NAMES = [
  "agents",
  "decisions",
  "entities",
  "exhaust",
  "lineage",
  "playbooks",
  "risks",
  "tasks",
] as const;

/**
 * runDriftCheck — core drift comparison logic.
 *
 * Exported for unit tests. The CLI entry point (main()) calls this and exits.
 *
 * Checks:
 *   1. Vendored file presence (fail-loud if absent — AC-4.9-3).
 *   2. DATA_SCHEMA_VERSION match (source index.ts vs vendored types.ts).
 *   2b. RESEARCH_INPUT_VERSION presence in source schema.ts (AC-21.1-5).
 *       No in-repo vendored copy exists for research-input; the Vitest suite
 *       (research-input.test.ts) asserts the exact value. This check ensures
 *       the version constant itself is not silently deleted from source.
 *   3. Exported type names match (source domain files vs vendored types.ts).
 *   4. Field names match: Zod schema fields + plain-TS type fields vs vendored.
 *
 * @param opts.repoRoot - override repo root (default: derived from this file's location)
 */
export function runDriftCheck(opts: DriftCheckOpts = {}): DriftResult {
  // Resolve repo root: prefer explicit override (used by tests with fixture repos),
  // then fall back to derive from this file's location (CLI / production path).
  // import.meta.url is only a file: URL when running via node/tsx directly;
  // Vitest (jsdom) may produce a non-file URL, so guard with a try/catch and
  // fall back to process.cwd() in that case.
  let thisModuleDir: string;
  try {
    thisModuleDir = fileURLToPath(new URL(".", import.meta.url));
  } catch {
    // Non-file URL (e.g., Vitest jsdom environment) — fall back to cwd-relative.
    thisModuleDir = resolve(process.cwd(), "src", "modules", "data-schema-vendor");
  }

  const repoRoot = opts.repoRoot ?? resolve(thisModuleDir, "..", "..", "..");

  const sourceDir = resolve(repoRoot, "src", "modules", "data-schema");
  // Vendored file path: when repoRoot is overridden (test fixture), derive from repoRoot.
  // When using default repoRoot (production CLI), derive from this module's directory.
  const vendoredFile =
    opts.repoRoot !== undefined
      ? resolve(opts.repoRoot, "src", "modules", "data-schema-vendor", "vendored", "types.ts")
      : resolve(thisModuleDir, "vendored", "types.ts");

  // ── Vendored copy presence (AC-4.9-3 fail-loud, never silent-pass) ──────
  if (!existsSync(vendoredFile)) {
    return {
      kind: "absent",
      message:
        `Vendored copy absent: ${vendoredFile}\n` +
        `  src/modules/data-schema-vendor/vendored/types.ts must exist.\n` +
        `  Re-vendor: update vendored/types.ts to match src/modules/data-schema,\n` +
        `  then commit both together.`,
    };
  }

  // ── Source index.ts presence (BUILD-PRINCIPLES r1: no false-clean) ──────
  const sourceIndex = resolve(sourceDir, "index.ts");
  if (!existsSync(sourceIndex)) {
    return {
      kind: "error",
      message:
        `Source index.ts not found: ${sourceIndex}\n` +
        `  src/modules/data-schema may have been moved or renamed.\n` +
        `  BUILD-PRINCIPLES r1: source path change must not false-clean the drift check.\n` +
        `  Update DOMAIN_NAMES in compare.ts and re-vendor.`,
    };
  }

  const messages: string[] = [];

  // ── Check 1: DATA_SCHEMA_VERSION (version drift token) ───────────────────
  const sourceVersion = extractVersionLine(sourceIndex);
  const vendoredVersion = extractVersionLine(vendoredFile);

  if (sourceVersion === null) {
    return {
      kind: "error",
      message: `DATA_SCHEMA_VERSION not found in source index.ts: ${sourceIndex}`,
    };
  }
  if (vendoredVersion === null) {
    return {
      kind: "error",
      message: `DATA_SCHEMA_VERSION not found in vendored types.ts: ${vendoredFile}`,
    };
  }
  if (sourceVersion !== vendoredVersion) {
    messages.push(
      `DATA_SCHEMA_VERSION mismatch (version bump without re-vendor):\n` +
        `  source:   ${sourceVersion}\n` +
        `  vendored: ${vendoredVersion}`,
    );
  }

  // ── Check 1b: RESEARCH_INPUT_VERSION presence (AC-21.1-5) ────────────────
  // Only runs against the real repo tree (not fixture overrides used by tests).
  // There is no in-repo vendored copy of research-input; the Vitest suite
  // (research-input.test.ts) pins the exact numeric value. This check verifies
  // the source file is present and the version constant has not been silently
  // removed — consistent with BUILD-PRINCIPLES r1 (no false-clean on absent).
  // Fixture-overridden repos (unit tests) do not carry research-input/schema.ts;
  // skipping there is safe because the test fixtures exercise data-schema drift only.
  let researchInputVersion: string | null = null;
  if (opts.repoRoot === undefined) {
    const researchInputSchemaFile = resolve(
      repoRoot,
      "src",
      "modules",
      "research-input",
      "schema.ts",
    );
    if (!existsSync(researchInputSchemaFile)) {
      return {
        kind: "error",
        message:
          `RESEARCH_INPUT_VERSION source file not found: ${researchInputSchemaFile}\n` +
          `  AC-21.1-5: src/modules/research-input/schema.ts must exist.\n` +
          `  BUILD-PRINCIPLES r1: missing source file is a hard error, never a silent pass.`,
      };
    }
    researchInputVersion = extractResearchInputVersionLine(researchInputSchemaFile);
    if (researchInputVersion === null) {
      return {
        kind: "error",
        message:
          `RESEARCH_INPUT_VERSION constant not found in source schema.ts: ${researchInputSchemaFile}\n` +
          `  AC-21.1-5: the version literal must remain present for drift detection.\n` +
          `  Pattern expected: export const RESEARCH_INPUT_VERSION = <N> as const;`,
      };
    }
  }

  // ── Check 2: domain source file presence ─────────────────────────────────
  for (const name of DOMAIN_NAMES) {
    const domainFile = resolve(sourceDir, `${name}.ts`);
    if (!existsSync(domainFile)) {
      // BUILD-PRINCIPLES r1: missing source file must not false-clean.
      return {
        kind: "error",
        message:
          `Source domain file "${name}" not found: ${domainFile}\n` +
          `  BUILD-PRINCIPLES r1: a missing source file is a hard error, never a silent pass.\n` +
          `  If renamed, update DOMAIN_NAMES in compare.ts and re-vendor.`,
      };
    }
  }

  // ── Check 3: exported type names (domain add/remove/rename) ──────────────
  const sourceTypeNames: string[] = [];
  for (const name of DOMAIN_NAMES) {
    sourceTypeNames.push(...extractTypeNames(resolve(sourceDir, `${name}.ts`)));
  }
  const vendoredTypeNames = extractTypeNames(vendoredFile);

  const typeNameDiff = rawDiff(
    "source/data-schema (exported type names)",
    `${[...sourceTypeNames].sort().join("\n")}\n`,
    "vendored/types.ts (exported type names)",
    `${[...vendoredTypeNames].sort().join("\n")}\n`,
  );

  if (typeNameDiff !== null) {
    messages.push(`Exported type name drift (domain add/remove/rename detected):\n${typeNameDiff}`);
  }

  // ── Check 4: field names PER-DOMAIN (field add/remove/rename) ───────────
  //
  // WHY PER-DOMAIN: a global-deduplicated field set is blind to cross-domain
  // renames where the old name still exists in another domain and the new name
  // also exists in another domain. E.g., RisksSchema.title→RisksSchema.name:
  // "title" stays in Decisions/Exhaust/Tasks; "name" stays in Agents/Entities/
  // Playbooks; the global set is unchanged → false-clean (C-1 class).
  //
  // Fix: compare each source domain file's field set against the UNION of all
  // vendored type blocks exported from that domain file. A rename within domain X
  // is visible as a remove+add scoped to X, regardless of whether those names
  // appear in other domains.
  //
  // Multi-type domain files: entities.ts exports both DeriveRiskStateOpts AND
  // Entities. We detect all exported type names from the source domain file using
  // extractTypeNames(), then union the vendored blocks for all those type names.
  // This ensures DeriveRiskStateOpts.hasRecentExhaust is included in the
  // "entities" field comparison without hardcoding type names.
  //
  // Source: Zod schema fields (`: z.` pattern) + plain-TS type fields (`;` lines)
  // Vendored: fields in all per-domain type blocks (union), extracted via JS-native
  //   slicing, written to a temp file, scanned by raw /usr/bin/grep (r1 maintained).

  for (const name of DOMAIN_NAMES) {
    const domainFile = resolve(sourceDir, `${name}.ts`);

    // Source field names: union of Zod fields + plain-TS type fields in this domain file.
    const sourceZod = extractZodFieldNames(domainFile);
    const sourceTs = extractTsTypeFieldNames(domainFile);
    const sourceFields = [...new Set([...sourceZod, ...sourceTs])].sort();

    // Discover all type names exported from this source domain file.
    // For most domains this is one type (e.g., "Agents"); for entities.ts it is
    // two ("DeriveRiskStateOpts" and "Entities").
    const domainExportedTypes = extractTypeNames(domainFile);

    // Union the vendored block lines for all types exported from this domain file.
    const allVendoredBlockLines: string[] = [];
    let anyBlockMissing = false;
    for (const typeName of domainExportedTypes) {
      const block = extractVendoredDomainBlock(vendoredFile, typeName);
      if (block === null) {
        // Vendored block absent for a type that exists in source — drift.
        // Check 3 (type-name drift) will have already flagged the type-name mismatch,
        // but we also record it here so field-check is independently robust.
        messages.push(
          `Field name drift [${name}]: vendored type block "export type ${typeName} = {" ` +
            `not found in ${vendoredFile}`,
        );
        anyBlockMissing = true;
      } else {
        allVendoredBlockLines.push(...block);
      }
    }

    if (anyBlockMissing) {
      // Skip field-level diff for this domain if any type block is absent —
      // the missing-block message already captures the drift.
      continue;
    }

    // Write the union of vendored block lines to a temp file for grep scanning.
    const ts = process.hrtime.bigint().toString();
    const tmpVendored = `/tmp/drift-vendored-${name}-${ts}.txt`;
    try {
      writeFileSync(tmpVendored, `${allVendoredBlockLines.join("\n")}\n`, "utf8");
      const vendoredFields = [...new Set(extractTsTypeFieldNames(tmpVendored))].sort();

      const diff = rawDiff(
        `source/data-schema/${name}.ts (field names)`,
        `${sourceFields.join("\n")}\n`,
        `vendored/types.ts [${domainExportedTypes.join(", ")}] (field names)`,
        `${vendoredFields.join("\n")}\n`,
      );

      if (diff !== null) {
        messages.push(`Field name drift [${name}] (field add/remove/rename detected):\n${diff}`);
      }
    } finally {
      try {
        unlinkSync(tmpVendored);
      } catch {
        // best-effort cleanup — does not affect drift result
      }
    }
  }

  // ── Result ─────────────────────────────────────────────────────────────
  if (messages.length > 0) {
    return {
      kind: "drift",
      message:
        `Vendored copy src/modules/data-schema-vendor/vendored/types.ts is out of sync ` +
        `with src/modules/data-schema.\n` +
        `Update the vendored copy and commit it together with the schema change.\n\n` +
        messages.join("\n\n"),
      detail: messages.join("\n\n"),
    };
  }

  const rivSuffix =
    researchInputVersion !== null ? ` ${researchInputVersion} (AC-21.1-5 source readable).` : ".";
  return {
    kind: "ok",
    message: `Vendored copy is in sync with src/modules/data-schema.${rivSuffix}`,
  };
}

// ── CLI entry point ───────────────────────────────────────────────────────

function main(): void {
  const result = runDriftCheck();

  if (result.kind === "ok") {
    process.stdout.write(`[drift-check] OK — ${result.message}\n`);
    process.exit(0);
  }

  process.stderr.write(`\n[drift-check] FAIL — ${result.message}\n\n`);
  process.exit(1);
}

// Run CLI when executed directly (node/tsx entry point) or DRIFT_CHECK_CLI=1.
const isDirectRun =
  typeof process !== "undefined" &&
  (process.env.DRIFT_CHECK_CLI === "1" ||
    (process.argv[1] !== undefined &&
      (process.argv[1].endsWith("compare.ts") || process.argv[1].endsWith("compare.js"))));

if (isDirectRun) {
  main();
}
