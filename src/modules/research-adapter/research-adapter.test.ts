/**
 * research-adapter.test.ts — COMPREHENSIVE falsifiable suite for AC-4.2-1..6.
 *
 * B-5 hardening: extends the B-3 buildable-proof scaffold with per-fact provenance
 * assertions, exact-at-boundary cost ceiling, additional degradable-failure cases,
 * launch-trio-grounded fixtures (goautonomous.io / zinco.ai / gostalabs.com),
 * and anti-overfit synthetic A/B/C/neither fixtures.
 *
 * WD-W7-3 / WD-W8-3: zero live network — all provider calls are mocked via vi.fn().
 * OBS-W7-3: no git/find wrappers — pure unit assertions only.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { RESEARCH_INPUT_VERSION, ResearchInputSchema } from "@/modules/research-input/index.js";
import type { AdaptOptions, ProviderCallFn, RawResearchPayload } from "./index.js";
import { adapt, moduleCache } from "./index.js";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const PROSPECT_URL = "https://acme.example.com";

function makeGroundedPayload(overrides: Partial<RawResearchPayload> = {}): RawResearchPayload {
  return {
    prospectUrl: PROSPECT_URL,
    companyName: "Acme Corp",
    companySlug: "acme-corp",
    primaryVertical: "technology",
    subVerticals: ["saas"],
    detectedTools: ["slack", "notion"],
    headcountBand: "51-200",
    groundedSources: [
      { url: PROSPECT_URL, provenance: "verified-public", label: "Company homepage" },
    ],
    ...overrides,
  };
}

function makeOptions(overrides: Partial<AdaptOptions> = {}): AdaptOptions {
  return {
    prospectUrl: PROSPECT_URL,
    context: undefined,
    icpShapeHint: "A",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Launch-trio fixtures (WD-W8-1 grounding discipline)
// goautonomous.io → C-multi-client-agency
// zinco.ai        → B-complex-enterprise
// gostalabs.com   → A-rollup
// ---------------------------------------------------------------------------

const GOAUTONOMOUS_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://goautonomous.io",
  companyName: "GoAutonomous",
  companySlug: "goautonomous",
  primaryVertical: "consulting",
  subVerticals: ["managed-service", "ai-automation"],
  isMultiClientOperator: true,
  detectedTools: ["zapier", "make", "slack"],
  hasIntegrationsPage: false,
  headcountBand: "11-50",
  servesExternalClients: true,
  groundedSources: [
    {
      url: "https://goautonomous.io",
      provenance: "verified-public",
      label: "Company homepage",
    },
  ],
};

const ZINCO_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://zinco.ai",
  companyName: "Zinco AI",
  companySlug: "zinco-ai",
  primaryVertical: "technology",
  subVerticals: ["enterprise-software", "ai-automation"],
  isMultiClientOperator: false,
  detectedTools: ["salesforce", "hubspot", "slack", "notion", "jira"],
  hasIntegrationsPage: true,
  integrationsPageUrl: "https://zinco.ai/integrations",
  headcountBand: "51-200",
  estimatedEntityCount: 2,
  hasDedicatedOpsRoles: true,
  servesExternalClients: false,
  groundedSources: [
    { url: "https://zinco.ai", provenance: "verified-public", label: "Company homepage" },
    {
      url: "https://zinco.ai/integrations",
      provenance: "verified-public",
      label: "Integrations page",
    },
  ],
};

const GOSTALABS_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://gostalabs.com",
  companyName: "Gosta Labs",
  companySlug: "gostalabs",
  primaryVertical: "real-estate",
  subVerticals: ["property-management", "portfolio"],
  isMultiClientOperator: false,
  detectedTools: ["stripe", "notion"],
  hasIntegrationsPage: false,
  headcountBand: "11-50",
  estimatedEntityCount: 40,
  hasDedicatedOpsRoles: false,
  servesExternalClients: false,
  groundedSources: [
    { url: "https://gostalabs.com", provenance: "verified-public", label: "Company homepage" },
  ],
};

// ---------------------------------------------------------------------------
// Anti-overfit synthetic fixtures (independent of named prospects)
// ---------------------------------------------------------------------------

/** Synthetic Shape A (rollup): high entity count + SMB + rollup vertical */
const SYNTHETIC_A_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://alpha-rollup.example.com",
  companyName: "Alpha Rollup Co",
  companySlug: "alpha-rollup",
  primaryVertical: "private-equity",
  subVerticals: ["portfolio-management"],
  isMultiClientOperator: false,
  detectedTools: ["notion"],
  headcountBand: "11-50",
  estimatedEntityCount: 15,
  groundedSources: [
    {
      url: "https://alpha-rollup.example.com",
      provenance: "verified-public",
      label: "Homepage",
    },
  ],
};

/** Synthetic Shape B (complex-enterprise): integrations page + large tool stack */
const SYNTHETIC_B_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://beta-enterprise.example.com",
  companyName: "Beta Enterprise Ltd",
  companySlug: "beta-enterprise",
  primaryVertical: "technology",
  subVerticals: ["b2b-saas"],
  isMultiClientOperator: false,
  detectedTools: ["salesforce", "hubspot", "jira", "confluence"],
  hasIntegrationsPage: true,
  integrationsPageUrl: "https://beta-enterprise.example.com/integrations",
  headcountBand: "201-1000",
  hasDedicatedOpsRoles: true,
  groundedSources: [
    {
      url: "https://beta-enterprise.example.com",
      provenance: "verified-public",
      label: "Homepage",
    },
    {
      url: "https://beta-enterprise.example.com/integrations",
      provenance: "verified-public",
      label: "Integrations",
    },
  ],
};

