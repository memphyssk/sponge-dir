/**
 * data-schema-vendor unit tests (AC-4.9-1, AC-4.9-2, AC-4.9-3)
 *
 * Tests the runDriftCheck() compare logic directly — no subprocess needed.
 * The CI job itself (check-vendored-schema-drift) exercises the CLI entrypoint
 * in CI; these tests prove the compare logic is sound.
 *
 * Coverage:
 *   1. in-sync → DriftResult.kind "ok"                (baseline)
 *   2. field-add fixture → drift detected              (AC-4.9-3)
 *   3. version-bump-without-revendor → drift detected  (AC-4.9-3)
 *   4. vendored-copy absent → fail-loud (kind "absent") (AC-4.9-3)
 *   5. source domain file missing → kind "error"        (BUILD-PRINCIPLES r1 no false-clean)
 *   6–11. C-1 regression goldens — per-domain rename/add/remove, multi-type domain,
 *         in-sync control, and still-green existing checks.
 *
 * Approach: runDriftCheck accepts an opts.repoRoot override so tests can point
 * it at fixture directories without modifying the live repo tree.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { runDriftCheck } from "./compare.js";

// ── Fixture builders ───────────────────────────────────────────────────────

/**
 * Minimal valid data-schema source layout for fixture repos.
 * Mirrors the structure of src/modules/data-schema with a single domain "agents".
 */
interface FixtureOpts {
  /** DATA_SCHEMA_VERSION in source/index.ts */
  sourceVersion: number;
  /** DATA_SCHEMA_VERSION in vendored/types.ts */
  vendoredVersion: number;
  /** Extra field lines to add to the source agents.ts */
  extraSourceField?: string;
  /** Whether to omit the vendored/types.ts file entirely */
  omitVendored?: boolean;
  /** Whether to omit a source domain file (agents.ts) to test source-missing path */
  omitSourceDomain?: boolean;
}

