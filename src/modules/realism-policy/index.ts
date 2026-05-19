/**
 * realism-policy — sole public barrel (WD-W7 versioned contract).
 *
 * Mixed-realism field classifier for the Sponge customer-config skill.
 * Classifies a field descriptor as "neutral" (real names permissible) or
 * "sensitive" (plausible-fictional REQUIRED) using a DATA-DRIVEN rule config
 * (not a switch/if-chain — modules.md:40).
 *
 * PROVENANCE-DIMENSION (binding, load-bearing — P-4 Gemini triage):
 *   `classifyField` accepts a `FieldDescriptor` that carries BOTH:
 *     - `fieldFamily` — the semantic field family from the data-schema v2 taxonomy.
 *     - `provenance?` — the epistemic status of the content (`FactProvenance`
 *       imported from research-input; NOT hand-redeclared). Absent = fail-safe
 *       conservative ("generated-scenario").
 *   Family-only classification is INSUFFICIENT. The provenance dimension enables
 *   mixed-realism: a verified-public company name MAY survive a sensitive family;
 *   a generated-scenario value in the same family MUST be fabricated.
 *
 * UNKNOWN-FAMILY FAIL-SAFE:
 *   Any `fieldFamily` not present in the rule config → "sensitive". Fabricate
 *   rather than risk leaking a real sensitive value from an unmapped field.
 *
 * ABSENT-PROVENANCE FAIL-SAFE:
 *   `descriptor.provenance` absent or undefined → treated as "generated-scenario".
 *   If provenance is unknown, conservatively fabricate.
 *
 * CANONICAL FOOTGUN (modules.md:58):
 *   `exhaust-attribution` and `decision-thread-body` are INVARIANT "sensitive"
 *   regardless of provenance — no verifiedPublicOverride in config. A real exec
 *   name attached to a FABRICATED quote is the trust boundary violation the
 *   policy MUST prevent.
 *
 * ADDING A NEW SENSITIVE CATEGORY (data-driven, zero TS change):
 *   1. Add the new family name to `FieldFamilySchema` in policy-config.ts.
 *   2. Add the corresponding rule to `REALISM_POLICY_CONFIG.rules`.
 *   3. Bump `REALISM_POLICY_VERSION`.
 *   classifyField + this barrel need zero edits.
 *
 * Single own-surface barrel discipline (modules.md:52):
 *   This barrel exports ONLY this module's public API — no cross-module
 *   re-exports. Consumers import research-input types from research-input/index.ts.
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 * M4-W2 4.5: the generator threads per-fact provenance from the 4.2 adapter
 *   output into classifyField — W1 ships the provenance-capable contract only.
 */

export type { FieldDescriptor } from "./classify-field.js";
// ---------------------------------------------------------------------------
// Classifier function + its descriptor type
// ---------------------------------------------------------------------------
export { classifyField } from "./classify-field.js";

// ---------------------------------------------------------------------------
// Inferred TypeScript types (z.infer — no hand-redeclare)
// ---------------------------------------------------------------------------
export type {
  FieldClassification,
  FieldFamily,
  FieldFamilyRule,
  RealismPolicyConfig,
} from "./policy-config.js";
// ---------------------------------------------------------------------------
// Version constant — the drift-check token
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Zod schemas — the full public contract surface
// ---------------------------------------------------------------------------
export {
  FieldClassificationSchema,
  FieldFamilyRuleSchema,
  FieldFamilySchema,
  REALISM_POLICY_CONFIG,
  REALISM_POLICY_VERSION,
  RealismPolicyConfigSchema,
} from "./policy-config.js";