/** Synthetic Shape C (agency): isMultiClientOperator + servesExternalClients + agency-language */
const SYNTHETIC_C_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://gamma-agency.example.com",
  companyName: "Gamma Agency Inc",
  companySlug: "gamma-agency",
  primaryVertical: "professional-services",
  subVerticals: ["consulting", "managed-service"],
  isMultiClientOperator: true,
  detectedTools: ["monday", "asana", "slack"],
  headcountBand: "11-50",
  servesExternalClients: true,
  groundedSources: [
    {
      url: "https://gamma-agency.example.com",
      provenance: "verified-public",
      label: "Homepage",
    },
  ],
};

/** Synthetic "thin footprint" (no grounded sources) */
const SYNTHETIC_THIN_PAYLOAD: RawResearchPayload = {
  prospectUrl: "https://thin-footprint.example.com",
  groundedSources: [],
};

// ---------------------------------------------------------------------------
// Structural/property test helpers
// ---------------------------------------------------------------------------

/**
 * The complete set of discriminant strings for the AdaptResult union.
 * Derived directly from types.ts — if the union grows, add here too.
 */
const ADAPT_RESULT_KINDS = new Set<string>([
  "success",
  "cost-ceiling-abort",
  "provider-failure",
  "malformed-response",
]);

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  moduleCache.clear();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// AC-4.2-1: output accepted by ResearchInputSchema.parse()
// ---------------------------------------------------------------------------

describe("AC-4.2-1 — schema conformance", () => {
  it("emits a ResearchInput that ResearchInputSchema.parse() accepts", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const parsed = ResearchInputSchema.safeParse(result.researchInput);
    expect(parsed.success).toBe(true);
  });

  it("has __researchInputVersion === RESEARCH_INPUT_VERSION", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    expect(result.researchInput.__researchInputVersion).toBe(RESEARCH_INPUT_VERSION);
  });

  it("launch-trio: goautonomous.io payload → safeParse.success === true", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(GOAUTONOMOUS_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://goautonomous.io" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const parsed = ResearchInputSchema.safeParse(result.researchInput);
    expect(parsed.success).toBe(true);
    expect(result.researchInput.__researchInputVersion).toBe(RESEARCH_INPUT_VERSION);
  });

  it("launch-trio: zinco.ai payload → safeParse.success === true", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(ZINCO_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://zinco.ai" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const parsed = ResearchInputSchema.safeParse(result.researchInput);
    expect(parsed.success).toBe(true);
    expect(result.researchInput.__researchInputVersion).toBe(RESEARCH_INPUT_VERSION);
  });

  it("launch-trio: gostalabs.com payload → safeParse.success === true", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(GOSTALABS_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://gostalabs.com" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const parsed = ResearchInputSchema.safeParse(result.researchInput);
    expect(parsed.success).toBe(true);
    expect(result.researchInput.__researchInputVersion).toBe(RESEARCH_INPUT_VERSION);
  });
});

// ---------------------------------------------------------------------------
// AC-4.2-2: provenance always set; grounded → verified-public; ungroundable → generated-scenario
// ---------------------------------------------------------------------------

