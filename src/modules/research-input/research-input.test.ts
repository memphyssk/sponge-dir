/**
 * research-input.test.ts — full deterministic suite for the WD-W7-1 contract.
 *
 * Coverage:
 *   - RESEARCH_INPUT_VERSION constant equals 2 (drift-check sentinel; v1→v2 wave-12 B-1)
 *   - FactProvenanceSchema enum values
 *   - SourceRefSchema parse happy-path + round-trip + rejection
 *   - ResearchInputSchema happy-path (all required fields)
 *   - ResearchInputSchema rejection (missing required, bad url, wrong version literal)
 *   - ResearchInputBatchSchema happy-path + rejection (empty inputs array)
 *
 * WD-W7-3: zero network / LLM / provider / Date / random — pure Zod unit tests.
 * Pattern: mirrors curated-scenes.test.ts fixture-driven deterministic style.
 */

import { describe, expect, it } from "vitest";
import {
  FactProvenanceSchema,
  RESEARCH_INPUT_VERSION,
  ResearchInputBatchSchema,
  ResearchInputSchema,
  SourceRefSchema,
} from "./index.js";

// ---------------------------------------------------------------------------
// Minimal valid ResearchInput factory
// ---------------------------------------------------------------------------

function makeInput(overrides: Record<string, unknown> = {}) {
  return {
    __researchInputVersion: 2 as const,
    identity: {
      name: "Acme Corp",
      url: "https://acme.example.com",
      slug: "acme-corp",
    },
    industrySignals: {},
    integrationSignals: {},
    scaleSignals: {},
    presenterContext: {},
    sources: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// RESEARCH_INPUT_VERSION constant
// ---------------------------------------------------------------------------

describe("RESEARCH_INPUT_VERSION", () => {
  it("equals 2 (drift-check sentinel; v1→v2 wave-12 B-1: FactProvenance += synthetic-grounded)", () => {
    expect(RESEARCH_INPUT_VERSION).toBe(2);
  });

  it("is a TypeScript const literal (not widened to number)", () => {
    // Type-level: z.literal(RESEARCH_INPUT_VERSION) in ResearchInputSchema
    // means any non-2 value fails Zod parse. Runtime proof:
    const result = ResearchInputSchema.safeParse(makeInput({ __researchInputVersion: 1 }));
    expect(result.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// FactProvenanceSchema enum
// ---------------------------------------------------------------------------

describe("FactProvenanceSchema", () => {
  it("accepts verified-public", () => {
    expect(FactProvenanceSchema.safeParse("verified-public").success).toBe(true);
  });

  it("accepts generated-scenario", () => {
    expect(FactProvenanceSchema.safeParse("generated-scenario").success).toBe(true);
  });

  it("accepts synthetic-grounded (wave-12 AC-21.1-1: 3rd provenance tier)", () => {
    // Wave-12 B-1: the new synthetic-grounded tier for Gemini-synthesised
    // prospect-grounded content.
    expect(FactProvenanceSchema.safeParse("synthetic-grounded").success).toBe(true);
  });

  it("rejects an arbitrary unknown provenance string", () => {
    expect(FactProvenanceSchema.safeParse("unknown-provenance").success).toBe(false);
  });

  it("rejects empty string", () => {
    expect(FactProvenanceSchema.safeParse("").success).toBe(false);
  });

  it("rejects null", () => {
    expect(FactProvenanceSchema.safeParse(null).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SourceRefSchema — parse happy-path + round-trip + rejection
// ---------------------------------------------------------------------------

describe("SourceRefSchema", () => {
  it("parses a minimal valid source (url + provenance, no label)", () => {
    const result = SourceRefSchema.safeParse({
      url: "https://goautonomous.io",
      provenance: "verified-public",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.url).toBe("https://goautonomous.io");
      expect(result.data.provenance).toBe("verified-public");
      expect(result.data.label).toBeUndefined();
    }
  });

  it("parses a full source with optional label — round-trip identity", () => {
    const raw = {
      url: "https://www.linkedin.com/company/zinco-ai",
      provenance: "verified-public",
      label: "LinkedIn company page",
    };
    const result = SourceRefSchema.safeParse(raw);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(raw);
    }
  });

  it("parses generated-scenario provenance with label", () => {
    const result = SourceRefSchema.safeParse({
      url: "https://placeholder.example.com",
      provenance: "generated-scenario",
      label: "Synthetic placeholder",
    });
    expect(result.success).toBe(true);
  });

  it("rejects when url is missing", () => {
    const result = SourceRefSchema.safeParse({ provenance: "verified-public" });
    expect(result.success).toBe(false);
  });

  it("rejects when url is not a valid URL", () => {
    const result = SourceRefSchema.safeParse({
      url: "not-a-url",
      provenance: "verified-public",
    });
    expect(result.success).toBe(false);
  });

  it("rejects when provenance is missing (required field)", () => {
    const result = SourceRefSchema.safeParse({ url: "https://example.com" });
    expect(result.success).toBe(false);
  });

  it("rejects when provenance is an invalid enum value", () => {
    const result = SourceRefSchema.safeParse({
      url: "https://example.com",
      provenance: "semi-public",
    });
    expect(result.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// ResearchInputSchema — happy-path
// ---------------------------------------------------------------------------

describe("ResearchInputSchema — happy-path", () => {
  it("parses a minimal valid ResearchInput (all optional sub-fields absent)", () => {
    const result = ResearchInputSchema.safeParse(makeInput());
    expect(result.success).toBe(true);
  });

  it("parses a fully-populated ResearchInput with all optional fields present", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({
        identity: {
          name: "GoAutonomous",
          url: "https://goautonomous.io",
          slug: "goautonomous",
        },
        industrySignals: {
          primaryVertical: "professional-services",
          subVerticals: ["consulting", "agency"],
          isMultiClientOperator: true,
        },
        integrationSignals: {
          detectedTools: ["slack", "notion", "asana"],
          hasIntegrationsPage: false,
        },
        scaleSignals: {
          headcountBand: "11-50",
          estimatedEntityCount: 30,
          hasDedicatedOpsRoles: true,
          servesExternalClients: true,
        },
        presenterContext: {
          notes: "Strong agency model, cross-client ops.",
          demoAngleHint: "Show cross-entity process view",
        },
        sources: [
          {
            url: "https://goautonomous.io",
            provenance: "verified-public",
            label: "Company homepage",
          },
        ],
      }),
    );
    expect(result.success).toBe(true);
  });

  it("parses with multiple sources of mixed provenance", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({
        sources: [
          { url: "https://example.com", provenance: "verified-public", label: "Homepage" },
          {
            url: "https://linkedin.com/company/example",
            provenance: "verified-public",
            label: "LinkedIn",
          },
          {
            url: "https://placeholder.example.com",
            provenance: "generated-scenario",
            label: "Synthetic",
          },
        ],
      }),
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sources).toHaveLength(3);
    }
  });

  it("identity.slug must only contain lowercase letters, numbers, and hyphens", () => {
    const goodSlug = ResearchInputSchema.safeParse(
      makeInput({ identity: { name: "X", url: "https://x.com", slug: "x-corp-2" } }),
    );
    expect(goodSlug.success).toBe(true);

    const badSlug = ResearchInputSchema.safeParse(
      makeInput({ identity: { name: "X", url: "https://x.com", slug: "X Corp!" } }),
    );
    expect(badSlug.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// ResearchInputSchema — rejection cases
// ---------------------------------------------------------------------------

describe("ResearchInputSchema — rejection", () => {
  it("rejects when __researchInputVersion is missing", () => {
    const { __researchInputVersion: _dropped, ...noVersion } = makeInput();
    const result = ResearchInputSchema.safeParse(noVersion);
    expect(result.success).toBe(false);
  });

  it("rejects when __researchInputVersion is the wrong literal (drift detection)", () => {
    expect(ResearchInputSchema.safeParse(makeInput({ __researchInputVersion: 0 })).success).toBe(
      false,
    );
    expect(ResearchInputSchema.safeParse(makeInput({ __researchInputVersion: 1 })).success).toBe(
      false,
    );
    expect(ResearchInputSchema.safeParse(makeInput({ __researchInputVersion: "2" })).success).toBe(
      false,
    );
  });

  it("rejects when identity is missing", () => {
    const { identity: _dropped, ...noIdentity } = makeInput();
    const result = ResearchInputSchema.safeParse(noIdentity);
    expect(result.success).toBe(false);
  });

  it("rejects when identity.url is not a valid URL", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({ identity: { name: "Corp", url: "not-a-url", slug: "corp" } }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects when identity.name is empty string", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({ identity: { name: "", url: "https://corp.com", slug: "corp" } }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects when identity.slug is empty string", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({ identity: { name: "Corp", url: "https://corp.com", slug: "" } }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects when sources array contains an entry with invalid url", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({ sources: [{ url: "bad-url", provenance: "verified-public" }] }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects when integrationSignals.integrationsPageUrl is present but not a valid URL", () => {
    const result = ResearchInputSchema.safeParse(
      makeInput({ integrationSignals: { integrationsPageUrl: "not-a-url" } }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects when scaleSignals.estimatedEntityCount is not a positive integer", () => {
    expect(
      ResearchInputSchema.safeParse(makeInput({ scaleSignals: { estimatedEntityCount: 0 } }))
        .success,
    ).toBe(false);
    expect(
      ResearchInputSchema.safeParse(makeInput({ scaleSignals: { estimatedEntityCount: -1 } }))
        .success,
    ).toBe(false);
    expect(
      ResearchInputSchema.safeParse(makeInput({ scaleSignals: { estimatedEntityCount: 1.5 } }))
        .success,
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// ResearchInputBatchSchema
// ---------------------------------------------------------------------------

describe("ResearchInputBatchSchema", () => {
  it("parses a batch with one input (minimum valid batch)", () => {
    const result = ResearchInputBatchSchema.safeParse({
      __researchInputVersion: 2,
      inputs: [makeInput()],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.inputs).toHaveLength(1);
      expect(result.data.__researchInputVersion).toBe(2);
    }
  });

  it("parses a batch with multiple inputs", () => {
    const result = ResearchInputBatchSchema.safeParse({
      __researchInputVersion: 2,
      inputs: [
        makeInput(),
        makeInput({
          identity: { name: "Beta Corp", url: "https://beta.example.com", slug: "beta-corp" },
        }),
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.inputs).toHaveLength(2);
    }
  });

  it("rejects an empty inputs array (minimum 1 required)", () => {
    const result = ResearchInputBatchSchema.safeParse({
      __researchInputVersion: 2,
      inputs: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects when __researchInputVersion does not match (drift detection)", () => {
    const result = ResearchInputBatchSchema.safeParse({
      __researchInputVersion: 99,
      inputs: [makeInput()],
    });
    expect(result.success).toBe(false);
  });

  it("rejects when any input in the batch is invalid", () => {
    const result = ResearchInputBatchSchema.safeParse({
      __researchInputVersion: 2,
      inputs: [
        makeInput(),
        {
          __researchInputVersion: 2,
          identity: { name: "", url: "bad", slug: "" },
          industrySignals: {},
          integrationSignals: {},
          scaleSignals: {},
          presenterContext: {},
          sources: [],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
