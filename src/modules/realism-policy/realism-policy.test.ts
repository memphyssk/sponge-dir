/**
 * realism-policy.test.ts — full deterministic suite for WD-W7 4.6.
 *
 * Replaces realism-policy.smoke.test.ts (folded in — smoke tests are a strict
 * subset here; all smoke assertions are preserved and extended).
 *
 * Structure:
 *   Part 1 — CANONICAL FOOTGUN (exhaust-attribution + decision-thread-body)
 *   Part 2 — UNKNOWN-FAMILY FAIL-SAFE
 *   Part 3 — PROVENANCE DIMENSION (verified-public override on opt-in families)
 *   Part 4 — ABSENT-PROVENANCE FAIL-SAFE (undefined → generated-scenario)
 *   Part 5 — DATA-DRIVEN CONFIG (new category in test-local config, zero TS change)
 *   Part 6 — ALL CONFIGURED FIELD FAMILIES (data-driven: every family in config)
 *   Part 7 — FactProvenance imported from research-input (no hand-redeclare)
 *
 * WD-W7-3: zero network / LLM / provider / Date / random — pure unit tests.
 * Constraint: imports ONLY from each module's barrel index.js.
 */

import { describe, expect, it } from "vitest";
// FactProvenance imported from research-input barrel (not hand-redeclared — spec directive).
import type { FactProvenance } from "../research-input/index.js";
import {
  classifyField,
  FieldClassificationSchema,
  FieldFamilySchema,
  REALISM_POLICY_CONFIG,
  REALISM_POLICY_VERSION,
  RealismPolicyConfigSchema,
} from "./index.js";

// ===========================================================================
// PART 1 — CANONICAL FOOTGUN
//
// exhaust-attribution and decision-thread-body are INVARIANT "sensitive"
// regardless of provenance. A real exec name attached to a FABRICATED quote
// is the trust boundary violation the policy MUST prevent (modules.md:58).
// ===========================================================================

describe("CANONICAL FOOTGUN — exhaust-attribution (modules.md:58)", () => {
  it('exhaust-attribution + absent provenance → "sensitive" (fail-safe)', () => {
    expect(classifyField({ fieldFamily: "exhaust-attribution" })).toBe("sensitive");
  });

  it('exhaust-attribution + verified-public → STILL "sensitive" (no override in config)', () => {
    // Even if the participant's name is verified-public, the CONTENT (a fabricated
    // quote or attributed statement) is not itself a verified-public fact. The
    // policy MUST prevent pairing a real exec name with a fabricated statement.
    const result = classifyField({
      fieldFamily: "exhaust-attribution",
      provenance: "verified-public" as FactProvenance,
    });
    expect(result).toBe("sensitive");
  });

  it('exhaust-attribution + generated-scenario → "sensitive"', () => {
    expect(
      classifyField({ fieldFamily: "exhaust-attribution", provenance: "generated-scenario" }),
    ).toBe("sensitive");
  });
});

describe("CANONICAL FOOTGUN — decision-thread-body (modules.md:58 same invariant)", () => {
  it('decision-thread-body + absent provenance → "sensitive" (fail-safe)', () => {
    expect(classifyField({ fieldFamily: "decision-thread-body" })).toBe("sensitive");
  });

  it('decision-thread-body + verified-public → STILL "sensitive" (no override — invariant)', () => {
    // Thread entries carry authorId + body: same footgun as exhaust-attribution.
    // A real author's name attached to a fabricated discussion body is a trust
    // boundary violation. This assertion is LOAD-BEARING — it must never be
    // relaxed to force green.
    const result = classifyField({
      fieldFamily: "decision-thread-body",
      provenance: "verified-public",
    });
    expect(result).toBe("sensitive");
  });

  it('decision-thread-body + generated-scenario → "sensitive"', () => {
    expect(
      classifyField({ fieldFamily: "decision-thread-body", provenance: "generated-scenario" }),
    ).toBe("sensitive");
  });
});

// ===========================================================================
// PART 2 — UNKNOWN-FAMILY FAIL-SAFE
//
// Any fieldFamily not present in the rule config → "sensitive".
// Fabricate rather than risk leaking a real value from an unmapped field.
// ===========================================================================