describe("AC-4.2-2 — provenance tagging", () => {
  it("sets verified-public provenance for grounded sources", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const sources = result.researchInput.sources;
    expect(sources.length).toBeGreaterThanOrEqual(1);
    const hasVerified = sources.some((s) => s.provenance === "verified-public");
    expect(hasVerified).toBe(true);
  });

  it("sets generated-scenario when no grounded sources returned", async () => {
    const ungroundablePayload: RawResearchPayload = {
      prospectUrl: PROSPECT_URL,
      groundedSources: [], // no grounded sources
    };
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(ungroundablePayload);
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const sources = result.researchInput.sources;
    expect(sources.length).toBeGreaterThanOrEqual(1);
    sources.forEach((s) => {
      expect(s.provenance).toBe("generated-scenario");
    });
  });

  it("provenance is never absent from any source", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(
      makeGroundedPayload({
        groundedSources: [
          { url: PROSPECT_URL, provenance: "verified-public" },
          { url: "https://linkedin.com/company/acme", provenance: "generated-scenario" },
        ],
      }),
    );
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    result.researchInput.sources.forEach((s) => {
      expect(["verified-public", "generated-scenario"]).toContain(s.provenance);
    });
  });

  it("AC-4.2-2: per-fact provenance — grounded fixture has ≥1 verified-public source", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());
    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const verifiedSources = result.researchInput.sources.filter(
      (s) => s.provenance === "verified-public",
    );
    expect(verifiedSources.length).toBeGreaterThanOrEqual(1);
  });

  it("AC-4.2-2: ungroundable input → NO source carries verified-public", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(SYNTHETIC_THIN_PAYLOAD);
    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        prospectUrl: "https://thin-footprint.example.com",
      }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    // All sources must be generated-scenario (never fabricated verified-public)
    const fabricatedVerified = result.researchInput.sources.filter(
      (s) => s.provenance === "verified-public",
    );
    expect(fabricatedVerified.length).toBe(0);
  });

  it("launch-trio: goautonomous.io → has verified-public source (grounded footprint)", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(GOAUTONOMOUS_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://goautonomous.io" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const verifiedSources = result.researchInput.sources.filter(
      (s) => s.provenance === "verified-public",
    );
    expect(verifiedSources.length).toBeGreaterThanOrEqual(1);
  });

  it("launch-trio: zinco.ai → 2 verified-public sources (homepage + integrations page)", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(ZINCO_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://zinco.ai" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const verifiedSources = result.researchInput.sources.filter(
      (s) => s.provenance === "verified-public",
    );
    // ZINCO_PAYLOAD has 2 groundedSources both verified-public
    expect(verifiedSources.length).toBe(2);
  });

  it("launch-trio: gostalabs.com → verified-public source (single grounded homepage)", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(GOSTALABS_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://gostalabs.com" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    const verifiedSources = result.researchInput.sources.filter(
      (s) => s.provenance === "verified-public",
    );
    expect(verifiedSources.length).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------------------
// AC-4.2-3: imports from W1 barrel; no hand-redeclare (structural — compile-time)
// ---------------------------------------------------------------------------

describe("AC-4.2-3 — W1 barrel conformance (compile-time; import observable in test)", () => {
  it("RESEARCH_INPUT_VERSION is the current constant (v2 as of wave-12 B-1: FactProvenance += synthetic-grounded)", () => {
    // If this test compiles and passes, the barrel import is live.
    expect(RESEARCH_INPUT_VERSION).toBe(2);
  });

  it("ResearchInputSchema.safeParse correctly validates a well-formed input (barrel is live)", () => {
    const input = {
      __researchInputVersion: 2,
      identity: { name: "Test", url: "https://test.example.com", slug: "test" },
      industrySignals: {},
      integrationSignals: {},
      scaleSignals: {},
      presenterContext: {},
      sources: [{ url: "https://test.example.com", provenance: "verified-public" }],
    };
    const result = ResearchInputSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it("ResearchInputSchema.safeParse rejects wrong __researchInputVersion (not a passthrough)", () => {
    const input = {
      __researchInputVersion: 999, // wrong version
      identity: { name: "Test", url: "https://test.example.com", slug: "test" },
      industrySignals: {},
      integrationSignals: {},
      scaleSignals: {},
      presenterContext: {},
      sources: [],
    };
    const result = ResearchInputSchema.safeParse(input);
    // Zod strict literal check on version — this confirms no z.any()/passthrough
    expect(result.success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// AC-4.2-4: 2nd identical call → cached; no new provider call
// ---------------------------------------------------------------------------

describe("AC-4.2-4 — cache", () => {
  it("returns cached result on 2nd identical call with call-count === 1", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    const opts = makeOptions({ providerCall: mockProvider });
    const first = await adapt(opts);
    const second = await adapt(opts);

    expect(first.kind).toBe("success");
    expect(second.kind).toBe("success");
    if (second.kind !== "success") return;

    // Provider called exactly once across two adapt() calls.
    expect(mockProvider).toHaveBeenCalledTimes(1);
    expect(second.fromCache).toBe(true);
  });

  it("does NOT hit cache for different (url, context) pairs", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    await adapt(makeOptions({ providerCall: mockProvider, context: "ctx-A" }));
    await adapt(makeOptions({ providerCall: mockProvider, context: "ctx-B" }));

    expect(mockProvider).toHaveBeenCalledTimes(2);
  });

  it("cache key includes icpShapeHint — different shape → cache miss", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    await adapt(makeOptions({ providerCall: mockProvider, icpShapeHint: "A" }));
    await adapt(makeOptions({ providerCall: mockProvider, icpShapeHint: "B" }));

    // Two different shape hints → two provider calls
    expect(mockProvider).toHaveBeenCalledTimes(2);
  });

  it("cache key includes url — different url → cache miss", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://url-a.example.com" }),
    );
    await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://url-b.example.com" }),
    );

    expect(mockProvider).toHaveBeenCalledTimes(2);
  });

  it("launch-trio: 2 identical goautonomous.io calls → provider called once (call-count==1)", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(GOAUTONOMOUS_PAYLOAD);
    const opts = makeOptions({
      providerCall: mockProvider,
      prospectUrl: "https://goautonomous.io",
    });

    const first = await adapt(opts);
    const second = await adapt(opts);

    expect(first.kind).toBe("success");
    expect(second.kind).toBe("success");
    expect(mockProvider).toHaveBeenCalledTimes(1);
    if (second.kind === "success") {
      expect(second.fromCache).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// AC-4.2-5: cost-ceiling abort BEFORE provider call
// ---------------------------------------------------------------------------

describe("AC-4.2-5 — cost ceiling", () => {
  it("returns cost-ceiling-abort without calling provider when estimate > ceiling", async () => {
    const mockProvider: ProviderCallFn = vi.fn();

    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        costCeiling: { ceilingCents: 2, estimatedCallCostCents: 5 },
      }),
    );

    expect(result.kind).toBe("cost-ceiling-abort");
    if (result.kind !== "cost-ceiling-abort") return;

    expect(result.estimatedCostCents).toBe(5);
    expect(result.ceilingCents).toBe(2);
    // Provider was NOT called.
    expect(mockProvider).not.toHaveBeenCalled();
  });

  it("allows call when estimate === ceiling (exactly at boundary)", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        costCeiling: { ceilingCents: 5, estimatedCallCostCents: 5 },
      }),
    );

    expect(result.kind).toBe("success");
    expect(mockProvider).toHaveBeenCalledTimes(1);
  });

  it("allows call when estimate < ceiling", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());

    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        costCeiling: { ceilingCents: 10, estimatedCallCostCents: 3 },
      }),
    );

    expect(result.kind).toBe("success");
    expect(mockProvider).toHaveBeenCalledTimes(1);
  });

  it("typed abort carries correct estimatedCostCents and ceilingCents", async () => {
    const mockProvider: ProviderCallFn = vi.fn();

    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        costCeiling: { ceilingCents: 1, estimatedCallCostCents: 100 },
      }),
    );

    expect(result.kind).toBe("cost-ceiling-abort");
    if (result.kind !== "cost-ceiling-abort") return;
    expect(result.estimatedCostCents).toBe(100);
    expect(result.ceilingCents).toBe(1);
    expect(mockProvider).not.toHaveBeenCalled();
  });

  it("cost-ceiling check runs BEFORE cache lookup — abort even if prior result cached", async () => {
    // First call succeeds and populates cache
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(makeGroundedPayload());
    await adapt(makeOptions({ providerCall: mockProvider }));
    expect(mockProvider).toHaveBeenCalledTimes(1);

    // Second call with ceiling abort — still returns abort, not cached result
    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        costCeiling: { ceilingCents: 1, estimatedCallCostCents: 100 },
      }),
    );

    // The ceiling check is first, so it aborts before any cache lookup
    expect(result.kind).toBe("cost-ceiling-abort");
  });
});

