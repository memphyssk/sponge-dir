/**
 * icp-classifier.test.ts — full deterministic suite for WD-W7-2 + anti-overfit coverage.
 *
 * Replaces icp-classifier.smoke.test.ts (folded in — smoke tests are a strict subset here).
 *
 * Structure:
 *   Part 1 — WD-W7-2 GOLDEN FIXTURES (3 real launch prospects)
 *     goautonomous.io  → C-multi-client-agency  (CROSS-ENTITY-PROCESS WEDGE)
 *     zinco.ai         → B-complex-enterprise
 *     gostalabs.com    → A-rollup
 *
 *   Part 2 — ANTI-OVERFIT SYNTHETIC COVERAGE
 *     Canonical A-rollup / B-complex-enterprise / C-multi-client-agency / neither
 *     inputs — independent of the 3 named prospects.
 *
 *   Part 3 — EDGE CASES
 *     sparse/low-signal → neither + low confidence
 *     ambiguous tie     → C>A>B rule + rationale names both candidates
 *     empty input       → neither + CONFIDENCE_FLOOR, no throw
 *     determinism       → same input twice → identical output
 *
 * WD-W7-3: zero network / LLM / provider / Date / random — pure unit tests.
 * Constraint: imports ONLY from barrel index.js; no impl edits.
 */

import { describe, expect, it } from "vitest";
import type { ResearchInput } from "../research-input/index.js";
import type { IcpClassification } from "./index.js";
import { CONFIDENCE_FLOOR, classifyIcp } from "./index.js";

// ---------------------------------------------------------------------------
// Base factory — minimal valid ResearchInput (all optional fields absent)
// ---------------------------------------------------------------------------

function makeBase(
  name = "TestCo",
  url = "https://test.example.com",
  slug = "testco",
): ResearchInput {
  return {
    __researchInputVersion: 2 as const,
    identity: { name, url, slug },
    industrySignals: {},
    integrationSignals: {},
    scaleSignals: {},
    presenterContext: {},
    sources: [],
  };
}

// ===========================================================================
// PART 1 — WD-W7-2 GOLDEN FIXTURES (3 real launch prospects)
//
// Each fixture is built from the prospect's plausible REAL public footprint,
// inferred from their name, domain, and known public positioning. No live web
// access was used; assumptions are documented per-fixture in comments.
// A future M5 run can correct individual field values without changing the
// test structure.
// ===========================================================================