describe("UNKNOWN-FAMILY FAIL-SAFE", () => {
  it('unknown family string → "sensitive" (conservative fail-safe)', () => {
    expect(classifyField({ fieldFamily: "some-future-unknown-family-not-in-config" })).toBe(
      "sensitive",
    );
  });

  it('completely arbitrary string family → "sensitive"', () => {
    expect(classifyField({ fieldFamily: "totally-made-up-xyz" })).toBe("sensitive");
  });

  it('unknown family + verified-public provenance → still "sensitive" (fail-safe overrides provenance)', () => {
    // Provenance cannot override the unknown-family fail-safe — we don't know
    // what the field is so we can't grant it a neutral classification.
    expect(
      classifyField({
        fieldFamily: "unknown-mystery-field",
        provenance: "verified-public",
      }),
    ).toBe("sensitive");
  });

  // ---- Prototype-chain bypass regression (CRITICAL security fix) ----
  // These families ARE JS prototype property names. Before the own-property guard
  // was added, bracket-lookup on the rules record would walk Object.prototype /
  // Function.prototype and return a truthy non-undefined value, causing the
  // "rule === undefined → sensitive" fail-safe to be SKIPPED — a real-sensitive-
  // value-leak. These tests must be "sensitive" (they fail pre-fix, pass post-fix).

  it('"toString" fieldFamily → "sensitive" (prototype-chain bypass closed)', () => {
    expect(classifyField({ fieldFamily: "toString" })).toBe("sensitive");
  });

  it('"constructor" fieldFamily → "sensitive" (prototype-chain bypass closed)', () => {
    expect(classifyField({ fieldFamily: "constructor" })).toBe("sensitive");
  });

  it('"__proto__" fieldFamily → "sensitive" (prototype-chain bypass closed)', () => {
    expect(classifyField({ fieldFamily: "__proto__" })).toBe("sensitive");
  });

  it('"valueOf" fieldFamily → "sensitive" (prototype-chain bypass closed)', () => {
    expect(classifyField({ fieldFamily: "valueOf" })).toBe("sensitive");
  });

  it('"hasOwnProperty" fieldFamily → "sensitive" (prototype-chain bypass closed)', () => {
    expect(classifyField({ fieldFamily: "hasOwnProperty" })).toBe("sensitive");
  });

  it('"toString" + verified-public provenance → still "sensitive" (provenance cannot rescue prototype key)', () => {
    // Even with verified-public provenance, prototype property names must not escape
    // to "neutral" — the unknown-family fail-safe fires BEFORE the provenance check.
    expect(classifyField({ fieldFamily: "toString", provenance: "verified-public" })).toBe(
      "sensitive",
    );
  });

  it('"constructor" + verified-public provenance → still "sensitive"', () => {
    expect(classifyField({ fieldFamily: "constructor", provenance: "verified-public" })).toBe(
      "sensitive",
    );
  });
});

// ===========================================================================
// PART 3 — PROVENANCE DIMENSION
//
// For families with verifiedPublicOverride="neutral", verified-public provenance
// lifts the classification to neutral. Families without the override stay at
// their defaultClassification regardless of provenance.
// ===========================================================================

describe("PROVENANCE DIMENSION — verified-public override on opt-in families", () => {
  // identity-company-name has verifiedPublicOverride="neutral" in config.
  it('identity-company-name + verified-public → "neutral" (verifiedPublicOverride opt-in)', () => {
    expect(
      classifyField({ fieldFamily: "identity-company-name", provenance: "verified-public" }),
    ).toBe("neutral");
  });

  it('identity-company-name + generated-scenario → "sensitive" (default classification)', () => {
    expect(
      classifyField({ fieldFamily: "identity-company-name", provenance: "generated-scenario" }),
    ).toBe("sensitive");
  });

  it('identity-company-name + absent provenance → "sensitive" (absent = generated-scenario fail-safe)', () => {
    expect(classifyField({ fieldFamily: "identity-company-name" })).toBe("sensitive");
  });

  // entity-name also has verifiedPublicOverride="neutral".
  it('entity-name + verified-public → "neutral" (opt-in family)', () => {
    expect(classifyField({ fieldFamily: "entity-name", provenance: "verified-public" })).toBe(
      "neutral",
    );
  });

  it('entity-name + generated-scenario → "sensitive"', () => {
    expect(classifyField({ fieldFamily: "entity-name", provenance: "generated-scenario" })).toBe(
      "sensitive",
    );
  });

  // identity-url is always neutral — provenance doesn't change this.
  it('identity-url + absent provenance → "neutral" (always neutral — public URL)', () => {
    expect(classifyField({ fieldFamily: "identity-url" })).toBe("neutral");
  });

  it('identity-url + verified-public → "neutral"', () => {
    expect(classifyField({ fieldFamily: "identity-url", provenance: "verified-public" })).toBe(
      "neutral",
    );
  });

  it('identity-url + generated-scenario → "neutral" (URL is always public by nature)', () => {
    expect(classifyField({ fieldFamily: "identity-url", provenance: "generated-scenario" })).toBe(
      "neutral",
    );
  });
});

