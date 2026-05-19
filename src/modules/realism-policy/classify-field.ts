/**
 * realism-policy/classify-field.ts — the data-driven field classifier.
 *
 * Implements `classifyField(descriptor) => "neutral" | "sensitive"` by
 * consulting REALISM_POLICY_CONFIG — a DATA OBJECT, not a switch/if-chain.
 * modules.md:40: new sensitive categories are added by editing the config
 * with ZERO TypeScript changes here.
 *
 * PROVENANCE-DIMENSION (WD-W7 P-4 Gemini triage, binding, load-bearing):
 *   The descriptor MUST admit a provenance/context dimension alongside
 *   field-family. `provenance` is the research-input `FactProvenance` type
 *   (imported from `../research-input/index.js` — NOT hand-redeclared).
 *
 *   Rule (applied in classifyField):
 *     1. Look up the field family in the rule config.
 *     2. If the family is unknown/unmapped → return "sensitive" (fail-safe).
 *     3. If provenance is "verified-public" AND the rule has a
 *        verifiedPublicOverride → return verifiedPublicOverride.
 *     4. Otherwise (provenance absent, "generated-scenario", or no override)
 *        → return defaultClassification.
 *
 *   Absent/undefined provenance is treated as "generated-scenario" (the
 *   fail-safe conservative assumption per research-input/schema.ts §3.4).
 *
 * W1 NOTE: W1 ships the provenance-CAPABLE contract and config. W1 does NOT
 * apply provenance at runtime (no provenance source exists at W1 — that is
 * M4-W2 task 4.5, which threads per-fact provenance from the 4.2 adapter
 * output into classifyField). W1 guarantees the descriptor contract is not
 * family-only so W2 4.5 can honour it without an API break.
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 */

import type { FactProvenance } from "../research-input/index.js";
import {
  type FieldClassification,
  type FieldFamily,
  REALISM_POLICY_CONFIG,
  type RealismPolicyConfig,
} from "./policy-config.js";

// ---------------------------------------------------------------------------
// FieldDescriptor — the input to classifyField
// ---------------------------------------------------------------------------

/**
 * FieldDescriptor — the full descriptor passed to classifyField.
 *
 * `fieldFamily` — one of the recognised field-family labels from the
 *   data-schema v2 taxonomy. Unknown families fall back to "sensitive".
 *
 * `provenance` — the epistemic status of the CONTENT being classified,
 *   typed as `FactProvenance` from research-input (NOT hand-redeclared).
 *   Values: `"verified-public"` | `"generated-scenario"`.
 *
 *   ABSENT / UNDEFINED SEMANTICS (fail-safe conservative):
 *     Treat as `"generated-scenario"`. If provenance is unknown, fabricate
 *     rather than risk leaking a real sensitive value. This mirrors the
 *     research-input/schema.ts §3.4 default-provenance rule.
 *
 *   PROVENANCE-DIMENSION RULE:
 *     A "sensitive"-family field with `provenance: "verified-public"` MAY
 *     classify as "neutral" when the rule config carries a
 *     `verifiedPublicOverride: "neutral"` for that family.
 *     A "sensitive"-family field with `provenance: "synthetic-grounded"` MAY
 *     classify as "neutral" when the rule config carries a
 *     `syntheticGroundedOverride: "neutral"` for that family. Examples:
 *       identity-company-name + verified-public    → "neutral" (verifiedPublicOverride)
 *       identity-company-name + generated-scenario → "sensitive"
 *       entity-name           + synthetic-grounded → "neutral" (syntheticGroundedOverride)
 *       exhaust-attribution   + synthetic-grounded → "sensitive" (no override — invariant)
 *       decision-thread-body  + synthetic-grounded → "sensitive" (no override — invariant)
 *
 * W1 CONSTRAINT: W1 does not obtain or apply provenance at runtime. The
 * descriptor shape is forward-compatible so M4-W2 task 4.5 can pass
 * per-fact provenance without an API break.
 */