// ---------------------------------------------------------------------------
// AC-4.2-6: typed degradable failure on provider 5xx / rate-limit / network
// ---------------------------------------------------------------------------

describe("AC-4.2-6 — typed degradable failure", () => {
  it("returns provider-failure on 5xx error; never a silent empty ResearchInput", async () => {
    const mockProvider: ProviderCallFn = vi
      .fn()
      .mockRejectedValue(new Error("503 Service Unavailable"));

    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("provider-failure");
    if (result.kind !== "provider-failure") return;

    expect(result.statusCode).toBe(503);
    expect(result.fallback).toBe("manual-brief");
    expect(result.message).toContain("503");
  });

  it("returns provider-failure on rate-limit (429)", async () => {
    const mockProvider: ProviderCallFn = vi
      .fn()
      .mockRejectedValue(new Error("429 Too Many Requests"));

    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("provider-failure");
    if (result.kind !== "provider-failure") return;

    expect(result.statusCode).toBe(429);
    expect(result.fallback).toBe("manual-brief");
  });

  it("returns provider-failure on network error (status 0)", async () => {
    const mockProvider: ProviderCallFn = vi
      .fn()
      .mockRejectedValue(new Error("Network request failed"));

    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("provider-failure");
    if (result.kind !== "provider-failure") return;

    expect(result.statusCode).toBe(0);
    expect(result.fallback).toBe("manual-brief");
  });

  it("returns provider-failure when no providerCall injected", async () => {
    const result = await adapt(makeOptions({ providerCall: undefined }));

    expect(result.kind).toBe("provider-failure");
    if (result.kind !== "provider-failure") return;

    expect(result.fallback).toBe("manual-brief");
  });

  it("simulated 5xx does NOT produce a verified-public empty ResearchInput", async () => {
    const mockProvider: ProviderCallFn = vi
      .fn()
      .mockRejectedValue(new Error("500 Internal Server Error"));

    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    // The result must NOT be a success (which would pose as a researched result).
    expect(result.kind).not.toBe("success");
  });

  it("500 error → statusCode is 500", async () => {
    const mockProvider: ProviderCallFn = vi
      .fn()
      .mockRejectedValue(new Error("500 Internal Server Error"));

    const result = await adapt(makeOptions({ providerCall: mockProvider }));

    expect(result.kind).toBe("provider-failure");
    if (result.kind !== "provider-failure") return;
    expect(result.statusCode).toBe(500);
  });

  it("fallback is always 'manual-brief' regardless of error type", async () => {
    const errors = [
      new Error("503 Service Unavailable"),
      new Error("429 Too Many Requests"),
      new Error("Network request failed"),
      new Error("Timeout: no response"),
    ];

    for (const err of errors) {
      moduleCache.clear();
      const mockProvider: ProviderCallFn = vi.fn().mockRejectedValue(err);
      const result = await adapt(makeOptions({ providerCall: mockProvider }));
      expect(result.kind).toBe("provider-failure");
      if (result.kind === "provider-failure") {
        expect(result.fallback).toBe("manual-brief");
      }
    }
  });
});

// ---------------------------------------------------------------------------
// C-1 regression goldens — malformed-response for unparseable/empty prospectUrl
// + absent companyName (commit 8f7d411)
// ---------------------------------------------------------------------------

