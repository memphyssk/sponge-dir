/**
 * value-moment-selector.test.ts — COMPREHENSIVE falsifiable suite for AC-4.4-1..4.
 *
 * B-5 hardening: extends B-3 scaffold with:
 *   WD-W8-1 WEDGE GOLDENS with launch-trio-grounded fixtures
 *   Anti-overfit synthetic A/B/C/neither fixtures (WD-W7-2-style discipline)
 *   Explicit assertion of the sole-legitimate-exclusion path (Shape A − signal)
 *   100× determinism (AC-4.4-3) across all shapes
 *   Per-shape catalog-fit enforcement (AC-4.4-4) with all catalog ids verified
 *
 * FALSIFIABILITY NOTE (WD-W8-1):
 *   Each shape-golden is falsifiable: removing the wedge injection / breaking the
 *   admissibility gate turns the "processes ∈ result" assertions RED without this
 *   guard. The exclusion assertion for Shape A − signal turns RED if the wedge is
 *   injected unconditionally.
 *
 * WD-W7-3 parity: no Date / Math.random / network / LLM / provider.
 * Imports ONLY from barrel index.js (modules.md:52 compliance).
 */

import { describe, expect, it } from "vitest";
import type { IcpClassification } from "@/modules/icp-classifier/index.js";
import type { ResearchInput } from "@/modules/research-input/index.js";
import { SCENE_CATALOG } from "@/modules/scene-catalog/index.js";
import { isWedgeAdmissibleForA, selectValueMoments } from "./index.js";

// ---------------------------------------------------------------------------
// Catalog id set (for AC-4.4-1 existence check)
// ---------------------------------------------------------------------------
const CATALOG_IDS = new Set(SCENE_CATALOG.entries.map((e) => e.id));

// ---------------------------------------------------------------------------
// Base fixture factories
// ---------------------------------------------------------------------------

function makeResearch(overrides: Partial<ResearchInput> = {}): ResearchInput {
  return {
    __researchInputVersion: 2 as const,
    identity: { name: "TestCo", url: "https://test.example.com", slug: "testco" },
    industrySignals: {},
    integrationSignals: {},
    scaleSignals: {},
    presenterContext: {},
    sources: [],
    ...overrides,
  };
}

function makeClassification(
  shape: IcpClassification["shape"],
  confidence = 0.75,
): IcpClassification {
  return { shape, confidence, rationale: `test classification for shape=${shape}` };
}

/** Research with a cross-portfolio-process signal via demoAngleHint. */
function makeResearchWithProcessHint(): ResearchInput {
  return makeResearch({ presenterContext: { demoAngleHint: "cross-entity process story" } });
}

/** Research with a cross-portfolio-process signal via notes. */
function makeResearchWithProcessNotes(): ResearchInput {
  return makeResearch({
    presenterContext: { notes: "They have a clear cross-portfolio process story across clients" },
  });
}

/** Research with a cross-portfolio-process signal via subVerticals. */
function makeResearchWithProcessSubVertical(): ResearchInput {
  return makeResearch({ industrySignals: { subVerticals: ["process-management", "consulting"] } });
}

/** Research with NO cross-portfolio-process signal. */
function makeResearchNoSignal(): ResearchInput {
  return makeResearch({
    presenterContext: { notes: "Just a general SaaS company, no process story." },
  });
}

// ---------------------------------------------------------------------------
// Launch-trio-grounded fixtures (WD-W8-1)
// Source: icp-classifier launch-trio golden fixtures
// goautonomous.io → C-multi-client-agency (agencies always need processes wedge)
// zinco.ai        → B-complex-enterprise  (enterprise always needs processes wedge)
// gostalabs.com   → A-rollup (NO process signal → processes EXCLUDED)
// ---------------------------------------------------------------------------

/**
 * goautonomous.io research — C-multi-client-agency.
 * Cross-entity-process wedge MUST be in result for Shape C.
 */