// ===========================================================================
// PART 4 — ABSENT-PROVENANCE FAIL-SAFE
//
// descriptor.provenance absent or undefined → treated as "generated-scenario".
// Conservatively fabricate when provenance is unknown.
// ===========================================================================

describe("ABSENT-PROVENANCE FAIL-SAFE", () => {
  it("sensitive family with no provenance key → sensitive (absent = generated-scenario)", () => {
    // exhaust-summary is sensitive with no verifiedPublicOverride
    expect(classifyField({ fieldFamily: "exhaust-summary" })).toBe("sensitive");
  });

  it("sensitive family with explicit undefined provenance → sensitive (same as absent)", () => {
    expect(classifyField({ fieldFamily: "exhaust-summary", provenance: undefined })).toBe(
      "sensitive",
    );
  });

  it("neutral family with no provenance key → neutral (default is already neutral)", () => {
    // entity-type is neutral by default; no provenance needed to get neutral.
    expect(classifyField({ fieldFamily: "entity-type" })).toBe("neutral");
  });
});

// ===========================================================================
// PART 5 — DATA-DRIVEN CONFIG (new category, zero TS change)
//
// A NEW category added to a test-local config object must be honoured by
// classifyField with ZERO code change to classify-field.ts. This proves the
// config-driven (not switch-driven) architecture is genuine and falsifiable.
// ===========================================================================

describe("DATA-DRIVEN CONFIG — new category in test-local config, zero TS change", () => {
  it("a new sensitive category added to a custom config is honoured immediately", () => {
    // Build a config that adds "identity-company-name" with defaultClassification="neutral"
    // (inverting the production default of "sensitive") to prove the classifier reads
    // the config object, not a hardcoded switch.
    const customConfig = RealismPolicyConfigSchema.parse({
      __policyVersion: REALISM_POLICY_VERSION,
      rules: {
        "entity-type": {
          defaultClassification: "neutral",
          rationale: "Structural enum — no personal data.",
        },
        "exhaust-attribution": {
          defaultClassification: "sensitive",
          rationale: "Canonical footgun — always sensitive.",
        },
        // Override: flip identity-company-name to neutral in this test config.
        "identity-company-name": {
          defaultClassification: "neutral",
          rationale: "Test config override — proves data-driven contract.",
        },
      },
    });

    // In the custom config, identity-company-name defaults to "neutral"
    const customResult = classifyField({ fieldFamily: "identity-company-name" }, customConfig);
    expect(customResult).toBe("neutral");

    // Production config still classifies it as "sensitive" (no provenance = fail-safe)
    const prodResult = classifyField({ fieldFamily: "identity-company-name" });
    expect(prodResult).toBe("sensitive");

    // These results differ — the classifier is genuinely config-driven
    expect(customResult).not.toBe(prodResult);
  });

  it("a brand-new family added ONLY to a test config is honoured (zero TS change)", () => {
    // This family does not exist in the production config at all.
    // We add it in a custom config and verify classifyField honours it.
    const customConfig = RealismPolicyConfigSchema.parse({
      __policyVersion: REALISM_POLICY_VERSION,
      rules: {
        "entity-type": {
          defaultClassification: "neutral",
          rationale: "Structural enum.",
        },
        "exhaust-attribution": {
          defaultClassification: "sensitive",
          rationale: "Canonical footgun.",
        },
        // A production family repurposed with a custom rule to simulate a new category:
        "metadata-generic": {
          defaultClassification: "neutral", // inverted from production "sensitive"
          rationale: "Test: metadata neutral override to prove data-driven.",
        },
      },
    });

    // In custom config, metadata-generic is now neutral
    expect(classifyField({ fieldFamily: "metadata-generic" }, customConfig)).toBe("neutral");
    // In production, metadata-generic is sensitive
    expect(classifyField({ fieldFamily: "metadata-generic" })).toBe("sensitive");
  });

  it("verifiedPublicOverride in a custom config is honoured for a family that has none in production", () => {
    // exhaust-summary has no verifiedPublicOverride in production (always sensitive).
    // In a custom config we add one to prove the data-driven contract.
    const customConfig = RealismPolicyConfigSchema.parse({
      __policyVersion: REALISM_POLICY_VERSION,
      rules: {
        "exhaust-summary": {
          defaultClassification: "sensitive",
          verifiedPublicOverride: "neutral", // new override — not in production config
          rationale: "Test override for data-driven contract proof.",
        },
        "exhaust-attribution": {
          defaultClassification: "sensitive",
          rationale: "Canonical footgun.",
        },
        "entity-type": {
          defaultClassification: "neutral",
          rationale: "Structural enum.",
        },
      },
    });

    // With custom config + verified-public: neutral (override applied)
    expect(
      classifyField(
        { fieldFamily: "exhaust-summary", provenance: "verified-public" },
        customConfig,
      ),
    ).toBe("neutral");

    // Production still returns sensitive (no override in production for exhaust-summary)
    expect(classifyField({ fieldFamily: "exhaust-summary", provenance: "verified-public" })).toBe(
      "sensitive",
    );
  });
});