export type FieldDescriptor = {
  /**
   * The semantic family of the field being classified, drawn from the
   * data-schema v2 taxonomy. Unknown families are not in the config rule
   * table and will default to "sensitive" (fail-safe).
   *
   * Examples: "entity-name", "exhaust-attribution", "identity-company-name"
   */
  fieldFamily: FieldFamily | (string & Record<never, never>);

  /**
   * Epistemic status of the field's CONTENT — sourced from research-input
   * FactProvenance (imported type, NOT hand-redeclared per spec directive).
   *
   * "verified-public"    — content was sourced from real, publicly available
   *   research. A sensitive-family field with this provenance MAY be held
   *   at "neutral" if the rule config carries a verifiedPublicOverride.
   *
   * "generated-scenario" — content was fabricated / generated. Sensitive
   *   families MUST produce "sensitive" regardless of overrides.
   *
   * "synthetic-grounded" — content was synthesised by a host-side LLM and
   *   grounded in real public research. Non-invariant families MAY be held
   *   at "neutral" if the rule config carries a syntheticGroundedOverride.
   *   AC-21.1-3 invariant families (exhaust-attribution, decision-thread-body)
   *   have no syntheticGroundedOverride and remain "sensitive" regardless.
   *
   * absent / undefined — treated as "generated-scenario" (fail-safe).
   *   M4-W2 4.5 will populate this; W1 callers may omit it.
   */
  provenance?: FactProvenance;
};

// ---------------------------------------------------------------------------
// classifyField — the data-driven classifier
// ---------------------------------------------------------------------------

/**
 * classifyField — classify a field descriptor as "neutral" or "sensitive".
 *
 * Consults REALISM_POLICY_CONFIG (a DATA OBJECT — not a switch/if-chain).
 * New sensitive categories are addable by editing the config with ZERO TS
 * changes to this function. modules.md:40.
 *
 * Classification rules (applied in order):
 *
 *   1. UNKNOWN FAMILY FAIL-SAFE: if `descriptor.fieldFamily` is not a key in
 *      the rule config → return "sensitive". Fabricate rather than risk
 *      leaking a real value from an unmapped field.
 *
 *   2. VERIFIED-PUBLIC OVERRIDE: if `descriptor.provenance === "verified-public"`
 *      AND the rule carries a `verifiedPublicOverride` → return
 *      `verifiedPublicOverride`. A sensitive family MAY survive as "neutral"
 *      when the content is genuinely verified-public (e.g. a company name
 *      from their own public homepage). Only families that explicitly opt in
 *      via `verifiedPublicOverride` can be relaxed.
 *
 *   2b. SYNTHETIC-GROUNDED OVERRIDE: if `descriptor.provenance === "synthetic-grounded"`
 *      AND the rule carries a `syntheticGroundedOverride` → return
 *      `syntheticGroundedOverride`. Wave-12 AC-21.1-2: a Gemini-synthesised
 *      prospect-grounded value is credible and survives for non-invariant
 *      families that explicitly opt in via `syntheticGroundedOverride`.
 *      AC-21.1-3 invariant families (exhaust-attribution, decision-thread-body)
 *      carry no syntheticGroundedOverride → fall through to defaultClassification.
 *
 *   3. DEFAULT: return `rule.defaultClassification`. This is the result for
 *      all absent/undefined provenance (treated as "generated-scenario"),
 *      for "generated-scenario" provenance, and for any provenance tier
 *      where no matching override is present.
 *
 * FAIL-SAFE INVARIANTS (modules.md:58 canonical footgun):
 *   - exhaust-attribution: always "sensitive" (no verifiedPublicOverride,
 *     no syntheticGroundedOverride in config — invariant regardless of tier).
 *     A real exec name + fabricated quote is the trust boundary violation.
 *   - decision-thread-body: same invariant — attributed discussion body.
 *   - Unknown/unmapped family: always "sensitive" (rule 1 above).
 *
 * @param descriptor — the field being classified (fieldFamily + optional provenance).
 * @param config     — the rule config to consult (defaults to REALISM_POLICY_CONFIG;
 *                     injectable for testing: pass a custom config to verify that
 *                     new categories are honoured with zero TS change).
 * @returns "neutral" | "sensitive"
 *
 * @example
 *   // Company name from the prospect's homepage (verified-public)
 *   classifyField({ fieldFamily: "identity-company-name", provenance: "verified-public" })
 *   // → "neutral"
 *
 *   // Entity name synthesised by Gemini, grounded in public research
 *   classifyField({ fieldFamily: "entity-name", provenance: "synthetic-grounded" })
 *   // → "neutral"  (syntheticGroundedOverride opt-in)
 *
 *   // Company name generated/fabricated (no provenance = fail-safe)
 *   classifyField({ fieldFamily: "identity-company-name" })
 *   // → "sensitive"
 *
 *   // Participant list — invariant footgun (AC-21.1-3)
 *   classifyField({ fieldFamily: "exhaust-attribution", provenance: "synthetic-grounded" })
 *   // → "sensitive"  (no override — invariant sensitive regardless of tier)
 *
 *   // Thread body — invariant footgun (AC-21.1-3)
 *   classifyField({ fieldFamily: "decision-thread-body", provenance: "synthetic-grounded" })
 *   // → "sensitive"  (no override — invariant sensitive regardless of tier)
 *
 *   // Unknown field family (fail-safe)
 *   classifyField({ fieldFamily: "some-future-unknown-family" })
 *   // → "sensitive"
 */
