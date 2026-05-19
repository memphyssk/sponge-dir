/**
 * data-schema-vendor — vendored TypeScript type surface + drift detection.
 *
 * This module serves two purposes:
 *
 *   1. VENDORED SNAPSHOT (vendored/types.ts)
 *      A deliberate, frozen snapshot of the data-schema TypeScript type surface
 *      (z.infer types + DATA_SCHEMA_VERSION literal). The customer-config skill
 *      copies this snapshot at install time so it can consume data-schema types
 *      without importing from the demo repo directly.
 *
 *      This snapshot is NOT the source of truth. The source is
 *      src/modules/data-schema. Re-vendor after any schema change by updating
 *      vendored/types.ts to match and committing both together.
 *
 *   2. DRIFT DETECTION (compare.ts)
 *      compare.ts compares the vendored snapshot against the live
 *      src/modules/data-schema source using raw /usr/bin/grep + /usr/bin/diff
 *      (BUILD-PRINCIPLES r1 — no wrapped tooling that could false-clean).
 *      Drift → non-zero exit + clear message naming the drifted field/version.
 *      Wired into CI via the `check-vendored-schema-drift` job in
 *      .github/workflows/ci.yml.
 *
 * Single-own-surface barrel: this module exports only its own API.
 * Consumers of data-schema types import from @/modules/data-schema directly;
 * the vendored copy is for the host-side customer-config skill only.
 */

// Drift-detection API — node-only (uses node:child_process + node:fs).
// Do NOT bundle into browser builds. Import compare.ts directly in CI/node contexts.
export type { DriftCheckOpts, DriftFail, DriftOk, DriftResult } from "./compare.js";
export { runDriftCheck } from "./compare.js";
// Vendored type snapshot — host-side skill consumption + unit tests.
export type {
  Agents,
  Decisions,
  DeriveRiskStateOpts,
  Entities,
  Exhaust,
  Lineage,
  Playbooks,
  Risks,
  Tasks,
} from "./vendored/types.js";
export { DATA_SCHEMA_VERSION } from "./vendored/types.js";