function buildFixtureRepo(opts: FixtureOpts): string {
  const root = mkdtempSync(join(tmpdir(), "drift-fixture-"));
  const dataSchemaDir = join(root, "src", "modules", "data-schema");
  const vendorDir = join(root, "src", "modules", "data-schema-vendor", "vendored");

  mkdirSync(dataSchemaDir, { recursive: true });
  mkdirSync(vendorDir, { recursive: true });

  // Source index.ts — contains DATA_SCHEMA_VERSION.
  writeFileSync(
    join(dataSchemaDir, "index.ts"),
    `export const DATA_SCHEMA_VERSION = ${opts.sourceVersion};\n` +
      `export type { Agents } from "./agents.js";\n` +
      `export { AgentsSchema } from "./agents.js";\n`,
    "utf8",
  );

  // Source agents.ts — a minimal domain file with a typed field surface.
  const extraLine = opts.extraSourceField ? `  ${opts.extraSourceField}\n` : "";
  if (!opts.omitSourceDomain) {
    writeFileSync(
      join(dataSchemaDir, "agents.ts"),
      `import { z } from "zod";\n` +
        `export const AgentsSchema = z.object({\n` +
        `  __schemaVersion: z.literal(2),\n` +
        `  id: z.string().uuid(),\n` +
        `  name: z.string().min(1),\n` +
        `${extraLine}` +
        `});\n` +
        `export type Agents = z.infer<typeof AgentsSchema>;\n`,
      "utf8",
    );
  }

  // Stub out remaining 7 domain files so compare.ts doesn't error on missing files.
  //
  // FIXTURE CORRECTNESS (B-6 iter-1 fix):
  // The OLD stubs used a single-line inline format:
  //   z.object({ __schemaVersion: z.literal(2) })
  // The C-1 fix's Zod grep pattern requires each field on its OWN LINE with
  // 2-space indent:
  //   `^  fieldName\??: z\.`
  // A single-line stub yields 0 source fields detected → the per-domain comparison
  // sees source={} vs vendored={__schemaVersion} → spurious drift (false-positive).
  // The FIXTURE was wrong, not the detector.
  //
  // Fix: write every stub in the real multi-line field format that mirrors how
  // the real src/modules/data-schema/*.ts files are formatted (e.g. risks.ts):
  //   export const FooSchema = z.object({
  //     __schemaVersion: z.literal(2),
  //   });
  // With this format, extractZodFieldNames() detects `__schemaVersion` in source,
  // and the vendored side has `  __schemaVersion: 2;` on its own line per domain.
  // Source fields = vendored fields = {__schemaVersion} → no drift → true-negative.
  //
  // This is a fixture correction, NOT a detector loosening. compare.ts is untouched.
  const otherDomains = [
    "decisions",
    "entities",
    "exhaust",
    "lineage",
    "playbooks",
    "risks",
    "tasks",
  ];
  for (const domain of otherDomains) {
    writeFileSync(
      join(dataSchemaDir, `${domain}.ts`),
      `import { z } from "zod";\n` +
        `export const ${cap(domain)}Schema = z.object({\n` +
        `  __schemaVersion: z.literal(2),\n` +
        `});\n` +
        `export type ${cap(domain)} = z.infer<typeof ${cap(domain)}Schema>;\n`,
      "utf8",
    );
  }

  // Vendored types.ts — the snapshot.
  if (!opts.omitVendored) {
    writeFileSync(
      join(vendorDir, "types.ts"),
      `export const DATA_SCHEMA_VERSION = ${opts.vendoredVersion};\n` +
        `export type Agents = {\n` +
        `  __schemaVersion: 2;\n` +
        `  id: string;\n` +
        `  name: string;\n` +
        `};\n` +
        // Stubs for the other 7 domains (one field: __schemaVersion, matching the
        // multi-line source stubs above).
        otherDomains.map((d) => `export type ${cap(d)} = {\n  __schemaVersion: 2;\n};\n`).join(""),
      "utf8",
    );
  }

  return root;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── C-1 regression fixture builder ────────────────────────────────────────
//
// Builds a fixture repo for C-1 (cross-domain-rename false-clean) testing.
//
// The C-1 class: a field renamed in domain X where:
//   - the OLD name still exists in another domain (e.g., Decisions, Tasks)
//   - the NEW name already exists in another domain (e.g., Agents, Entities)
// Under the OLD flat-global-Set comparison, the global field set is unchanged
// → false-clean (kind:"ok" when it should be kind:"drift").
// Under the NEW per-domain comparison, domain "risks" source fields ≠ vendored
// fields → correctly reports kind:"drift".
//
// opts:
//   sourceRisksFields:   Zod field lines in source risks.ts (after the rename)
//   vendoredRisksFields: type fields in vendored Risks block (stale snapshot)
//   otherDomainFieldsInSource: extra field names that appear in OTHER domains in
//     source (and in source agents/entities/decisions/tasks stubs). Used to
//     prove that cross-domain presence does NOT suppress per-domain detection.

interface C1FixtureOpts {
  sourceRisksFields: string[]; // e.g. ["name: z.string().min(1),"]
  vendoredRisksFields: string[]; // e.g. ["title: string;"]
  /** If provided, stub agents.ts gains these extra Zod field lines (simulates
   *  "name already exists in agents domain"). */
  extraAgentsSourceFields?: string[];
  /** If provided, stub decisions.ts gains these extra Zod field lines (simulates
   *  "title still exists in decisions domain"). */
  extraDecisionsSourceFields?: string[];
  /** If provided, stub entities.ts gains these extra Zod field lines. */
  extraEntitiesSourceFields?: string[];
  /** Override vendored Agents block fields */
  vendoredAgentsFields?: string[];
  /** Override vendored Decisions block fields */
  vendoredDecisionsFields?: string[];
  /** Override vendored Entities block fields */
  vendoredEntitiesFields?: string[];
}

function buildC1FixtureRepo(opts: C1FixtureOpts): string {
  const root = mkdtempSync(join(tmpdir(), "c1-fixture-"));
  const dataSchemaDir = join(root, "src", "modules", "data-schema");
  const vendorDir = join(root, "src", "modules", "data-schema-vendor", "vendored");

  mkdirSync(dataSchemaDir, { recursive: true });
  mkdirSync(vendorDir, { recursive: true });

  // Source index.ts
  writeFileSync(
    join(dataSchemaDir, "index.ts"),
    `export const DATA_SCHEMA_VERSION = 2;\n` +
      `export type { Risks } from "./risks.js";\n` +
      `export { RisksSchema } from "./risks.js";\n`,
    "utf8",
  );

  // Source risks.ts — the domain under test (fields controlled by opts)
  const risksSourceFieldLines = opts.sourceRisksFields.map((f) => `  ${f}\n`).join("");
  writeFileSync(
    join(dataSchemaDir, "risks.ts"),
    `import { z } from "zod";\n` +
      `export const RisksSchema = z.object({\n` +
      `  __schemaVersion: z.literal(2),\n` +
      `${risksSourceFieldLines}` +
      `});\n` +
      `export type Risks = z.infer<typeof RisksSchema>;\n`,
    "utf8",
  );

  // Source agents.ts — sibling domain; may carry fields that the old global Set
  // would have "counted" as satisfying the risks domain's requirement
  const agentsExtra = (opts.extraAgentsSourceFields ?? []).map((f) => `  ${f}\n`).join("");
  writeFileSync(
    join(dataSchemaDir, "agents.ts"),
    `import { z } from "zod";\n` +
      `export const AgentsSchema = z.object({\n` +
      `  __schemaVersion: z.literal(2),\n` +
      `  id: z.string().uuid(),\n` +
      `${agentsExtra}` +
      `});\n` +
      `export type Agents = z.infer<typeof AgentsSchema>;\n`,
    "utf8",
  );

  // Source decisions.ts — sibling domain
  const decisionsExtra = (opts.extraDecisionsSourceFields ?? []).map((f) => `  ${f}\n`).join("");
  writeFileSync(
    join(dataSchemaDir, "decisions.ts"),
    `import { z } from "zod";\n` +
      `export const DecisionsSchema = z.object({\n` +
      `  __schemaVersion: z.literal(2),\n` +
      `  id: z.string().uuid(),\n` +
      `${decisionsExtra}` +
      `});\n` +
      `export type Decisions = z.infer<typeof DecisionsSchema>;\n`,
    "utf8",
  );

  // Source entities.ts — sibling domain; may carry DeriveRiskStateOpts + Entities
  const entitiesExtra = (opts.extraEntitiesSourceFields ?? []).map((f) => `  ${f}\n`).join("");
  writeFileSync(
    join(dataSchemaDir, "entities.ts"),
    `import { z } from "zod";\n` +
      `export type DeriveRiskStateOpts = {\n` +
      `  hasRecentExhaust: boolean;\n` +
      `};\n` +
      `export const EntitiesSchema = z.object({\n` +
      `  __schemaVersion: z.literal(2),\n` +
      `  id: z.string().uuid(),\n` +
      `${entitiesExtra}` +
      `});\n` +
      `export type Entities = z.infer<typeof EntitiesSchema>;\n`,
    "utf8",
  );

  // Remaining stub domains (exhaust, lineage, playbooks, tasks) — multi-line format
  const remainingStubs = ["exhaust", "lineage", "playbooks", "tasks"];
  for (const domain of remainingStubs) {
    writeFileSync(
      join(dataSchemaDir, `${domain}.ts`),
      `import { z } from "zod";\n` +
        `export const ${cap(domain)}Schema = z.object({\n` +
        `  __schemaVersion: z.literal(2),\n` +
        `});\n` +
        `export type ${cap(domain)} = z.infer<typeof ${cap(domain)}Schema>;\n`,
      "utf8",
    );
  }

  // Vendored types.ts — deliberately stale for the domain under test
  const risksVendoredFieldLines = opts.vendoredRisksFields.map((f) => `  ${f}\n`).join("");
  const agentsVendoredFields = opts.vendoredAgentsFields ?? ["id: string;"];
  const decisionsVendoredFields = opts.vendoredDecisionsFields ?? ["id: string;"];
  const entitiesVendoredFields = opts.vendoredEntitiesFields ?? ["id: string;"];

  writeFileSync(
    join(vendorDir, "types.ts"),
    `export const DATA_SCHEMA_VERSION = 2;\n` +
      // Agents
      `export type Agents = {\n` +
      `  __schemaVersion: 2;\n` +
      agentsVendoredFields.map((f) => `  ${f}\n`).join("") +
      `};\n` +
      // Decisions
      `export type Decisions = {\n` +
      `  __schemaVersion: 2;\n` +
      decisionsVendoredFields.map((f) => `  ${f}\n`).join("") +
      `};\n` +
      // Entities — multi-type: DeriveRiskStateOpts + Entities
      `export type DeriveRiskStateOpts = {\n` +
      `  hasRecentExhaust: boolean;\n` +
      `};\n` +
      `export type Entities = {\n` +
      `  __schemaVersion: 2;\n` +
      entitiesVendoredFields.map((f) => `  ${f}\n`).join("") +
      `};\n` +
      // Exhaust stub
      `export type Exhaust = {\n  __schemaVersion: 2;\n};\n` +
      // Lineage stub
      `export type Lineage = {\n  __schemaVersion: 2;\n};\n` +
      // Playbooks stub
      `export type Playbooks = {\n  __schemaVersion: 2;\n};\n` +
      // Risks — stale snapshot (controlled by opts)
      `export type Risks = {\n` +
      `  __schemaVersion: 2;\n` +
      `${risksVendoredFieldLines}` +
      `};\n` +
      // Tasks stub
      `export type Tasks = {\n  __schemaVersion: 2;\n};\n`,
    "utf8",
  );

  return root;
}

// ── Test suite ────────────────────────────────────────────────────────────

describe("data-schema-vendor / runDriftCheck", () => {
  let fixtureRoot: string | undefined;

  afterEach(() => {
    if (fixtureRoot !== undefined) {
      rmSync(fixtureRoot, { recursive: true, force: true });
      fixtureRoot = undefined;
    }
  });

  // ── Test 1: in-sync ─────────────────────────────────────────────────────
  //
  // WHY THIS IS NOW A TRUE-NEGATIVE FOR THE RIGHT REASON:
  // After the fixture fix, the 7 stub domains use multi-line format so
  // extractZodFieldNames() finds __schemaVersion in source, and the vendored
  // stubs have __schemaVersion: 2; on its own line → source == vendored per
  // domain → no drift. The in-sync test passes because the fixture is
  // *realistic*, not because the detector was loosened.
  it("returns ok when vendored copy matches source (in-sync baseline)", () => {
    fixtureRoot = buildFixtureRepo({ sourceVersion: 2, vendoredVersion: 2 });
    const result = runDriftCheck({ repoRoot: fixtureRoot });

    expect(result.kind).toBe("ok");
    expect(result.message).toMatch(/in sync/i);
  });

  // ── Test 2: field-add in source → drift detected ────────────────────────
  it("returns drift when source gains a new field not in vendored copy (AC-4.9-3)", () => {
    fixtureRoot = buildFixtureRepo({
      sourceVersion: 2,
      vendoredVersion: 2,
      // Add a new field "description: string;" to source agents.ts
      extraSourceField: "description: z.string(),",
    });
    const result = runDriftCheck({ repoRoot: fixtureRoot });

    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/out of sync|drift/i);
  });

  // ── Test 3: version bump without re-vendor → drift detected ────────────
  it("returns drift on DATA_SCHEMA_VERSION bump without re-vendoring (AC-4.9-3)", () => {
    fixtureRoot = buildFixtureRepo({
      sourceVersion: 3, // bumped in source
      vendoredVersion: 2, // still at old version
    });
    const result = runDriftCheck({ repoRoot: fixtureRoot });

    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/DATA_SCHEMA_VERSION|mismatch|out of sync/i);
  });

  // ── Test 4: vendored copy absent → fail-loud ────────────────────────────
  it("returns absent (fail-loud) when vendored/types.ts does not exist (AC-4.9-3)", () => {
    fixtureRoot = buildFixtureRepo({
      sourceVersion: 2,
      vendoredVersion: 2,
      omitVendored: true,
    });
    const result = runDriftCheck({ repoRoot: fixtureRoot });

    expect(result.kind).toBe("absent");
    expect(result.message).toMatch(/absent|not found/i);
  });

  // ── Test 5: source domain file missing → error (no false-clean) ─────────
  it("returns error (not ok) when a source domain file is missing (BUILD-PRINCIPLES r1)", () => {
    fixtureRoot = buildFixtureRepo({
      sourceVersion: 2,
      vendoredVersion: 2,
      omitSourceDomain: true, // agents.ts removed from source
    });
    const result = runDriftCheck({ repoRoot: fixtureRoot });

    // Must NOT return "ok" — missing source must not false-clean.
    expect(result.kind).not.toBe("ok");
  });
});