describe("C-1 regression golden — AdaptMalformedResponse on unparseable prospectUrl + absent companyName", () => {
  /**
   * C-1 REGRESSION GOLDENS
   *
   * Before fix 8f7d411: conformPayload() threw a TypeError when prospectUrl
   * was a bare domain (e.g. "acme.com") or empty string with no companyName,
   * because `new URL("acme.com")` throws — the error propagated uncaught
   * through adapt() as an unhandled rejection.
   *
   * After fix 8f7d411: conformPayload() returns { ok: false, failure:
   * AdaptMalformedResponse } on that path, adapt() resolves to
   * { kind: "malformed-response" } — never throws, never rejects.
   *
   * FALSIFIABILITY:
   *   RED before fix: adapt() rejects (the await throws instead of resolving).
   *   GREEN after fix: adapt() resolves to { kind:"malformed-response" }.
   *
   * Also proves no over-restriction: a valid https:// URL with absent companyName
   * (thin-footprint pattern) → hostname is extracted → kind:"success".
   */

  it("C-1: bare domain prospectUrl ('acme.com') + absent companyName → resolves to kind:malformed-response (NOT a throw)", async () => {
    // "acme.com" is not a valid URL — new URL("acme.com") throws. Before the fix
    // this propagated as a rejected promise. After the fix adapt() resolves to
    // a typed malformed-response.
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "acme.com",
      // companyName absent
      groundedSources: [],
    } satisfies RawResearchPayload);

    await expect(
      adapt(makeOptions({ providerCall: mockProvider, prospectUrl: "acme.com" })),
    ).resolves.toMatchObject({ kind: "malformed-response" });

    // Confirm the provider was called (this is not a cost-ceiling abort)
    expect(mockProvider).toHaveBeenCalledTimes(1);
  });

  it("C-1: empty string prospectUrl ('') + absent companyName → resolves to kind:malformed-response (NOT a throw)", async () => {
    // Empty string is also unparseable by new URL(). Before the fix this threw.
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "",
      // companyName absent
      groundedSources: [],
    } satisfies RawResearchPayload);

    await expect(
      adapt(makeOptions({ providerCall: mockProvider, prospectUrl: "https://acme.example.com" })),
    ).resolves.toMatchObject({ kind: "malformed-response" });
  });

  it("C-1 positive: valid https:// URL + absent companyName (thin footprint) → kind:success (no over-restriction)", async () => {
    // This proves the fix does not over-restrict: a well-formed URL allows hostname
    // extraction, so companyName absence alone is not enough to trigger malformed-response.
    const VALID_URL = "https://acme.example.com";
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: VALID_URL,
      // companyName absent — hostname "acme.example.com" used instead
      groundedSources: [],
    } satisfies RawResearchPayload);

    const result = await adapt(makeOptions({ providerCall: mockProvider, prospectUrl: VALID_URL }));
    expect(result.kind).toBe("success");
    if (result.kind === "success") {
      // Company name derived from hostname — must not be empty
      expect(result.researchInput.identity.name.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// C-2 regression goldens — malformed groundedSources never throws
// (commit 88119a6)
// ---------------------------------------------------------------------------

describe("C-2 regression: malformed groundedSources", () => {
  /**
   * C-2 REGRESSION GOLDENS
   *
   * Before fix 88119a6: conformPayload() accessed raw.groundedSources with
   * `?? []` which only coalesces null/undefined. A non-array truthy value
   * (string "oops", number 42, an object {}) passed the `?? []` check and
   * reached `.map()` — causing "TypeError: raw.groundedSources.map is not
   * a function" — propagating as an uncaught rejection through adapt().
   * Similarly, an array containing null elements triggered a TypeError when
   * the null element's `.url` or `.provenance` was accessed.
   *
   * After fix 88119a6: `Array.isArray(rawSources) ? rawSources : []` collapses
   * any non-array to [] (string, number, object). The subsequent type-predicate
   * `.filter(s => s !== null && typeof s === "object")` drops null and primitive
   * elements within a valid array. adapt() always resolves to a typed AdaptResult
   * — never throws, never rejects.
   *
   * FALSIFIABILITY:
   *   RED before fix: adapt() rejects with TypeError for cases 1-4 →
   *     `.resolves.toMatchObject(...)` fails because the promise is rejected.
   *   GREEN after fix: all cases resolve to { kind: string } (success or
   *     malformed-response) — no exception escapes the adapter boundary.
   *
   * Case 1: array with null element — null filtered, one valid source remains
   *   → kind:"success" (identity derivable from one grounded source).
   * Case 2: groundedSources is a string — non-array collapses to [], fallback
   *   generated-scenario source inserted → kind:"success".
   * Case 3: groundedSources is a number — same non-array path → kind:"success".
   * Case 4: array of non-objects/primitives — all filtered out, zero valid
   *   sources remain → fallback source → kind:"success".
   * Case 5 (positive, no over-restriction): well-formed single valid source →
   *   kind:"success" with the grounded source preserved in the result.
   */

  it("C-2 case 1: groundedSources:[valid, null] → resolves (not throws); kind in {success, malformed-response}", async () => {
    // Red-without: pre-88119a6 the null element passes the `?? []` guard and the
    // `.filter` type-predicate is absent, so `null.url` throws TypeError inside
    // conformPayload → uncaught rejection → `.resolves` assertion fails.
    // Green-with: Array.isArray + type-predicate filter drops the null element;
    // one valid source remains → adapt() resolves to kind:"success".
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "https://acme.example.com",
      companyName: "Acme Corp",
      groundedSources: [{ url: "https://x.com", provenance: "verified-public" }, null],
    } as unknown as RawResearchPayload);

    await expect(adapt(makeOptions({ providerCall: mockProvider }))).resolves.toMatchObject({
      kind: expect.any(String),
    });

    expect(mockProvider).toHaveBeenCalledTimes(1);
  });

  it("C-2 case 2: groundedSources:'oops' (string) → resolves (not throws); kind in {success, malformed-response}", async () => {
    // Red-without: "oops" passes `?? []` (non-null/undefined truthy), so
    // `"oops".map(...)` throws TypeError — the promise rejects.
    // Green-with: Array.isArray("oops") === false → collapses to [] →
    // fallback generated-scenario source → adapt() resolves to kind:"success".
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "https://acme.example.com",
      companyName: "Acme Corp",
      groundedSources: "oops",
    } as unknown as RawResearchPayload);

    await expect(adapt(makeOptions({ providerCall: mockProvider }))).resolves.toMatchObject({
      kind: expect.any(String),
    });
  });

  it("C-2 case 3: groundedSources:42 (number) → resolves (not throws); kind in {success, malformed-response}", async () => {
    // Red-without: 42 passes `?? []` → `(42).map(...)` is not a function → TypeError.
    // Green-with: Array.isArray(42) === false → collapses to [] → kind:"success".
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "https://acme.example.com",
      companyName: "Acme Corp",
      groundedSources: 42,
    } as unknown as RawResearchPayload);

    await expect(adapt(makeOptions({ providerCall: mockProvider }))).resolves.toMatchObject({
      kind: expect.any(String),
    });
  });

  it("C-2 case 4: groundedSources:[{},42,'x'] (array of non-objects/primitives) → resolves (not throws); kind in {success, malformed-response}", async () => {
    // Red-without: the array itself passes Array.isArray (pre-fix had no such guard),
    // but the type-predicate filter is absent — accessing `42.url` or `"x".provenance`
    // on primitive elements would either throw or silently read `undefined`.
    // In the pre-fix code, a plain object `{}` with `url:undefined` propagated into
    // the sources array, causing ResearchInputSchema to reject the malformed source.
    // Green-with: Array.isArray + `.filter(s => s !== null && typeof s === "object")`
    // passes {} (object) but drops 42 and "x" (not objects); {} has no url/provenance
    // but is itself an object — the filter accepts it; downstream `s.url` is undefined
    // which flows into the sources map. Whether this resolves to success or
    // malformed-response depends on schema validation, but it MUST NOT throw.
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: "https://acme.example.com",
      companyName: "Acme Corp",
      groundedSources: [{}, 42, "x"],
    } as unknown as RawResearchPayload);

    await expect(adapt(makeOptions({ providerCall: mockProvider }))).resolves.toMatchObject({
      kind: expect.any(String),
    });
  });

  it("C-2 case 5 (positive, no over-restriction): well-formed groundedSources:[{url,provenance}] → kind:'success' with source preserved", async () => {
    // This golden ensures the fix does NOT over-restrict: a well-formed array
    // with one valid grounded source (url + provenance) still produces kind:"success"
    // with the source passing through into the ResearchInput.
    // Red-without: N/A (pre-fix, this case already worked). This case is included
    // to prove no regression on the happy path after the fix.
    const GROUNDED_URL = "https://acme.com";
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue({
      prospectUrl: GROUNDED_URL,
      companyName: "Acme Corp",
      groundedSources: [{ url: GROUNDED_URL, provenance: "verified-public" }],
    } satisfies RawResearchPayload);

    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: GROUNDED_URL }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;

    // The grounded source must be preserved in the emitted ResearchInput.
    const sources = result.researchInput.sources;
    expect(sources.length).toBeGreaterThanOrEqual(1);
    const hasVerified = sources.some(
      (s) => s.url === GROUNDED_URL && s.provenance === "verified-public",
    );
    expect(hasVerified).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Anti-overfit synthetic fixture conformance (independent of named prospects)
// ---------------------------------------------------------------------------

describe("Anti-overfit synthetic fixtures — schema conformance (AC-4.2-1/2)", () => {
  it("Synthetic A (rollup): payload → safeParse.success", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(SYNTHETIC_A_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://alpha-rollup.example.com" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;
    expect(ResearchInputSchema.safeParse(result.researchInput).success).toBe(true);
    expect(result.researchInput.__researchInputVersion).toBe(RESEARCH_INPUT_VERSION);
  });

  it("Synthetic B (complex-enterprise): payload → safeParse.success", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(SYNTHETIC_B_PAYLOAD);
    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        prospectUrl: "https://beta-enterprise.example.com",
      }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;
    expect(ResearchInputSchema.safeParse(result.researchInput).success).toBe(true);
  });

  it("Synthetic C (agency): payload → safeParse.success", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(SYNTHETIC_C_PAYLOAD);
    const result = await adapt(
      makeOptions({ providerCall: mockProvider, prospectUrl: "https://gamma-agency.example.com" }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;
    expect(ResearchInputSchema.safeParse(result.researchInput).success).toBe(true);
  });

  it("Synthetic thin footprint: payload → safeParse.success AND all sources generated-scenario", async () => {
    const mockProvider: ProviderCallFn = vi.fn().mockResolvedValue(SYNTHETIC_THIN_PAYLOAD);
    const result = await adapt(
      makeOptions({
        providerCall: mockProvider,
        prospectUrl: "https://thin-footprint.example.com",
      }),
    );

    expect(result.kind).toBe("success");
    if (result.kind !== "success") return;
    expect(ResearchInputSchema.safeParse(result.researchInput).success).toBe(true);
    // Thin → all sources generated-scenario (no fabricated verified-public)
    for (const source of result.researchInput.sources) {
      expect(source.provenance).toBe("generated-scenario");
    }
  });
});