const GOAUTONOMOUS_RESEARCH: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "GoAutonomous",
    url: "https://goautonomous.io",
    slug: "goautonomous",
  },
  industrySignals: {
    primaryVertical: "consulting",
    subVerticals: ["managed-service", "ai-automation"],
    isMultiClientOperator: true,
  },
  integrationSignals: {
    detectedTools: ["zapier", "make", "slack"],
    hasIntegrationsPage: false,
  },
  scaleSignals: {
    headcountBand: "11-50",
    servesExternalClients: true,
    hasDedicatedOpsRoles: false,
  },
  presenterContext: {
    notes:
      "Builds and operates autonomous agents for multiple external clients — classic agency model.",
  },
  sources: [
    { url: "https://goautonomous.io", provenance: "verified-public", label: "Company homepage" },
  ],
};

/**
 * zinco.ai research — B-complex-enterprise.
 * Cross-entity-process wedge MUST be in result for Shape B.
 */
const ZINCO_RESEARCH: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "Zinco AI",
    url: "https://zinco.ai",
    slug: "zinco-ai",
  },
  industrySignals: {
    primaryVertical: "technology",
    subVerticals: ["enterprise-software", "ai-automation"],
    isMultiClientOperator: false,
  },
  integrationSignals: {
    detectedTools: ["salesforce", "hubspot", "slack", "notion", "jira"],
    hasIntegrationsPage: true,
    integrationsPageUrl: "https://zinco.ai/integrations",
  },
  scaleSignals: {
    headcountBand: "51-200",
    estimatedEntityCount: 2,
    hasDedicatedOpsRoles: true,
    servesExternalClients: false,
  },
  presenterContext: {
    notes: "Enterprise SaaS platform with complex integration requirements.",
  },
  sources: [
    { url: "https://zinco.ai", provenance: "verified-public", label: "Company homepage" },
    {
      url: "https://zinco.ai/integrations",
      provenance: "verified-public",
      label: "Integrations page",
    },
  ],
};

/**
 * gostalabs.com research — A-rollup WITHOUT cross-portfolio-process signal.
 * processes MUST be EXCLUDED (sole legitimate exclusion path, AC-4.4-2).
 */
const GOSTALABS_RESEARCH: ResearchInput = {
  __researchInputVersion: 2,
  identity: {
    name: "Gosta Labs",
    url: "https://gostalabs.com",
    slug: "gostalabs",
  },
  industrySignals: {
    primaryVertical: "real-estate",
    subVerticals: ["property-management", "portfolio"],
    isMultiClientOperator: false,
  },
  integrationSignals: {
    detectedTools: ["stripe", "notion"],
    hasIntegrationsPage: false,
  },
  scaleSignals: {
    headcountBand: "11-50",
    estimatedEntityCount: 40,
    hasDedicatedOpsRoles: false,
    servesExternalClients: false,
  },
  presenterContext: {
    notes: "Manages a portfolio of real-estate properties across multiple locations.",
  },
  sources: [
    { url: "https://gostalabs.com", provenance: "verified-public", label: "Company homepage" },
  ],
};

/**
 * gostalabs.com WITH process signal added — A-rollup + signal → processes INCLUDED.
 */
const GOSTALABS_WITH_PROCESS_SIGNAL: ResearchInput = {
  ...GOSTALABS_RESEARCH,
  presenterContext: {
    notes:
      "Manages a portfolio of real-estate properties. Has a cross-portfolio process rollout for tenant onboarding.",
    demoAngleHint: "cross-entity process story for onboarding",
  },
};

// ---------------------------------------------------------------------------
// Anti-overfit synthetic fixtures (independent of named prospects — WD-W7-2 discipline)
// ---------------------------------------------------------------------------

/** Synthetic Shape B — B-complex-enterprise with no process signal in research */
const SYNTHETIC_B_NO_SIGNAL: ResearchInput = makeResearch({
  industrySignals: { primaryVertical: "technology", isMultiClientOperator: false },
  integrationSignals: {
    detectedTools: ["salesforce", "hubspot", "slack"],
    hasIntegrationsPage: true,
  },
  scaleSignals: { headcountBand: "201-1000", hasDedicatedOpsRoles: true },
  presenterContext: { notes: "Enterprise B2B software company." },
});