export function classifyField(
  descriptor: FieldDescriptor,
  config: RealismPolicyConfig = REALISM_POLICY_CONFIG,
): FieldClassification {
  const { fieldFamily, provenance } = descriptor;

  // Rule 1: Unknown / unmapped field family → fail-safe "sensitive".
  // SECURITY: use own-property check BEFORE bracket access to prevent prototype-
  // chain traversal. If fieldFamily is a JS prototype property name (e.g. "toString",
  // "constructor", "__proto__", "valueOf", "hasOwnProperty") the bracket lookup on a
  // plain-object record would resolve to a truthy Function.prototype / Object.prototype
  // member and bypass this fail-safe. The own-property guard closes that bypass.
  if (!Object.hasOwn(config.rules, fieldFamily)) {
    return "sensitive";
  }
  const rule = (config.rules as Record<string, (typeof config.rules)[FieldFamily]>)[fieldFamily];
  // Defense-in-depth: if rule is somehow not a valid object (e.g. a non-rule value
  // slipped through), return "sensitive" rather than producing undefined.
  if (rule === undefined || rule === null || typeof rule !== "object") {
    return "sensitive";
  }

  // Rule 2: verified-public override — only when the rule explicitly opts in.
  const override = (rule as { verifiedPublicOverride?: unknown }).verifiedPublicOverride;
  if (
    provenance === "verified-public" &&
    override !== undefined &&
    (override === "neutral" || override === "sensitive")
  ) {
    return override;
  }

  // Rule 2b: synthetic-grounded override — only when the rule explicitly opts in.
  // AC-21.1-3: exhaust-attribution and decision-thread-body carry no
  // syntheticGroundedOverride so they fall through to defaultClassification ("sensitive").
  const sgOverride = (rule as { syntheticGroundedOverride?: unknown }).syntheticGroundedOverride;
  if (
    provenance === "synthetic-grounded" &&
    sgOverride !== undefined &&
    (sgOverride === "neutral" || sgOverride === "sensitive")
  ) {
    return sgOverride;
  }

  // Rule 3: default (covers absent/undefined provenance and "generated-scenario",
  // as well as any provenance tier with no matching override).
  // Absent provenance = treat as "generated-scenario" (fail-safe conservative).
  // Defense-in-depth: ensure defaultClassification is a valid FieldClassification.
  const defaultClass = (rule as { defaultClassification?: unknown }).defaultClassification;
  if (defaultClass === "neutral" || defaultClass === "sensitive") {
    return defaultClass;
  }
  // Malformed rule object — fail safe.
  return "sensitive";
}