// ── Barrel smoke tests ────────────────────────────────────────────────────

describe("data-schema-vendor / barrel (index.ts)", () => {
  it("exports DATA_SCHEMA_VERSION === 2 from vendored snapshot", async () => {
    const { DATA_SCHEMA_VERSION } = await import("./index.js");
    expect(DATA_SCHEMA_VERSION).toBe(2);
  });

  it("exports vendored type aliases (Agents, Entities, etc.) — type-only, no runtime value", async () => {
    // Type exports don't exist at runtime; this import must succeed without error.
    const mod = await import("./index.js");
    // The module exports the version constant and the compare function.
    expect(typeof mod.DATA_SCHEMA_VERSION).toBe("number");
    expect(typeof mod.runDriftCheck).toBe("function");
  });
});

// ── C-1 regression goldens ────────────────────────────────────────────────
//
// Each golden is falsifiable:
//   RED-without-8320fef:  pre-C-1 flat-global-Set → kind:"ok" (false-clean)
//   GREEN-with-8320fef:   per-domain comparison   → kind:"drift" (correct)
//
// The C-1 bug: the old comparison accumulated field names across ALL domains
// into a single global Set. If the old name existed in domain A and the new
// name existed in domain B, the global set contained both → the risks domain's
// stale vendored snapshot appeared "covered" → kind:"ok" (false-clean).
// The fix keys the comparison per-domain so domain "risks" is compared only
// against the vendored Risks block, regardless of what names appear elsewhere.