/** Synthetic Shape C — C-multi-client-agency with no explicit process signal */
const SYNTHETIC_C_NO_SIGNAL: ResearchInput = makeResearch({
  industrySignals: {
    primaryVertical: "professional-services",
    subVerticals: ["consulting"],
    isMultiClientOperator: true,
  },
  scaleSignals: { headcountBand: "11-50", servesExternalClients: true },
  presenterContext: { notes: "Digital marketing agency serving multiple B2B clients." },
});

/**
 * Synthetic Shape A — pure A-rollup, no process signal.
 * IMPORTANT: subVerticals must NOT contain "process" (triggers isWedgeAdmissibleForA).
 *            notes must NOT contain "cross-portfolio process" or "cross-entity process".
 */
const SYNTHETIC_A_NO_SIGNAL: ResearchInput = makeResearch({
  industrySignals: {
    primaryVertical: "private-equity",
    subVerticals: ["portfolio", "real-estate"],
  },
  scaleSignals: { headcountBand: "11-50", estimatedEntityCount: 20 },
  presenterContext: {
    notes: "Portfolio company operator — focus on financial reporting and LP relations.",
  },
});

/** Synthetic Shape A WITH process signal */
const SYNTHETIC_A_WITH_SIGNAL: ResearchInput = makeResearch({
  industrySignals: { primaryVertical: "private-equity", subVerticals: ["portfolio-management"] },
  scaleSignals: { headcountBand: "11-50", estimatedEntityCount: 20 },
  presenterContext: {
    notes: "Portfolio company operator — cross-entity process story: onboarding new acquisitions.",
    demoAngleHint: "cross-entity process rollout",
  },
});

/** Synthetic "neither" — no clear shape signals at all */
const SYNTHETIC_NEITHER: ResearchInput = makeResearch({
  presenterContext: { notes: "Unknown company type, no clear shape signals." },
});

/** Synthetic "neither" + process signal */
const SYNTHETIC_NEITHER_WITH_SIGNAL: ResearchInput = makeResearch({
  presenterContext: {
    notes: "Unclear company. But presenter noted cross-portfolio process rollout.",
    demoAngleHint: "cross-portfolio process theme",
  },
});

// ===========================================================================
// Part 1 — AC-4.4-2 WEDGE INVARIANT GOLDENS (WD-W8-1)
// ===========================================================================