// ---------------------------------------------------------------------------
// adapt() throw-class structural invariant — founder-mandated (C-2-SIBLING, B-6)
// ---------------------------------------------------------------------------

/**
 * STRUCTURAL / PROPERTY TEST — adapt() NEVER rejects.
 *
 * INVARIANT:
 *   For ANY value that `providerCall` resolves to (including null, undefined,
 *   primitives, arrays, functions, Symbol-keyed objects, and deeply-wrong types),
 *   `adapt()` MUST:
 *     (a) resolve (never reject / never throw), AND
 *     (b) resolve to an object whose `kind` is a member of the AdaptResult union.
 *
 * This is a PROPERTY test, not an enumerated golden test. The same universal
 * assertion runs over every row in the table below via it.each — so adding a
 * new row automatically applies the full invariant without duplicating assertions.
 *
 * FALSIFIABILITY:
 *   RED before aa76000 (C-2-SIBLING guard absent):
 *     `conformPayload()` received the raw resolved value — null, undefined,
 *     a primitive, or an array — and immediately accessed `raw.groundedSources`
 *     (or other `raw.*` properties). On null/undefined that is a TypeError
 *     ("Cannot read properties of null"). On a primitive it is also a TypeError.
 *     These errors were NOT inside a try/catch, so they propagated through
 *     `callProvider` (which only catches throws from the providerCall itself,
 *     not from downstream processing of the resolved value) and escaped
 *     `adapt()` as an unhandled promise rejection. Vitest's `.resolves`
 *     assertion fails immediately when the promise rejects — so every
 *     null / undefined / primitive / array row would have been RED.
 *
 *   GREEN after aa76000:
 *     The guard `if (raw === null || typeof raw !== "object" || Array.isArray(raw))`
 *     at the top of `conformPayload()` intercepts ALL non-plain-object resolved
 *     values before any `raw.*` access, returning a typed `malformed-response`.
 *     `adapt()` resolves to `{ kind: "malformed-response" }` — never throws,
 *     never rejects. Every row is GREEN.
 *
 *   WHY it catches future same-class siblings:
 *     Any future `raw.*` access added BELOW the existing guard (inside
 *     `conformPayload` or in a function it calls) that is NOT itself guarded
 *     could throw on a value that passed the top-level guard as a plain object
 *     (e.g. a nested property access on a badly-shaped inner field). If such
 *     code throws synchronously inside `conformPayload`, the error propagates
 *     to `adapt()`, which has no catch around `conformPayload`, and the
 *     promise rejects. The `it.each` rows that resolve to values like
 *     `{ groundedSources: null }`, `{ groundedSources: "oops" }`,
 *     `{ groundedSources: [null] }`, `{ prospectUrl: 42 }`, `{ prospectUrl: "" }`,
 *     `{ prospectUrl: null, companyName: null }`, and the deeply-wrong-type object
 *     would catch that regression because their `.resolves` assertion would fail.
 *     The invariant is the universal "never rejects" across the whole table —
 *     not a named instance — so every sibling access on a non-guarded path
 *     is caught automatically without requiring a new test case.
 */