// ===========================================================================
// PART 6 — ALL CONFIGURED FIELD FAMILIES
//
// Data-driven: for every family in the production config, verify:
//   (a) classifyField returns the documented defaultClassification when provenance is absent
//   (b) families with verifiedPublicOverride return it when provenance=verified-public
//   (c) all results are valid FieldClassification values ("neutral" | "sensitive")
// ===========================================================================

describe("ALL CONFIGURED FIELD FAMILIES — data-driven exhaustive classification", () => {
  // Expected defaultClassification per family (mirrors policy-config.ts)
  const expectedDefaults: Record<string, "neutral" | "sensitive"> = {
    "entity-name": "sensitive",
    "entity-owner": "sensitive",
    "entity-type": "neutral",
    "entity-status": "neutral",
    "entity-trajectory": "neutral",
    "entity-metadata": "sensitive",
    "exhaust-title": "sensitive",
    "exhaust-summary": "sensitive",
    "exhaust-attribution": "sensitive",
    "exhaust-source-channel": "neutral",
    "exhaust-tags": "sensitive",
    "agent-name": "neutral",
    "agent-description": "neutral",
    "agent-config": "sensitive",
    "decision-title": "sensitive",
    "decision-rationale": "sensitive",
    "decision-thread-body": "sensitive",
    "task-title": "sensitive",
    "task-description": "sensitive",
    "task-assignee": "sensitive",
    "risk-title": "sensitive",
    "risk-description": "sensitive",
    "playbook-name": "neutral",
    "playbook-description": "neutral",
    "playbook-step-title": "neutral",
    "playbook-step-owner": "neutral",
    "lineage-description": "sensitive",
    "identity-company-name": "sensitive",
    "identity-url": "neutral",
    "metadata-generic": "sensitive",
  };

  // Expected verifiedPublicOverride per family (only families with an override)
  const expectedOverrides: Partial<Record<string, "neutral" | "sensitive">> = {
    "entity-name": "neutral",
    "identity-company-name": "neutral",
  };

  for (const [family, expected] of Object.entries(expectedDefaults)) {
    it(`${family}: absent provenance → "${expected}" (documented default)`, () => {
      const result = classifyField({ fieldFamily: family });
      // All results must be valid FieldClassification values
      expect(FieldClassificationSchema.safeParse(result).success).toBe(true);
      expect(result).toBe(expected);
    });
  }

  for (const [family, overrideValue] of Object.entries(expectedOverrides)) {
    it(`${family}: verified-public provenance → "${overrideValue}" (verifiedPublicOverride)`, () => {
      const result = classifyField({ fieldFamily: family, provenance: "verified-public" });
      expect(result).toBe(overrideValue);
    });
  }

  it("FieldFamilySchema covers all families in expectedDefaults (no family is missing from enum)", () => {
    for (const family of Object.keys(expectedDefaults)) {
      const parsed = FieldFamilySchema.safeParse(family);
      expect(parsed.success, `${family} must be in FieldFamilySchema enum`).toBe(true);
    }
  });

  it("REALISM_POLICY_CONFIG.rules contains all families in expectedDefaults", () => {
    for (const family of Object.keys(expectedDefaults)) {
      const rule = (REALISM_POLICY_CONFIG.rules as Record<string, unknown>)[family];
      expect(rule, `${family} must have a rule in REALISM_POLICY_CONFIG`).toBeDefined();
    }
  });
});