describe("AC-4.4-2 wedge invariant", () => {
  it("Shape B: processes MUST be in result (always)", () => {
    const result = selectValueMoments(
      makeClassification("B-complex-enterprise"),
      makeResearchNoSignal(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape C: processes MUST be in result (always)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      makeResearchNoSignal(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape A + cross-portfolio-process signal (demoAngleHint): processes IN result", () => {
    const result = selectValueMoments(
      makeClassification("A-rollup"),
      makeResearchWithProcessHint(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape A + cross-portfolio-process signal (notes): processes IN result", () => {
    const result = selectValueMoments(
      makeClassification("A-rollup"),
      makeResearchWithProcessNotes(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape A + cross-portfolio-process signal (subVerticals): processes IN result", () => {
    const result = selectValueMoments(
      makeClassification("A-rollup"),
      makeResearchWithProcessSubVertical(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape A − signal: processes NOT in result (asserted exclusion — the only valid exclusion path)", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    // AC-4.4-2: only Shape-A-no-signal may exclude processes
    expect(result.sceneIds).not.toContain("processes");
    expect(result.wedgeIncluded).toBe(false);
    // Rationale must mention the asserted exclusion
    expect(result.rationale).toMatch(/asserted exclusion/i);
  });

  it("Shape neither + signal: processes IN result (conservative Shape-A rule with signal)", () => {
    const result = selectValueMoments(makeClassification("neither"), makeResearchWithProcessHint());
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape neither − signal: processes NOT in result (conservative Shape-A exclusion)", () => {
    const result = selectValueMoments(makeClassification("neither"), makeResearchNoSignal());
    expect(result.sceneIds).not.toContain("processes");
    expect(result.wedgeIncluded).toBe(false);
    expect(result.rationale).toMatch(/asserted exclusion/i);
  });

  it("Shape B ignores research content — processes still in result even with no signal at all", () => {
    const result = selectValueMoments(
      makeClassification("B-complex-enterprise"),
      makeResearch(), // fully empty research
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Shape C ignores research content — processes still in result even with no signal at all", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      makeResearch(), // fully empty research
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });
});

// ===========================================================================
// Part 2 — WD-W8-1 WEDGE GOLDENS — launch-trio grounded fixtures
// ===========================================================================

describe("WD-W8-1 wedge goldens — launch-trio-grounded fixtures", () => {
  // goautonomous.io — Shape C → processes MUST be in result
  it("goautonomous.io (Shape C): processes ∈ result (MUST — agency always wedge)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      GOAUTONOMOUS_RESEARCH,
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
    // Bounds and catalog membership
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });

  // zinco.ai — Shape B → processes MUST be in result
  it("zinco.ai (Shape B): processes ∈ result (MUST — enterprise always wedge)", () => {
    const result = selectValueMoments(makeClassification("B-complex-enterprise"), ZINCO_RESEARCH);
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
    // Bounds and catalog membership
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });

  // gostalabs.com — Shape A + NO signal → processes EXCLUDED (sole legitimate exclusion)
  it("gostalabs.com (Shape A, no signal): processes ∉ result (ASSERTED as sole legitimate exclusion)", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), GOSTALABS_RESEARCH);
    expect(result.sceneIds).not.toContain("processes");
    expect(result.wedgeIncluded).toBe(false);
    // Rationale must cite the asserted exclusion
    expect(result.rationale).toMatch(/asserted exclusion/i);
  });

  // gostalabs.com WITH added process signal → processes INCLUDED
  it("gostalabs.com (Shape A, WITH process signal): processes ∈ result (signal activates wedge)", () => {
    const result = selectValueMoments(
      makeClassification("A-rollup"),
      GOSTALABS_WITH_PROCESS_SIGNAL,
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });
});

// ===========================================================================
// Part 3 — WD-W8-1 WEDGE GOLDENS — anti-overfit synthetic fixtures
// ===========================================================================

describe("WD-W8-1 wedge goldens — anti-overfit synthetic fixtures", () => {
  it("Synthetic B (no explicit signal): processes ∈ result (Shape B always)", () => {
    const result = selectValueMoments(
      makeClassification("B-complex-enterprise"),
      SYNTHETIC_B_NO_SIGNAL,
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Synthetic C (no explicit signal): processes ∈ result (Shape C always)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      SYNTHETIC_C_NO_SIGNAL,
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Synthetic A − signal: processes ∉ result (asserted exclusion)", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), SYNTHETIC_A_NO_SIGNAL);
    expect(result.sceneIds).not.toContain("processes");
    expect(result.wedgeIncluded).toBe(false);
  });

  it("Synthetic A + signal: processes ∈ result (signal activates wedge)", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), SYNTHETIC_A_WITH_SIGNAL);
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });

  it("Synthetic neither − signal: processes ∉ result (conservative exclusion)", () => {
    const result = selectValueMoments(makeClassification("neither"), SYNTHETIC_NEITHER);
    expect(result.sceneIds).not.toContain("processes");
    expect(result.wedgeIncluded).toBe(false);
  });

  it("Synthetic neither + signal: processes ∈ result (conservative Shape-A rule applies)", () => {
    const result = selectValueMoments(makeClassification("neither"), SYNTHETIC_NEITHER_WITH_SIGNAL);
    expect(result.sceneIds).toContain("processes");
    expect(result.wedgeIncluded).toBe(true);
  });
});

// ===========================================================================
// Part 4 — isWedgeAdmissibleForA (separately testable)
// ===========================================================================

describe("isWedgeAdmissibleForA — separately testable predicate (AC-4.4-2)", () => {
  it("returns true when demoAngleHint contains 'process'", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({ presenterContext: { demoAngleHint: "focus on process automation" } }),
      ),
    ).toBe(true);
  });

  it("returns true when notes contain 'cross-portfolio process'", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({
          presenterContext: { notes: "The prospect has a cross-portfolio process rollout" },
        }),
      ),
    ).toBe(true);
  });

  it("returns true when notes contain 'cross-entity process'", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({
          presenterContext: { notes: "cross-entity process is their key pain point" },
        }),
      ),
    ).toBe(true);
  });

  it("returns true when subVerticals contains a 'process' entry", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({ industrySignals: { subVerticals: ["process-consulting"] } }),
      ),
    ).toBe(true);
  });

  it("returns false when no signal present (no hint, no notes keyword, no subVertical)", () => {
    expect(isWedgeAdmissibleForA(makeResearch())).toBe(false);
  });

  it("returns false for notes with unrelated keywords", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({
          presenterContext: { notes: "They focus on analytics and reporting, no process story" },
        }),
      ),
    ).toBe(false);
  });

  it("is case-insensitive for demoAngleHint", () => {
    expect(
      isWedgeAdmissibleForA(
        makeResearch({ presenterContext: { demoAngleHint: "Cross-Entity PROCESS Story" } }),
      ),
    ).toBe(true);
  });

  // Launch-trio grounded — goautonomous.io research has NO process keywords in notes
  it("goautonomous.io research: isWedgeAdmissibleForA returns false (notes about agency, not process)", () => {
    // goautonomous.io notes: "Builds and operates autonomous agents..." — no "process" keyword
    // Shape C applies for goautonomous — the wedge is admitted via Shape C rule, NOT isWedgeAdmissibleForA
    expect(isWedgeAdmissibleForA(GOAUTONOMOUS_RESEARCH)).toBe(false);
  });

  // gostalabs.com research — no process signal → returns false
  it("gostalabs.com research: isWedgeAdmissibleForA returns false (no cross-portfolio-process signal)", () => {
    expect(isWedgeAdmissibleForA(GOSTALABS_RESEARCH)).toBe(false);
  });

  // gostalabs.com WITH signal added → returns true
  it("gostalabs.com + process signal: isWedgeAdmissibleForA returns true", () => {
    expect(isWedgeAdmissibleForA(GOSTALABS_WITH_PROCESS_SIGNAL)).toBe(true);
  });
});

