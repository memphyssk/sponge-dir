/**
 * research-input/types.ts — z.infer TypeScript types for the WD-W7-1 contract.
 *
 * All types here are derived from Zod schemas via z.infer — no hand-redeclared
 * frozen shapes (BOARD-V-2 discipline). Pure helper types that have no Zod schema
 * equivalent are also permitted here.
 *
 * Consumers import types from the barrel (index.ts), not from this file directly.
 */

import type { z } from "zod";
import type { ResearchInputBatchSchema, ResearchInputSchema } from "./schema.js";

export type {
  CompanyIdentity,
  FactProvenance,
  IndustrySignals,
  IntegrationSignals,
  PresenterContext,
  ScaleSignals,
  SourceRef,
} from "./schema.js";

/**
 * ResearchInput — the canonical post-public-research prospect shape.
 *
 * Inferred from ResearchInputSchema (z.infer — no hand-redeclare).
 * This is the type that:
 *   - 4.3 icp-classifier accepts as its sole input: `classifyIcp(input: ResearchInput)`
 *   - 4.6 realism-policy uses when threading per-fact provenance into classifyField
 *   - M4-W2 4.2 research-adapter MUST emit as its output (4.2 = conformer)
 *
 * Consumer (4.3): `classifyIcp(input: ResearchInput) => { shape, confidence, rationale }`
 * Consumer (4.6): provenance dimension sourced from `input.sources[].provenance`
 * Consumer (W2 4.2): output type of the research-adapter (conformer directive)
 */
export type ResearchInput = z.infer<typeof ResearchInputSchema>;

/**
 * ResearchInputBatch — versioned wrapper for a collection of ResearchInput objects.
 *
 * Inferred from ResearchInputBatchSchema (z.infer — no hand-redeclare).
 * Consumer (W2 4.2): batch output type when the research-adapter processes multiple prospects.
 * Consumer (B-5 tests): fixture file validation type.
 */
export type ResearchInputBatch = z.infer<typeof ResearchInputBatchSchema>;

// ---------------------------------------------------------------------------
// Pure helper types (no Zod schema; structural only)
// ---------------------------------------------------------------------------

/**
 * ResearchInputFields — the set of top-level field keys on ResearchInput.
 *
 * Utility type for consumers that need to enumerate or constrain to known
 * ResearchInput fields (e.g. realism-policy field-family mapping, 4.5 generator
 * per-field provenance threading).
 *
 * Consumer (4.6): realism-policy may use this to exhaustively enumerate
 *   field families that need sensitivity classification.
 * Consumer (W2 4.5): generator uses this to iterate ResearchInput fields
 *   and look up their provenance tag for classifyField calls.
 */
export type ResearchInputFields = keyof Omit<ResearchInput, "__researchInputVersion">;

/**
 * VerifiedPublicResearchInput — a ResearchInput where ALL sources are verified-public.
 *
 * Structural helper type for cases where the caller guarantees every fact is
 * grounded in real public research. The realism-policy may hold sensitive field
 * families at neutral for this subtype.
 *
 * Consumer (4.6): classifyField descriptor — when the input conforms to this
 *   subtype, verified-public provenance can be asserted without per-source lookup.
 * Consumer (W2 4.5): generator may use this for fully-researched prospects where
 *   no synthetic facts were introduced.
 */
export type VerifiedPublicResearchInput = ResearchInput & {
  sources: Array<ResearchInput["sources"][number] & { provenance: "verified-public" }>;
};