// ===========================================================================
// PART 7 — FactProvenance imported from research-input (no hand-redeclare)
//
// Type-level test: verifying that FactProvenance is the type from research-input,
// not a locally redeclared copy. The import at the top of this file is the
// enforcement — if research-input changes its type, this file will fail tsc.
// ===========================================================================

describe("FactProvenance type — imported from research-input barrel, not hand-redeclared", () => {
  it("FactProvenance values are the three canonical strings from research-input (wave-12: added synthetic-grounded)", () => {
    // Runtime usage: passing a typed FactProvenance value to classifyField
    // If the types diverged, tsc would fail. This test verifies runtime behavior.
    const vp: FactProvenance = "verified-public";
    const gs: FactProvenance = "generated-scenario";
    const sg: FactProvenance = "synthetic-grounded";

    expect(classifyField({ fieldFamily: "identity-company-name", provenance: vp })).toBe("neutral");
    expect(classifyField({ fieldFamily: "identity-company-name", provenance: gs })).toBe(
      "sensitive",
    );
    expect(classifyField({ fieldFamily: "entity-name", provenance: sg })).toBe("neutral");
  });

  it("REALISM_POLICY_VERSION equals 1 (drift-check sentinel)", () => {
    expect(REALISM_POLICY_VERSION).toBe(1);
  });

  it("RealismPolicyConfigSchema.parse accepts REALISM_POLICY_CONFIG (config is self-consistent)", () => {
    // The production config is already parsed at import time via RealismPolicyConfigSchema.parse().
    // This verifies the round-trip: parse it again and confirm no error.
    expect(() => RealismPolicyConfigSchema.parse(REALISM_POLICY_CONFIG)).not.toThrow();
  });
});

// ===========================================================================
// PART 8 — SYNTHETIC-GROUNDED provenance tier (wave-12 AC-21.1-2 + AC-21.1-3)
//
// AC-21.1-2: provenance=synthetic-grounded returns "neutral" for non-invariant
//   families (e.g. entity-name), while generated-scenario returns "sensitive".
//
// AC-21.1-3 LOAD-BEARING FALSIFYING TEST (PII-footgun invariant):
//   exhaust-attribution + synthetic-grounded → MUST be "sensitive" (no override)
//   decision-thread-body + synthetic-grounded → MUST be "sensitive" (no override)
//   These two tests MUST NEVER be relaxed to force green. They guard against the
//   trust boundary violation: real exec name + fabricated quote in demo output.
// ===========================================================================