// ===========================================================================
// Part 5 — AC-4.4-1 BOUNDS (1–3, all ids exist in catalog)
// ===========================================================================

describe("AC-4.4-1: 1–3 scene ids, all from catalog", () => {
  const shapes: IcpClassification["shape"][] = [
    "A-rollup",
    "B-complex-enterprise",
    "C-multi-client-agency",
    "neither",
  ];

  for (const shape of shapes) {
    it(`shape=${shape}: result length ∈ [1,3] and all ids exist in catalog`, () => {
      const result = selectValueMoments(makeClassification(shape), makeResearch());
      expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
      expect(result.sceneIds.length).toBeLessThanOrEqual(3);
      for (const id of result.sceneIds) {
        expect(CATALOG_IDS.has(id)).toBe(true);
      }
    });
  }

  it("never returns 0 scenes", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearch());
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
  });

  it("never returns >3 scenes", () => {
    const result = selectValueMoments(makeClassification("B-complex-enterprise"), makeResearch());
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
  });

  it("launch-trio goautonomous.io (Shape C): result length ∈ [1,3] and all ids ∈ catalog", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      GOAUTONOMOUS_RESEARCH,
    );
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });

  it("launch-trio zinco.ai (Shape B): result length ∈ [1,3] and all ids ∈ catalog", () => {
    const result = selectValueMoments(makeClassification("B-complex-enterprise"), ZINCO_RESEARCH);
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });

  it("launch-trio gostalabs.com (Shape A): result length ∈ [1,3] and all ids ∈ catalog", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), GOSTALABS_RESEARCH);
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });
});

// ===========================================================================
// Part 6 — AC-4.4-3 DETERMINISM (100× repeat)
// ===========================================================================

