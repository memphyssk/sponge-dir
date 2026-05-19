/**
 * research-input — sole public barrel (WD-W7-1 versioned contract).
 *
 * SD-1 BOARD-V-2-grade: the canonical post-public-research prospect contract
 * consumed by:
 *   - 4.3 icp-classifier (`classifyIcp(input: ResearchInput)`)
 *   - 4.6 realism-policy (per-fact provenance dimension for `classifyField`)
 *   - M4-W2 4.2 research-adapter (OUTPUT MUST CONFORM — 4.2 = conformer, not definer)
 *
 * Vendoring discipline (mirrors data-schema/index.ts + scene-catalog/index.ts):
 *   - RESEARCH_INPUT_VERSION is the drift-check token: any vendored copy that
 *     asserts `__researchInputVersion: z.literal(RESEARCH_INPUT_VERSION)` will get
 *     a TypeScript / Zod parse error if the contract drifts out of sync.
 *   - This barrel is the ONLY import surface for consumers — do NOT import from
 *     schema.ts or types.ts directly.
 *   - NO cross-module barrel re-exports (modules.md:52 — this barrel exports ONLY
 *     this module's own public surface).
 *
 * WD-W7-3: pure Zod contract; zero network / LLM / provider / SDK.
 * M4-W3 task 4.9: the live drift-check CI job (not built at W1 — scene-catalog parity).
 */

// Version constant — the single drift-check token (mirrors DATA_SCHEMA_VERSION
// at data-schema/index.ts:15 and CATALOG_VERSION at scene-catalog/schema.ts:25)
// Zod schemas — the full public contract surface
export {
  CompanyIdentitySchema,
  FactProvenanceSchema,
  IndustrySignalsSchema,
  IntegrationSignalsSchema,
  PresenterContextSchema,
  RESEARCH_INPUT_VERSION,
  ResearchInputBatchSchema,
  ResearchInputSchema,
  ScaleSignalsSchema,
  SourceRefSchema,
} from "./schema.js";

// Inferred TypeScript types (z.infer — no hand-redeclare)
export type {
  CompanyIdentity,
  FactProvenance,
  IndustrySignals,
  IntegrationSignals,
  PresenterContext,
  ResearchInput,
  ResearchInputBatch,
  ResearchInputFields,
  ScaleSignals,
  SourceRef,
  VerifiedPublicResearchInput,
} from "./types.js";
