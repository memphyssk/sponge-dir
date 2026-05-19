/**
 * research-adapter/types.ts — own types for the 4.2 research conformer.
 *
 * All types are local to this module. Shared contract types come from
 * @/modules/research-input barrel (conformer, not definer — WD-W8-3).
 *
 * No z.any(), no hand-redeclared ResearchInput shape.
 */

import type { ResearchInput } from "@/modules/research-input/index.js";

// ---------------------------------------------------------------------------
// Provider-call seam (dependency-injection — AC-4.2-4/6)
// ---------------------------------------------------------------------------

/**
 * Raw payload returned by the host-side provider call.
 *
 * The host (presenter shell / skill) makes the actual Gemini generateContent
 * call and passes the structured result to the adapter. The adapter never
 * imports @google/genai (sdks.md:7).
 */
export interface RawResearchPayload {
  /** Prospect URL that was researched. */
  prospectUrl: string;
  /** Company name resolved by the provider (if grounded). */
  companyName?: string | undefined;
  /** URL-safe slug derived from the company name / URL by the provider. */
  companySlug?: string | undefined;
  /** Primary vertical extracted by the provider (provider-agnostic string). */
  primaryVertical?: string | undefined;
  /** Sub-verticals extracted. */
  subVerticals?: string[] | undefined;
  /** Whether the provider determined this is a multi-client operator. */
  isMultiClientOperator?: boolean | undefined;
  /** Tools / platforms detected on the prospect's public site. */
  detectedTools?: string[] | undefined;
  /** Whether the prospect has a public integrations page. */
  hasIntegrationsPage?: boolean | undefined;
  /** URL of the integrations page if found. */
  integrationsPageUrl?: string | undefined;
  /** Headcount band (e.g. "51-200"). */
  headcountBand?: string | undefined;
  /** Estimated number of parallel entities the prospect runs. */
  estimatedEntityCount?: number | undefined;
  /** Whether the prospect has dedicated ops roles publicly visible. */
  hasDedicatedOpsRoles?: boolean | undefined;
  /** Whether the prospect serves external clients. */
  servesExternalClients?: boolean | undefined;
  /** Optional presenter context notes. */
  presenterNotes?: string | undefined;
  /** Optional demo-angle hint from the presenter. */
  demoAngleHint?: string | undefined;
  /**
   * Sources the provider grounded facts in.
   * Each entry that the provider verified from a public URL should carry
   * provenance: "verified-public". Unverified entries: "generated-scenario".
   */
  groundedSources?: Array<{
    url: string;
    provenance: "verified-public" | "generated-scenario";
    label?: string | undefined;
  }>;
}

/**
 * Injected provider-call function (dependency-injection seam).
 *
 * In production the host-side skill supplies a function that calls Gemini;
 * in tests a mock is injected. The adapter calls this function when the
 * cache misses and the cost ceiling allows.
 */
export type ProviderCallFn = (prospectUrl: string, context?: string) => Promise<RawResearchPayload>;

// ---------------------------------------------------------------------------
// Adapter input
// ---------------------------------------------------------------------------

/** Configuration for the cost-ceiling guard (AC-4.2-5). */
export interface CostCeilingConfig {
  /**
   * Maximum allowed estimated cost per prospect call in USD cents
   * (e.g. 5 = $0.05). Default: 10 (= $0.10).
   */
  ceilingCents: number;
  /**
   * Estimated cost of one provider call in USD cents.
   * Caller provides this (provider-agnostic; no SDK in-repo).
   * Default: 3 (= $0.03 for a typical Flash-class call).
   */
  estimatedCallCostCents: number;
}

/** Full options for a single adapt() call. */
export interface AdaptOptions {
  /** Prospect homepage URL — the research target. */
  prospectUrl: string;
  /** Optional free-text presenter context (cache key dimension). */
  context?: string | undefined;
  /** ICP shape hint used as a cache key dimension. */
  icpShapeHint?: string | undefined;
  /**
   * Injected provider-call function.
   * If omitted the adapter returns a cost-ceiling-abort (no live call possible
   * without a provider). Tests always supply a mock.
   */
  providerCall?: ProviderCallFn | undefined;
  /** Cost-ceiling configuration. Defaults applied when absent. */
  costCeiling?: Partial<CostCeilingConfig> | undefined;
}

// ---------------------------------------------------------------------------
// Adapter result (typed discriminated union — AC-4.2-5/6)
// ---------------------------------------------------------------------------

/** Successful conformer output. */
export interface AdaptSuccess {
  kind: "success";
  /** Conformed + versioned ResearchInput (passes ResearchInputSchema.parse()). */
  researchInput: ResearchInput;
  /** Whether this result was served from cache. */
  fromCache: boolean;
}

/**
 * Typed abort when the estimated cost exceeds the configured ceiling (AC-4.2-5).
 * The provider is NEVER called when this is returned.
 */
export interface AdaptCostCeilingAbort {
  kind: "cost-ceiling-abort";
  /** Estimated cost in cents that triggered the abort. */
  estimatedCostCents: number;
  /** Configured ceiling in cents. */
  ceilingCents: number;
}

/**
 * Typed failure for provider 5xx / rate-limit / network errors (AC-4.2-6).
 * Never a silent empty ResearchInput posing as researched.
 */
export interface AdaptProviderFailure {
  kind: "provider-failure";
  /** HTTP status code if available, or a synthetic code (e.g. 0 for network). */
  statusCode: number;
  /** Human-readable failure description. */
  message: string;
  /**
   * Documented fallback: the skill can degrade to a manual brief when this
   * result is received — it is never treated as a successful empty ResearchInput.
   */
  fallback: "manual-brief";
}

/** Typed failure when the provider response cannot be conformed to ResearchInputSchema. */
export interface AdaptMalformedResponse {
  kind: "malformed-response";
  /** Zod parse error messages. */
  parseErrors: string[];
}

/** All possible adapter results. */
export type AdaptResult =
  | AdaptSuccess
  | AdaptCostCeilingAbort
  | AdaptProviderFailure
  | AdaptMalformedResponse;