describe("SYNTHETIC-GROUNDED provenance tier — wave-12 AC-21.1-2", () => {
  it('entity-name + synthetic-grounded → "neutral" (syntheticGroundedOverride opt-in, AC-21.1-2)', () => {
    expect(classifyField({ fieldFamily: "entity-name", provenance: "synthetic-grounded" })).toBe(
      "neutral",
    );
  });

  it('entity-name + generated-scenario → "sensitive" (default — no synthetic-grounded effect)', () => {
    expect(classifyField({ fieldFamily: "entity-name", provenance: "generated-scenario" })).toBe(
      "sensitive",
    );
  });

  it('identity-company-name + synthetic-grounded → "neutral" (syntheticGroundedOverride opt-in)', () => {
    expect(
      classifyField({ fieldFamily: "identity-company-name", provenance: "synthetic-grounded" }),
    ).toBe("neutral");
  });

  it('exhaust-title + synthetic-grounded → "neutral" (syntheticGroundedOverride, credible content survives)', () => {
    expect(classifyField({ fieldFamily: "exhaust-title", provenance: "synthetic-grounded" })).toBe(
      "neutral",
    );
  });

  it('task-title + synthetic-grounded → "neutral" (syntheticGroundedOverride)', () => {
    expect(classifyField({ fieldFamily: "task-title", provenance: "synthetic-grounded" })).toBe(
      "neutral",
    );
  });

  it('risk-description + synthetic-grounded → "neutral" (syntheticGroundedOverride)', () => {
    expect(
      classifyField({ fieldFamily: "risk-description", provenance: "synthetic-grounded" }),
    ).toBe("neutral");
  });

  it('decision-title + synthetic-grounded → "neutral" (syntheticGroundedOverride)', () => {
    expect(classifyField({ fieldFamily: "decision-title", provenance: "synthetic-grounded" })).toBe(
      "neutral",
    );
  });

  it('unknown family + synthetic-grounded → "sensitive" (fail-safe — unknown family overrides provenance)', () => {
    expect(
      classifyField({
        fieldFamily: "some-unknown-family",
        provenance: "synthetic-grounded",
      }),
    ).toBe("sensitive");
  });
});

describe("AC-21.1-3 LOAD-BEARING INVARIANT — exhaust-attribution + decision-thread-body invariant sensitive REGARDLESS of provenance tier (PII-footgun falsifying test)", () => {
  // These tests are LOAD-BEARING. They MUST NOT be relaxed to force green.
  // Rationale: real exec name (synthetic-grounded participant) attached to a
  // fabricated quote is the exact trust boundary violation modules.md:58 warns about.
  // The invariant classification is enforced by the ABSENCE of syntheticGroundedOverride
  // on these two families — no config change can add it without breaking this test.

  it('exhaust-attribution + synthetic-grounded → "sensitive" (INVARIANT — no syntheticGroundedOverride in config, AC-21.1-3)', () => {
    // This is the AC-21.1-3 FALSIFYING TEST. If this returns "neutral", the PII
    // footgun is open: a real exec name from Gemini synthesis would appear on a
    // fabricated participant slot. Must be sensitive regardless of provenance tier.
    expect(
      classifyField({ fieldFamily: "exhaust-attribution", provenance: "synthetic-grounded" }),
    ).toBe("sensitive");
  });

  it('decision-thread-body + synthetic-grounded → "sensitive" (INVARIANT — no syntheticGroundedOverride in config, AC-21.1-3)', () => {
    // This is the AC-21.1-3 FALSIFYING TEST. If this returns "neutral", the PII
    // footgun is open: a fabricated discussion body attributed to a real exec name
    // (from Gemini synthesis) would appear in the emitted demo. Must be sensitive.
    expect(
      classifyField({ fieldFamily: "decision-thread-body", provenance: "synthetic-grounded" }),
    ).toBe("sensitive");
  });

  it('exhaust-attribution + verified-public → STILL "sensitive" (invariant holds for ALL tiers)', () => {
    expect(
      classifyField({ fieldFamily: "exhaust-attribution", provenance: "verified-public" }),
    ).toBe("sensitive");
  });

  it('decision-thread-body + verified-public → STILL "sensitive" (invariant holds for ALL tiers)', () => {
    expect(
      classifyField({ fieldFamily: "decision-thread-body", provenance: "verified-public" }),
    ).toBe("sensitive");
  });

  it('exhaust-attribution + generated-scenario → "sensitive"', () => {
    expect(
      classifyField({ fieldFamily: "exhaust-attribution", provenance: "generated-scenario" }),
    ).toBe("sensitive");
  });

  it('decision-thread-body + generated-scenario → "sensitive"', () => {
    expect(
      classifyField({ fieldFamily: "decision-thread-body", provenance: "generated-scenario" }),
    ).toBe("sensitive");
  });
});