describe("AC-4.4-3: determinism — identical inputs → identical ordered result", () => {
  const shapes: IcpClassification["shape"][] = [
    "A-rollup",
    "B-complex-enterprise",
    "C-multi-client-agency",
    "neither",
  ];

  for (const shape of shapes) {
    it(`shape=${shape}: 100× repeat → identical result`, () => {
      const classification = makeClassification(shape, 0.6);
      const research = makeResearchWithProcessHint();
      const first = selectValueMoments(classification, research);
      for (let i = 0; i < 99; i++) {
        const repeat = selectValueMoments(classification, research);
        expect(repeat.sceneIds).toEqual(first.sceneIds);
        expect(repeat.wedgeIncluded).toBe(first.wedgeIncluded);
      }
    });
  }

  it("Shape A without signal: 100× repeat → consistent exclusion of processes", () => {
    const classification = makeClassification("A-rollup");
    const research = makeResearchNoSignal();
    const first = selectValueMoments(classification, research);
    for (let i = 0; i < 99; i++) {
      const repeat = selectValueMoments(classification, research);
      expect(repeat.sceneIds).toEqual(first.sceneIds);
    }
  });

  it("goautonomous.io (Shape C): 100× repeat → identical result (processes always present)", () => {
    const classification = makeClassification("C-multi-client-agency");
    const first = selectValueMoments(classification, GOAUTONOMOUS_RESEARCH);
    expect(first.sceneIds).toContain("processes");
    for (let i = 0; i < 99; i++) {
      const repeat = selectValueMoments(classification, GOAUTONOMOUS_RESEARCH);
      expect(repeat.sceneIds).toEqual(first.sceneIds);
      expect(repeat.wedgeIncluded).toBe(true);
    }
  });

  it("gostalabs.com (Shape A, no signal): 100× repeat → consistent processes exclusion", () => {
    const classification = makeClassification("A-rollup");
    const first = selectValueMoments(classification, GOSTALABS_RESEARCH);
    expect(first.sceneIds).not.toContain("processes");
    for (let i = 0; i < 99; i++) {
      const repeat = selectValueMoments(classification, GOSTALABS_RESEARCH);
      expect(repeat.sceneIds).toEqual(first.sceneIds);
      expect(repeat.wedgeIncluded).toBe(false);
    }
  });
});

// ===========================================================================
// Part 7 — AC-4.4-4 CATALOG FIT
// ===========================================================================

describe("AC-4.4-4: catalog fit — no scene selected that catalog marks skip-for-shape", () => {
  it("Shape A: does not select 'processes' when catalog says skip (no signal)", () => {
    // Catalog: "Skip for rollups unless presenter has a cross-portfolio process story"
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    expect(result.sceneIds).not.toContain("processes");
  });

  it("Shape A: catalog-correct scenes are selected (portfolio, risks eligible for A)", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    // portfolio and risks are icpShapes:["A-rollup",...] → should appear
    const hasShapeAScene = result.sceneIds.some((id) =>
      ["portfolio", "risks", "decisions", "agents", "entity-detail"].includes(id),
    );
    expect(hasShapeAScene).toBe(true);
  });

  it("Shape B: all selected scenes have B-complex-enterprise in their icpShapes", () => {
    const result = selectValueMoments(
      makeClassification("B-complex-enterprise"),
      makeResearchNoSignal(),
    );
    // All selected scenes must be in B's icpShapes
    for (const id of result.sceneIds) {
      const entry = SCENE_CATALOG.entries.find((e) => e.id === id);
      expect(entry).toBeDefined();
      if (entry !== undefined) {
        const inB =
          entry.icpMeta.icpShapes.includes("B-complex-enterprise") ||
          entry.icpMeta.icpShapes.length === 0; // launcher (never selected anyway)
        expect(inB).toBe(true);
      }
    }
  });

  it("Shape C: no email-mock selected (catalog: skip for agencies)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      makeResearchNoSignal(),
    );
    // email-mock icpShapes: ["A-rollup","B-complex-enterprise"] — not C
    expect(result.sceneIds).not.toContain("email-mock");
  });

  it("Shape C: no crm-mock selected (catalog: skip for agencies)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      makeResearchNoSignal(),
    );
    // crm-mock icpShapes: ["B-complex-enterprise"] — not C
    expect(result.sceneIds).not.toContain("crm-mock");
  });

  it("Shape A: no tasks selected — tasks icpShapes has B and C but not A", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    // tasks icpShapes: ["B-complex-enterprise","C-multi-client-agency"]
    expect(result.sceneIds).not.toContain("tasks");
  });

  it("Shape A: no slack-mock selected — slack-mock icpShapes has B and C but not A", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    // slack-mock icpShapes: ["B-complex-enterprise","C-multi-client-agency"]
    expect(result.sceneIds).not.toContain("slack-mock");
  });

  it("goautonomous.io (Shape C): all selected scenes are C-eligible or cross-shape (processes)", () => {
    const result = selectValueMoments(
      makeClassification("C-multi-client-agency"),
      GOAUTONOMOUS_RESEARCH,
    );
    for (const id of result.sceneIds) {
      const entry = SCENE_CATALOG.entries.find((e) => e.id === id);
      expect(entry).toBeDefined();
      if (entry !== undefined) {
        // processes has icpShapes ["B-complex-enterprise","C-multi-client-agency"] — C eligible
        // agents has icpShapes all-shapes — eligible for any
        const eligible =
          entry.icpMeta.icpShapes.includes("C-multi-client-agency") ||
          entry.icpMeta.icpShapes.length === 0;
        expect(eligible).toBe(true);
      }
    }
  });
});