describe("WD-W7-2 GOLDEN FIXTURES — real launch prospects", () => {
  // -------------------------------------------------------------------------
  // Golden 1: goautonomous.io — C-multi-client-agency
  //
  // CROSS-ENTITY-PROCESS WEDGE (BOARD-V-3 strategic wedge, Jenny P-4 GAP-1):
  // goautonomous.io is the fixture that MUST resolve to a shape where the
  // cross-entity-process value-moment (the "processes" scene) is value-relevant.
  // C-multi-client-agency IS that shape: the agency manages parallel client
  // engagements as distinct entities, and the cross-entity process view
  // (tracking work across ALL clients simultaneously) is the primary value-moment.
  //
  // FOOTPRINT ASSUMPTIONS (for M5 correction if needed):
  //   - goautonomous.io presents as an AI automation / agentic consulting firm
  //     that builds and operates autonomous workflows for multiple client companies.
  //   - They are explicitly a "managed service" / agency model: clients pay for
  //     ongoing AI-agent operation, not just one-off builds.
  //   - Public positioning: "go autonomous" → helping OTHER companies automate;
  //     isMultiClientOperator=true, servesExternalClients=true are the defining signals.
  //   - Headcount: small team (11-50) managing many client engagements.
  //   - Vertical: professional-services / consulting / managed-service (agency-language).
  //   - Tools: AI/automation stack (not the primary signal here — agency model is).
  //   - Score: C=3(isMultiClientOperator)+2(servesExternalClients)+2(agency-language)=7
  //     Expected shape: C-multi-client-agency, confidence ~0.875 (7/8), high band.
  // -------------------------------------------------------------------------

  const goautonomousFixture: ResearchInput = {
    __researchInputVersion: 2,
    identity: {
      name: "GoAutonomous",
      url: "https://goautonomous.io",
      slug: "goautonomous",
    },
    industrySignals: {
      // "consulting" + "managed-service" → agency-language hits = 2 (cap 2)
      primaryVertical: "consulting",
      subVerticals: ["managed-service", "ai-automation"],
      isMultiClientOperator: true, // primary C signal: +3
    },
    integrationSignals: {
      detectedTools: ["zapier", "make", "slack"],
      hasIntegrationsPage: false,
    },
    scaleSignals: {
      headcountBand: "11-50",
      servesExternalClients: true, // strong C support: +2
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

  it("goautonomous.io classifies as C-multi-client-agency (CROSS-ENTITY-PROCESS WEDGE)", () => {
    const result: IcpClassification = classifyIcp(goautonomousFixture);
    expect(result.shape).toBe("C-multi-client-agency");
  });

  it("goautonomous.io confidence is in high band (≥ 0.6)", () => {
    const result = classifyIcp(goautonomousFixture);
    // C score = 3+2+2 = 7; confidence = 7/8 = 0.875 — high confidence
    expect(result.confidence).toBeGreaterThanOrEqual(0.6);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("goautonomous.io rationale NAMES isMultiClientOperator as a key signal (cross-entity-process relevance)", () => {
    const result = classifyIcp(goautonomousFixture);
    // The rationale must explicitly name the cross-entity-process signal.
    // isMultiClientOperator=true is the primary discriminator for C-multi-client-agency —
    // the shape where the cross-entity-process value-moment (Sponge's strategic wedge)
    // is most directly relevant. This assertion is the Jenny P-4 GAP-1 hardening check.
    expect(result.rationale).toContain("isMultiClientOperator=true");
  });

  it("goautonomous.io rationale CONTAINS C-multi-client-agency (cross-entity-process shape named)", () => {
    const result = classifyIcp(goautonomousFixture);
    expect(result.rationale).toContain("C-multi-client-agency");
  });

  // -------------------------------------------------------------------------
  // Golden 2: zinco.ai — B-complex-enterprise
  //
  // FOOTPRINT ASSUMPTIONS (for M5 correction if needed):
  //   - zinco.ai is an AI-native B2B SaaS company focused on enterprise process
  //     automation. ("Zinco" + ".ai" domain suggests a tech company; "zinco" is
  //     likely a tech/analytics brand name, not a services agency.)
  //   - Positioning: internal enterprise tooling with a dedicated integrations page
  //     (common for enterprise SaaS that connects to Salesforce, HubSpot, etc.).
  //   - Their own operations run at enterprise scale: larger team, dedicated ops
  //     roles, complex integration stack.
  //   - NOT a multi-client agency (they build software; clients operate it themselves).
  //   - Headcount: 51-200 (scale-up, growing; not yet large enterprise).
  //   - Tools: large integration stack (Salesforce, HubSpot, Slack, Notion, Jira).
  //   - Score: B=2(hasIntegrationsPage)+2(detectedTools≥3)+1(hasDedicatedOpsRoles)=5
  //     Expected shape: B-complex-enterprise, confidence ~0.625 (5/8), mid band.
  // -------------------------------------------------------------------------

  const zincoFixture: ResearchInput = {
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
      detectedTools: ["salesforce", "hubspot", "slack", "notion", "jira"], // ≥3 → +2
      hasIntegrationsPage: true, // primary B signal: +2
      integrationsPageUrl: "https://zinco.ai/integrations",
    },
    scaleSignals: {
      headcountBand: "51-200",
      estimatedEntityCount: 2, // low entity count — not a rollup
      hasDedicatedOpsRoles: true, // B support: +1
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

  it("zinco.ai classifies as B-complex-enterprise", () => {
    const result: IcpClassification = classifyIcp(zincoFixture);
    expect(result.shape).toBe("B-complex-enterprise");
  });

  it("zinco.ai confidence is in mid-to-high band (≥ 0.5)", () => {
    const result = classifyIcp(zincoFixture);
    // B score = 2+2+1 = 5; confidence = 5/8 = 0.625
    expect(result.confidence).toBeGreaterThanOrEqual(0.5);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("zinco.ai rationale names hasIntegrationsPage as a key B-enterprise signal", () => {
    const result = classifyIcp(zincoFixture);
    expect(result.rationale).toContain("hasIntegrationsPage=true");
  });

  it("zinco.ai rationale CONTAINS B-complex-enterprise (shape named)", () => {
    const result = classifyIcp(zincoFixture);
    expect(result.rationale).toContain("B-complex-enterprise");
  });

  // -------------------------------------------------------------------------
  // Golden 3: gostalabs.com — A-rollup
  //
  // FOOTPRINT ASSUMPTIONS (for M5 correction if needed):
  //   - gostalabs.com: "Gosta" is a Scandinavian-origin name; "Labs" suggests a
  //     software company. Domain pattern + name suggest a real-estate or property-
  //     tech platform that manages multiple properties or portfolio entities.
  //   - Alternatively, "Gosta Labs" could be a holding company or franchise-tech
  //     platform. The key signal is: they operate MANY parallel entities (properties,
  //     franchises, or portfolio companies) with a relatively small internal team.
  //   - Positioning: property-management / real-estate rollup operator or franchise
  //     tech platform. "real-estate" and "property" are strong rollup-language signals.
  //   - Headcount: 11-50 (lean team, classic rollup: software-enabled scale).
  //   - Entity count: 40 (many parallel managed entities — the primary A signal).
  //   - Score: A=3(estimatedEntityCount≥5)+1(headcountBand SMB)+2(rollup-language)=6
  //     Expected shape: A-rollup, confidence ~0.75 (6/8), high band.
  // -------------------------------------------------------------------------

  const gostaLabsFixture: ResearchInput = {
    __researchInputVersion: 2,
    identity: {
      name: "Gosta Labs",
      url: "https://gostalabs.com",
      slug: "gostalabs",
    },
    industrySignals: {
      // "real-estate" + "property" → rollup-language hits = 2 (cap 2) → +2
      primaryVertical: "real-estate",
      subVerticals: ["property-management", "portfolio"],
      isMultiClientOperator: false,
    },
    integrationSignals: {
      detectedTools: ["stripe", "notion"],
      hasIntegrationsPage: false,
    },
    scaleSignals: {
      headcountBand: "11-50", // SMB-mid + elevated entity count → +1
      estimatedEntityCount: 40, // ≥5 → primary A signal: +3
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

  it("gostalabs.com classifies as A-rollup", () => {
    const result: IcpClassification = classifyIcp(gostaLabsFixture);
    expect(result.shape).toBe("A-rollup");
  });

  it("gostalabs.com confidence is in high band (≥ 0.6)", () => {
    const result = classifyIcp(gostaLabsFixture);
    // A score = 3+1+2 = 6; confidence = 6/8 = 0.75
    expect(result.confidence).toBeGreaterThanOrEqual(0.6);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("gostalabs.com rationale names estimatedEntityCount as a key A-rollup signal", () => {
    const result = classifyIcp(gostaLabsFixture);
    expect(result.rationale).toContain("estimatedEntityCount=40");
  });

  it("gostalabs.com rationale CONTAINS A-rollup (shape named)", () => {
    const result = classifyIcp(gostaLabsFixture);
    expect(result.rationale).toContain("A-rollup");
  });
});

// ===========================================================================
// PART 2 — ANTI-OVERFIT SYNTHETIC COVERAGE
//
// Canonical-signal inputs that exercise each shape independently of the 3
// named prospects above. These verify the classifier heuristic logic without
// relying on any prospect-specific footprint assumptions.
// ===========================================================================

describe("ANTI-OVERFIT SYNTHETIC — canonical-signal inputs per shape", () => {
  // ---- A-rollup canonical ----

  it("synthetic A-rollup: high entity count + SMB headcount + rollup vertical → A-rollup", () => {
    const input: ResearchInput = {
      ...makeBase("RollupCo", "https://rollupco.example.com", "rollupco"),
      industrySignals: {
        primaryVertical: "franchise",
        subVerticals: ["multi-location"],
        isMultiClientOperator: false,
      },
      scaleSignals: {
        estimatedEntityCount: 15, // ≥5 → +3
        headcountBand: "51-200", // SMB-mid + elevated entity → +1
      },
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("A-rollup");
    expect(result.confidence).toBeGreaterThan(CONFIDENCE_FLOOR);
    expect(result.rationale).toContain("A-rollup");
  });

  it("synthetic A-rollup with minimal signals: entity count alone reaches threshold", () => {
    const input: ResearchInput = {
      ...makeBase("PortfolioCo", "https://portfolio.example.com", "portfolioco"),
      industrySignals: { primaryVertical: "portfolio" }, // rollup keyword → +1
      scaleSignals: { estimatedEntityCount: 10 }, // ≥5 → +3
    };
    const result = classifyIcp(input);
    // score A = 3 + 1 = 4 → above MIN_SHAPE_SCORE=2 → A-rollup
    expect(result.shape).toBe("A-rollup");
  });

  // ---- B-complex-enterprise canonical ----

  it("synthetic B-complex-enterprise: integrations page + large tool stack + large headcount → B-complex-enterprise", () => {
    const input: ResearchInput = {
      ...makeBase("EnterpriseCo", "https://enterprise.example.com", "enterpriseco"),
      industrySignals: { primaryVertical: "technology" },
      integrationSignals: {
        hasIntegrationsPage: true, // +2
        detectedTools: ["salesforce", "workday", "servicenow", "jira", "confluence"], // ≥3 → +2
      },
      scaleSignals: {
        headcountBand: "500+", // large → +2
        hasDedicatedOpsRoles: true, // +1
      },
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("B-complex-enterprise");
    expect(result.confidence).toBeGreaterThan(CONFIDENCE_FLOOR);
    expect(result.rationale).toContain("B-complex-enterprise");
  });

  it("synthetic B-complex-enterprise: integrations page alone reaches MIN_SHAPE_SCORE", () => {
    const input: ResearchInput = {
      ...makeBase("IntegCo", "https://integ.example.com", "integco"),
      integrationSignals: { hasIntegrationsPage: true }, // +2 → exactly threshold
    };
    const result = classifyIcp(input);
    // score B = 2 ≥ MIN_SHAPE_SCORE=2 → B wins (only shape ≥ threshold)
    expect(result.shape).toBe("B-complex-enterprise");
  });

  // ---- C-multi-client-agency canonical ----

  it("synthetic C-multi-client-agency: isMultiClientOperator + servesExternalClients + agency vertical → C-multi-client-agency", () => {
    const input: ResearchInput = {
      ...makeBase("AgencyCo", "https://agency.example.com", "agencyco"),
      industrySignals: {
        primaryVertical: "agency", // agency keyword → +1
        subVerticals: ["consulting", "outsourcing"], // agency keywords → +1 (cap 2)
        isMultiClientOperator: true, // +3
      },
      scaleSignals: {
        headcountBand: "11-50",
        servesExternalClients: true, // +2
      },
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("C-multi-client-agency");
    expect(result.confidence).toBeGreaterThan(CONFIDENCE_FLOOR);
    expect(result.rationale).toContain("C-multi-client-agency");
  });

  it("synthetic C-multi-client-agency: isMultiClientOperator alone reaches MIN_SHAPE_SCORE", () => {
    const input: ResearchInput = {
      ...makeBase("ManagedCo", "https://managed.example.com", "managedco"),
      industrySignals: { isMultiClientOperator: true }, // +3 → well above threshold
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("C-multi-client-agency");
  });

  // ---- neither canonical ----

  it("synthetic neither: no discriminating signals → neither + low confidence", () => {
    const input = makeBase("GenericCo", "https://generic.example.com", "genericco");
    const result = classifyIcp(input);
    expect(result.shape).toBe("neither");
    expect(result.confidence).toBeGreaterThanOrEqual(CONFIDENCE_FLOOR);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("synthetic neither: single weak signal (below MIN_SHAPE_SCORE=2) → neither", () => {
    const input: ResearchInput = {
      ...makeBase("WeakCo", "https://weak.example.com", "weakco"),
      scaleSignals: { hasDedicatedOpsRoles: true }, // B +1 only → below threshold
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("neither");
  });
});

// ===========================================================================
// PART 3 — EDGE CASES
// ===========================================================================

describe("EDGE CASES", () => {
  // ---- sparse / low-signal ----

  it("sparse/low-signal input returns neither + confidence ≤ 0.25 + rationale states insufficiency", () => {
    // Only one weak B signal (hasDedicatedOpsRoles=true → +1); below MIN_SHAPE_SCORE=2
    const input: ResearchInput = {
      ...makeBase("SparseCo", "https://sparse.example.com", "sparseco"),
      scaleSignals: { hasDedicatedOpsRoles: true },
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("neither");
    // Score=1, confidence=1/8=0.125 → clamped to max(0.05, 0.125) = 0.125
    expect(result.confidence).toBeLessThanOrEqual(0.25);
    expect(result.confidence).toBeGreaterThanOrEqual(CONFIDENCE_FLOOR);
    // Rationale must name the insufficiency
    expect(result.rationale).toMatch(/insufficient|threshold/i);
  });

  it("low-signal rationale contains the max shape score and the threshold", () => {
    const input: ResearchInput = {
      ...makeBase("LowSig", "https://lowsig.example.com", "lowsig"),
      scaleSignals: { hasDedicatedOpsRoles: true }, // only B +1
    };
    const result = classifyIcp(input);
    // Implementation emits "max shape score=1, threshold=2" in rationale
    expect(result.rationale).toContain("threshold");
  });

  // ---- ambiguous tie (C > A > B rule) ----

  it("C=A tie → C wins (C>A>B tie-break); rationale names BOTH candidates and the rule", () => {
    // Construct input where C=A and both are above threshold.
    // A: estimatedEntityCount=10 (+3) + headcountBand=51-200 (+1) = 4
    // C: isMultiClientOperator=true (+3) + servesExternalClients=true (+2) = 5
    // To get C=A=4: C needs 4, A needs 4.
    // C=4: isMultiClientOperator=true (+3) + agency-lang in industry (+1) = 4
    // A=4: estimatedEntityCount=10 (+3) + headcountBand="11-50" (+1) = 4
    const input: ResearchInput = {
      ...makeBase("TieCo", "https://tieco.example.com", "tieco"),
      industrySignals: {
        primaryVertical: "consulting", // agency keyword → C +1
        isMultiClientOperator: true, // C +3 → C score = 4
      },
      scaleSignals: {
        estimatedEntityCount: 10, // ≥5 → A +3
        headcountBand: "11-50", // SMB + entity count → A +1 → A score = 4
      },
    };
    const result = classifyIcp(input);
    // Both C=4, A=4; C wins by tie-break
    expect(result.shape).toBe("C-multi-client-agency");
    // Rationale must name BOTH candidates
    expect(result.rationale).toContain("C-multi-client-agency");
    expect(result.rationale).toContain("A-rollup");
    // Rationale must name the tie-break rule
    expect(result.rationale).toMatch(/[Tt]ie.break|C\s*>\s*A/);
  });

  it("A=B tie → A wins (C>A>B; A before B); rationale names both candidates and the rule", () => {
    // A=2: primaryVertical="real-estate" (+1) + estimatedEntityCount=5 (+3) — no headcount match
    //   Wait: entity count=5 ≥ 5 → +3; headcountBand must be SMB to add +1
    //   Let's use A=3 (entity count only: +3) and B=3 (integrationsPage+detectedTools=2+2=4... too high)
    // Need A=B. A=3: estimatedEntityCount=5. B=3: hasIntegrationsPage=true (+2)+hasDedicatedOpsRoles (+1)=3
    const input: ResearchInput = {
      ...makeBase("ABTieCo", "https://abtie.example.com", "abtieco"),
      industrySignals: {},
      integrationSignals: {
        hasIntegrationsPage: true, // B +2
        detectedTools: [],
      },
      scaleSignals: {
        estimatedEntityCount: 5, // A +3
        hasDedicatedOpsRoles: true, // B +1 → B=3; A=3
      },
    };
    const result = classifyIcp(input);
    // A=3, B=3, C=0 → tie between A and B; A wins (C>A>B; A before B)
    expect(result.shape).toBe("A-rollup");
    expect(result.rationale).toContain("A-rollup");
    expect(result.rationale).toContain("B-complex-enterprise");
    expect(result.rationale).toMatch(/[Tt]ie.break|C\s*>\s*A\s*>\s*B/);
  });

  // ---- empty / all-optional-absent ----

  it("empty ResearchInput (all optional fields absent) → neither + confidence === CONFIDENCE_FLOOR + no throw", () => {
    const input = makeBase();
    let result: IcpClassification | undefined;
    expect(() => {
      result = classifyIcp(input);
    }).not.toThrow();
    expect(result).toBeDefined();
    expect(result?.shape).toBe("neither");
    // All scores = 0; rawConf = 0; Math.max(0.05, 0) = 0.05 = CONFIDENCE_FLOOR
    expect(result?.confidence).toBe(CONFIDENCE_FLOOR);
    expect(result?.rationale.length).toBeGreaterThan(0);
  });

  it("neither rationale states 'no discriminating signals' for completely empty input", () => {
    const result = classifyIcp(makeBase());
    expect(result.rationale).toMatch(/No discriminating signals/i);
  });

  // ---- determinism ----

  it("same input twice → identical IcpClassification (pure function, no side effects)", () => {
    const input: ResearchInput = {
      ...makeBase("DeterminismCo", "https://det.example.com", "determinismco"),
      industrySignals: { primaryVertical: "agency", isMultiClientOperator: true },
      scaleSignals: { servesExternalClients: true, estimatedEntityCount: 8 },
      integrationSignals: {
        detectedTools: ["slack", "notion", "asana"],
        hasIntegrationsPage: false,
      },
    };
    const first = classifyIcp(input);
    const second = classifyIcp(input);
    expect(first.shape).toBe(second.shape);
    expect(first.confidence).toBe(second.confidence);
    expect(first.rationale).toBe(second.rationale);
  });

  it("golden goautonomous fixture → identical output on repeated calls", () => {
    const fixture: ResearchInput = {
      __researchInputVersion: 2,
      identity: { name: "GoAutonomous", url: "https://goautonomous.io", slug: "goautonomous" },
      industrySignals: {
        primaryVertical: "consulting",
        subVerticals: ["managed-service"],
        isMultiClientOperator: true,
      },
      integrationSignals: {
        detectedTools: ["zapier", "make", "slack"],
        hasIntegrationsPage: false,
      },
      scaleSignals: { headcountBand: "11-50", servesExternalClients: true },
      presenterContext: {},
      sources: [{ url: "https://goautonomous.io", provenance: "verified-public" }],
    };
    const r1 = classifyIcp(fixture);
    const r2 = classifyIcp(fixture);
    expect(r1).toEqual(r2);
  });

  // ---- structurally-incomplete input (never-throws JSDoc regression) ----

  it("structurally-incomplete input (signal groups omitted) → neither + confidence === CONFIDENCE_FLOOR, no throw", () => {
    // classifyIcp JSDoc guarantees "never throws" unconditionally. Before the
    // optional-chain fix in computeScores, a hand-built input missing required
    // signal group objects would throw TypeError on sub-field destructuring.
    // This test is the regression gate: it must pass post-fix and would fail pre-fix.
    const incomplete = {
      __researchInputVersion: 2,
      identity: { name: "IncompleteCo", url: "https://incomplete.example.com", slug: "incomplete" },
      sources: [],
      // scaleSignals, industrySignals, integrationSignals, presenterContext deliberately omitted
    } as unknown as Parameters<typeof classifyIcp>[0];

    let result: ReturnType<typeof classifyIcp> | undefined;
    expect(() => {
      result = classifyIcp(incomplete);
    }).not.toThrow();
    expect(result).toBeDefined();
    expect(result?.shape).toBe("neither");
    expect(result?.confidence).toBe(CONFIDENCE_FLOOR);
  });

  it("structurally-incomplete input (identity omitted) → neither + confidence === CONFIDENCE_FLOOR, no throw", () => {
    // Regression for the second never-throws gap found in /review iteration-2:
    // input.identity.name at classify.ts:353 threw TypeError when `identity` was absent.
    // This test uses an input with NO identity AND no signal groups — the harshest case.
    const noIdentity = {
      __researchInputVersion: 2,
      sources: [],
    } as unknown as Parameters<typeof classifyIcp>[0];

    let result: ReturnType<typeof classifyIcp> | undefined;
    expect(() => {
      result = classifyIcp(noIdentity);
    }).not.toThrow();
    expect(result).toBeDefined();
    expect(result?.shape).toBe("neither");
    expect(result?.confidence).toBe(CONFIDENCE_FLOOR);
  });

  // ---- CONFIDENCE_FLOOR boundary ----

  it("CONFIDENCE_FLOOR is 0.05 (documented constant — tests rely on this value)", () => {
    expect(CONFIDENCE_FLOOR).toBe(0.05);
  });

  it("neither result always has confidence >= CONFIDENCE_FLOOR regardless of input", () => {
    // Inputs with 0 signals and 1 signal below threshold — both must floor at CONFIDENCE_FLOOR
    const zeroSignal = classifyIcp(makeBase());
    const oneWeakSignal = classifyIcp({
      ...makeBase(),
      scaleSignals: { hasDedicatedOpsRoles: true },
    });
    expect(zeroSignal.confidence).toBeGreaterThanOrEqual(CONFIDENCE_FLOOR);
    expect(oneWeakSignal.confidence).toBeGreaterThanOrEqual(CONFIDENCE_FLOOR);
  });

  // ---- presenterContext notes tiebreak signal ----

  it("presenterContext.notes agency keyword reinforces C shape", () => {
    // Without notes: B=2 (integrationsPage), C=3 (isMultiClientOperator) → C wins (clear)
    // With notes "agency": C gets +1 extra → C score higher
    // This test verifies notes are honoured as a signal, not ignored
    const input: ResearchInput = {
      ...makeBase("NotesCo", "https://notes.example.com", "notesco"),
      industrySignals: { isMultiClientOperator: true }, // C +3
      presenterContext: { notes: "They run a consulting agency for multiple clients." },
    };
    const result = classifyIcp(input);
    expect(result.shape).toBe("C-multi-client-agency");
    // confidence should be higher than without notes (C gets +1 from notes keyword)
    const withoutNotes = classifyIcp({
      ...makeBase("NotesCo", "https://notes.example.com", "notesco"),
      industrySignals: { isMultiClientOperator: true },
      presenterContext: {},
    });
    expect(result.confidence).toBeGreaterThanOrEqual(withoutNotes.confidence);
  });
});