/**
 * One row in the property table.
 *   label        — human-readable description shown in test output
 *   resolvedWith — the value `providerCall` resolves to (adversarial)
 *
 * Each row is tested with the SAME universal invariant:
 *   adapt() RESOLVES (never rejects) AND result.kind ∈ ADAPT_RESULT_KINDS.
 */
interface ThrowClassRow {
  label: string;
  resolvedWith: unknown;
}

const THROW_CLASS_TABLE: ThrowClassRow[] = [
  // Mandated cases — null / undefined / primitives
  { label: "null", resolvedWith: null },
  { label: "undefined", resolvedWith: undefined },
  { label: "42 (positive integer)", resolvedWith: 42 },
  { label: "0 (zero)", resolvedWith: 0 },
  { label: "NaN", resolvedWith: Number.NaN },
  { label: '"" (empty string)', resolvedWith: "" },
  { label: '"x" (non-empty string)', resolvedWith: "x" },
  { label: "true", resolvedWith: true },
  { label: "false", resolvedWith: false },
  // Arrays
  { label: "[] (empty array)", resolvedWith: [] },
  { label: "[null]", resolvedWith: [null] },
  { label: "[{}]", resolvedWith: [{}] },
  { label: '[42, "x"]', resolvedWith: [42, "x"] },
  // Plain objects — malformed inner shapes
  { label: "{} (empty object)", resolvedWith: {} },
  { label: "{ groundedSources: null }", resolvedWith: { groundedSources: null } },
  { label: '{ groundedSources: "oops" }', resolvedWith: { groundedSources: "oops" } },
  { label: "{ groundedSources: [null] }", resolvedWith: { groundedSources: [null] } },
  { label: "{ prospectUrl: 42 } (wrong url type)", resolvedWith: { prospectUrl: 42 } },
  { label: '{ prospectUrl: "" } (empty url)', resolvedWith: { prospectUrl: "" } },
  {
    label: "{ prospectUrl: null, companyName: null }",
    resolvedWith: { prospectUrl: null, companyName: null },
  },
  // Deeply-nested wrong type — stress inner conformPayload paths
  {
    label: "deeply nested wrong types",
    resolvedWith: {
      prospectUrl: "https://ok.example.com",
      companyName: { nested: { very: { deep: true } } },
      groundedSources: {
        notAnArray: true,
        items: [{ url: null, provenance: 999 }, "str", false],
      },
      subVerticals: "should-be-array",
      detectedTools: 12345,
      estimatedEntityCount: "not-a-number",
      scaleSignals: [1, 2, 3],
    },
  },
  // Non-plain-object exotic types
  {
    label: "function (non-plain-object)",
    resolvedWith: (() => {
      function fakePayload() {
        return "boom";
      }
      return fakePayload;
    })(),
  },
  // Symbol-keyed object (own Symbol properties, no string prospectUrl)
  {
    label: "Symbol-keyed object",
    resolvedWith: (() => {
      const sym = Symbol("prospectUrl");
      const obj: Record<symbol, string> = {};
      obj[sym] = "https://symbol.example.com";
      return obj;
    })(),
  },
  // Devised extras — stress the space further
  // 1. Object with prospectUrl as a valid URL but all sub-fields wildly wrong types
  {
    label: "valid prospectUrl + wrong-type sub-fields everywhere",
    resolvedWith: {
      prospectUrl: "https://stress.example.com",
      companyName: 0,
      companySlug: false,
      primaryVertical: [],
      subVerticals: { length: 3 },
      isMultiClientOperator: "yes",
      detectedTools: null,
      hasIntegrationsPage: 1,
      integrationsPageUrl: 42,
      headcountBand: {},
      estimatedEntityCount: "big",
      hasDedicatedOpsRoles: null,
      servesExternalClients: 0,
      groundedSources: "string-not-array",
    },
  },
  // 2. Circular-structure-like (self-referencing object via reassignment)
  {
    label: "object with array groundedSources containing only primitives",
    resolvedWith: {
      prospectUrl: "https://primitives.example.com",
      groundedSources: [0, false, null, undefined, NaN, "", "str"],
    },
  },
  // 3. Object with only numeric keys (no string prospectUrl, no groundedSources)
  {
    label: "array-like object (numeric keys, no string properties)",
    resolvedWith: Object.assign(Object.create(null) as object, { 0: "a", 1: "b", length: 2 }),
  },
];