describe("data-schema-vendor / C-1 regression goldens (per-domain rename detection)", () => {
  const fixtureRoots: string[] = [];

  afterEach(() => {
    for (const root of fixtureRoots.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  // ── C-1 Golden 1: canonical C-1 instance (risks.title → risks.name) ────
  //
  // Scenario:
  //   Source  risks.ts:    has field `name` (renamed FROM `title`)
  //   Vendored Risks:      has field `title` (stale snapshot)
  //   Source  agents.ts:   has field `name` (so "name" exists in global set)
  //   Source  decisions.ts: has field `title` (so "title" exists in global set)
  //
  // OLD flat-global-Set: global = {..., name, title, ...} → risks vendored
  //   `title` is "present globally" → false-clean (kind:"ok").
  // NEW per-domain: risks source fields = {__schemaVersion, name}; risks
  //   vendored fields = {__schemaVersion, title} → name≠title → kind:"drift".
  //
  // RED-without-8320fef: kind:"ok" (false-clean, the C-1 production instance)
  // GREEN-with-8320fef:  kind:"drift"
  it("C-1 GOLDEN: risks.title→risks.name rename detected even when 'name' exists in agents and 'title' exists in decisions", () => {
    const root = buildC1FixtureRepo({
      // Source risks.ts uses `name` (new field after rename)
      sourceRisksFields: ["name: z.string().min(1),"],
      // Vendored Risks still has `title` (stale)
      vendoredRisksFields: ["title: string;"],
      // agents domain has `name` → old global Set sees "name" as present globally
      extraAgentsSourceFields: ["name: z.string().min(1),"],
      vendoredAgentsFields: ["id: string;", "name: string;"],
      // decisions domain has `title` → old global Set sees "title" as present globally
      extraDecisionsSourceFields: ["title: z.string().min(1),"],
      vendoredDecisionsFields: ["id: string;", "title: string;"],
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    // Must be drift: per-domain comparison detects title≠name in risks domain.
    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/out of sync|drift/i);
  });

  // ── C-1 Golden 2: field ADDED to risks whose name exists in another domain ─
  //
  // Scenario:
  //   Source  risks.ts:    gains field `entityId` (which already exists in agents/entities)
  //   Vendored Risks:      does NOT have `entityId` (stale snapshot)
  //   Source  agents.ts:   has `entityId`
  //
  // OLD flat-global-Set: "entityId" in global set from agents → risks "entityId"
  //   appears "covered" → false-clean (kind:"ok").
  // NEW per-domain: risks vendored fields = {__schemaVersion} (no entityId) vs
  //   risks source fields = {__schemaVersion, entityId} → kind:"drift".
  //
  // RED-without-8320fef: kind:"ok"
  // GREEN-with-8320fef:  kind:"drift"
  it("C-1 GOLDEN: field added to risks whose name already exists in agents domain → drift", () => {
    const root = buildC1FixtureRepo({
      // Source risks.ts gains `entityId`
      sourceRisksFields: ["entityId: z.string().uuid(),"],
      // Vendored Risks does NOT have entityId (stale)
      vendoredRisksFields: [],
      // agents domain has `entityId` → old global Set sees it as present
      extraAgentsSourceFields: ["entityId: z.string().uuid(),"],
      vendoredAgentsFields: ["id: string;", "entityId: string;"],
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/out of sync|drift/i);
  });

  // ── C-1 Golden 3: field REMOVED from risks whose name still exists in another domain ─
  //
  // Scenario:
  //   Source  risks.ts:    removes field `severity` (dropped from risks domain)
  //   Vendored Risks:      still has `severity` (stale snapshot)
  //   Source  decisions.ts: has `severity` in some form
  //
  // OLD flat-global-Set: "severity" in global set from decisions → risks vendored
  //   `severity` appears "covered" → false-clean (kind:"ok").
  // NEW per-domain: risks source fields = {__schemaVersion} (no severity) vs
  //   risks vendored fields = {__schemaVersion, severity} → kind:"drift".
  //
  // RED-without-8320fef: kind:"ok"
  // GREEN-with-8320fef:  kind:"drift"
  it("C-1 GOLDEN: field removed from risks whose name still exists in another domain → drift", () => {
    const root = buildC1FixtureRepo({
      // Source risks.ts NO LONGER has `severity` (field removed)
      sourceRisksFields: [],
      // Vendored Risks still has `severity` (stale)
      vendoredRisksFields: ["severity: string;"],
      // decisions domain has `severity` → old global Set sees it as present globally
      extraDecisionsSourceFields: ["severity: z.string(),"],
      vendoredDecisionsFields: ["id: string;", "severity: string;"],
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/out of sync|drift/i);
  });

  // ── C-1 Golden 4: multi-type domain (entities.ts) gains field, vendored stale ─
  //
  // entities.ts exports BOTH DeriveRiskStateOpts AND Entities. The per-domain
  // comparison unions vendored blocks for ALL types exported from that source
  // file. This golden verifies that a field addition to EntitiesSchema is
  // detected even when that field name appears in a sibling domain.
  //
  // Scenario:
  //   Source  entities.ts: EntitiesSchema gains field `teamId`
  //   Vendored Entities:   does NOT have `teamId` (stale)
  //   Source  agents.ts:   has `teamId` (so "teamId" in global set)
  //
  // OLD flat-global-Set: "teamId" in global set from agents → entities "teamId"
  //   appears "covered" → false-clean.
  // NEW per-domain: entities source fields union = {hasRecentExhaust, __schemaVersion,
  //   id, teamId} vs entities vendored union = {hasRecentExhaust, __schemaVersion, id}
  //   → teamId missing in vendored → kind:"drift".
  //
  // RED-without-8320fef: kind:"ok"
  // GREEN-with-8320fef:  kind:"drift"
  it("C-1 GOLDEN: multi-type domain (entities/DeriveRiskStateOpts) gains field — audited sibling", () => {
    const root = buildC1FixtureRepo({
      // risks domain is in-sync (not the one under test here)
      sourceRisksFields: ["severity: z.string(),"],
      vendoredRisksFields: ["severity: string;"],
      // entities.ts source gains `teamId` in EntitiesSchema
      extraEntitiesSourceFields: ["teamId: z.string().uuid(),"],
      // entities vendored does NOT have teamId (stale)
      vendoredEntitiesFields: ["id: string;"],
      // agents has `teamId` → old global Set sees it globally
      extraAgentsSourceFields: ["teamId: z.string().uuid(),"],
      vendoredAgentsFields: ["id: string;", "teamId: string;"],
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/out of sync|drift/i);
  });

  // ── C-1 Golden 5: in-sync control (realistic multi-line fixture) → ok ───
  //
  // When all domain source fields EXACTLY match their vendored counterparts
  // (per-domain), runDriftCheck must return kind:"ok". This proves the detector
  // is not over-detecting (no false-positives). It uses the corrected multi-line
  // fixture format, ensuring the true-negative is valid.
  //
  // This is the GREEN-without / GREEN-with control case:
  //   Both old and new comparison return ok when source == vendored per domain.
  it("C-1 in-sync control: all domains in sync with realistic multi-line fixture → ok", () => {
    const root = buildC1FixtureRepo({
      // risks domain: source and vendored both have `severity`
      sourceRisksFields: ["severity: z.string(),"],
      vendoredRisksFields: ["severity: string;"],
      // agents has `name`; vendored Agents has `name` — in sync
      extraAgentsSourceFields: ["name: z.string().min(1),"],
      vendoredAgentsFields: ["id: string;", "name: string;"],
      // decisions has `title`; vendored Decisions has `title` — in sync
      extraDecisionsSourceFields: ["title: z.string().min(1),"],
      vendoredDecisionsFields: ["id: string;", "title: string;"],
      // entities: id in-sync with vendored
      extraEntitiesSourceFields: [],
      vendoredEntitiesFields: ["id: string;"],
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    // Must be ok: in-sync per domain, no over-detection.
    expect(result.kind).toBe("ok");
    expect(result.message).toMatch(/in sync/i);
  });

  // ── Still-green: DATA_SCHEMA_VERSION bump → drift ───────────────────────
  // Confirm this class (pre-existing test 3) still catches a version bump.
  // Version mismatch is checked BEFORE per-domain field comparison.
  it("STILL-GREEN: DATA_SCHEMA_VERSION bump alone → drift (version check unaffected by C-1 fix)", () => {
    const root = buildFixtureRepo({
      sourceVersion: 3,
      vendoredVersion: 2,
    });
    // Not using fixtureRoots[] because this is a buildFixtureRepo() root,
    // cleaned up via the outer afterEach below.
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).toBe("drift");
    expect(result.message).toMatch(/DATA_SCHEMA_VERSION|mismatch|out of sync/i);
  });

  // ── Still-green: vendored-absent → kind:"absent" ─────────────────────────
  it("STILL-GREEN: vendored-absent → kind:'absent' (fail-loud unaffected)", () => {
    const root = buildFixtureRepo({
      sourceVersion: 2,
      vendoredVersion: 2,
      omitVendored: true,
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).toBe("absent");
  });

  // ── Still-green: source-domain-missing → kind:"error" ────────────────────
  it("STILL-GREEN: source-domain-missing → kind:'error' (no false-clean unaffected)", () => {
    const root = buildFixtureRepo({
      sourceVersion: 2,
      vendoredVersion: 2,
      omitSourceDomain: true,
    });
    fixtureRoots.push(root);
    const result = runDriftCheck({ repoRoot: root });
    expect(result.kind).not.toBe("ok");
  });
});