// ===========================================================================
// Part 8 — EDGE CASES
// ===========================================================================

describe("Edge cases", () => {
  it("Empty research (all optional fields absent): returns 1–3 valid ids, no throw", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearch());
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
    for (const id of result.sceneIds) {
      expect(CATALOG_IDS.has(id)).toBe(true);
    }
  });

  it("Wedge rule still evaluated for 'neither' shape — no throw, valid result", () => {
    const result = selectValueMoments(makeClassification("neither"), makeResearch());
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
    expect(result.sceneIds.length).toBeLessThanOrEqual(3);
  });

  it("Low confidence does not affect result validity (confidence=0.05)", () => {
    const result = selectValueMoments(
      makeClassification("B-complex-enterprise", 0.05),
      makeResearch(),
    );
    expect(result.sceneIds).toContain("processes");
    expect(result.sceneIds.length).toBeGreaterThanOrEqual(1);
  });

  it("No duplicate scene ids in result", () => {
    const shapes: IcpClassification["shape"][] = [
      "A-rollup",
      "B-complex-enterprise",
      "C-multi-client-agency",
      "neither",
    ];
    for (const shape of shapes) {
      const result = selectValueMoments(makeClassification(shape), makeResearchWithProcessHint());
      const unique = new Set(result.sceneIds);
      expect(unique.size).toBe(result.sceneIds.length);
    }
  });

  it("'launcher' is never selected (it is not a selectable value-moment per catalog)", () => {
    const shapes: IcpClassification["shape"][] = [
      "A-rollup",
      "B-complex-enterprise",
      "C-multi-client-agency",
      "neither",
    ];
    for (const shape of shapes) {
      const result = selectValueMoments(makeClassification(shape), makeResearch());
      expect(result.sceneIds).not.toContain("launcher");
    }
  });

  it("Result includes a rationale string (non-empty)", () => {
    const result = selectValueMoments(makeClassification("B-complex-enterprise"), makeResearch());
    expect(result.rationale.length).toBeGreaterThan(0);
  });

  it("Shape B: rationale names the shape and includes wedge rationale", () => {
    const result = selectValueMoments(makeClassification("B-complex-enterprise"), makeResearch());
    expect(result.rationale).toMatch(/B-complex-enterprise/);
    expect(result.rationale).toMatch(/processes/i);
  });

  it("Shape A − signal: rationale names asserted exclusion", () => {
    const result = selectValueMoments(makeClassification("A-rollup"), makeResearchNoSignal());
    expect(result.rationale).toMatch(/asserted exclusion/i);
  });
});