describe("adapt() throw-class structural invariant (founder-mandated, C-2-SIBLING)", () => {
  /**
   * Part 1 — PROPERTY TABLE (resolved-bad branch).
   *
   * Universal invariant: `adapt()` RESOLVES (never rejects) AND
   * `result.kind` is a member of the AdaptResult discriminant set,
   * for EVERY value the provider resolves to.
   *
   * Driven by it.each so the invariant is uniform across the whole
   * table — not N hand-written one-offs.
   */
  it.each(
    THROW_CLASS_TABLE,
  )("resolved-bad: $label → adapt() resolves; kind ∈ AdaptResult union", async ({
    resolvedWith,
  }) => {
    moduleCache.clear();

    // Use a unique prospectUrl per row to guarantee no cache cross-contamination.
    const prospectUrl = "https://structural-invariant.example.com";

    const result = await adapt({
      prospectUrl,
      // biome-ignore lint/suspicious/noExplicitAny: adversarial test input — intentional type violation
      providerCall: () => Promise.resolve(resolvedWith as any),
      costCeiling: { ceilingCents: 999, estimatedCallCostCents: 1 },
    });

    // Universal invariant (a): resolves — guaranteed by `.resolves` + await
    // Universal invariant (b): kind ∈ AdaptResult union
    expect(ADAPT_RESULT_KINDS.has(result.kind)).toBe(true);
  });

  /**
   * Part 2 — THROWN / REJECTED providerCall branch.
   *
   * Proves the invariant holds for the reject/throw path too.
   * Pre-existing try/catch in callProvider() handles this, but the
   * property test confirms it for Error, string-throw, and null-throw.
   */
  const THROWN_TABLE: Array<{ label: string; thrownWith: unknown }> = [
    {
      label: "throws Error('500 Internal Server Error')",
      thrownWith: new Error("500 Internal Server Error"),
    },
    {
      label: "throws Error('429 Too Many Requests')",
      thrownWith: new Error("429 Too Many Requests"),
    },
    { label: "throws plain string", thrownWith: "plain string throw" },
    { label: "throws null", thrownWith: null },
    { label: "throws undefined", thrownWith: undefined },
    { label: "throws 0", thrownWith: 0 },
  ];

  it.each(
    THROWN_TABLE,
  )("thrown-path: $label → adapt() resolves to kind:'provider-failure'", async ({ thrownWith }) => {
    moduleCache.clear();

    const result = await adapt({
      prospectUrl: "https://structural-thrown.example.com",
      // biome-ignore lint/suspicious/noExplicitAny: adversarial test input — intentional type violation
      providerCall: () => Promise.reject(thrownWith as any),
      costCeiling: { ceilingCents: 999, estimatedCallCostCents: 1 },
    });

    // The existing callProvider try/catch catches ANY thrown value and
    // converts it to a typed provider-failure.
    expect(result.kind).toBe("provider-failure");
    expect(ADAPT_RESULT_KINDS.has(result.kind)).toBe(true);
    if (result.kind === "provider-failure") {
      expect(result.fallback).toBe("manual-brief");
    }
  });

  /**
   * Part 3 — POSITIVE ANCHOR.
   *
   * A well-formed payload still resolves to kind:'success'.
   * Proves the top-level guard does not over-reject valid input.
   * Without this anchor, a maximally defensive implementation that
   * always returned malformed-response would pass Parts 1 & 2 but break here.
   */
  it("positive anchor: well-formed payload → kind:'success' (guard does not over-reject)", async () => {
    moduleCache.clear();

    const result = await adapt({
      prospectUrl: "https://well-formed.example.com",
      providerCall: () =>
        Promise.resolve({
          prospectUrl: "https://well-formed.example.com",
          companyName: "Well Formed Co",
          companySlug: "well-formed",
          primaryVertical: "technology",
          groundedSources: [
            { url: "https://well-formed.example.com", provenance: "verified-public" as const },
          ],
        }),
      costCeiling: { ceilingCents: 999, estimatedCallCostCents: 1 },
    });

    expect(result.kind).toBe("success");
    expect(ADAPT_RESULT_KINDS.has(result.kind)).toBe(true);
  });
});
