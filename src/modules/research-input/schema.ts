/**
 * research-input/schema.ts — WD-W7-1 versioned Zod contract.
 *
 * Canonical post-public-research prospect shape: the shared input consumed by
 *   - 4.3 icp-classifier (`classifyIcp(input: ResearchInput)`) — ICP shape classification
 *   - 4.6 realism-policy (`classifyField` descriptor provenance dimension)
 *   - M4-W2 4.2 research-adapter — OUTPUT MUST CONFORM to this contract (4.2 = conformer,
 *     not definer; forward-directive from WD-W7-1)
 *
 * RESEARCH_INPUT_VERSION is the change-safety mechanism mirroring DATA_SCHEMA_VERSION
 * (data-schema/index.ts line 15) and CATALOG_VERSION (scene-catalog/schema.ts line 25).
 * Any consumer (runtime or vendored skill copy) that asserts `__researchInputVersion`
 * will get a TypeScript/Zod error if the contract drifts. The live drift-check CI job
 * is M4-W3 task 4.9; W1 establishes the versioned, vendorable contract only (scene-catalog
 * W1 parity).
 *
 * WD-W7-3: zero network / LLM / provider / SDK — pure Zod contract. No field is shaped
 * to a Gemini / OpenAI / Anthropic response format.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Version literal — mirrors DATA_SCHEMA_VERSION + CATALOG_VERSION discipline
// ---------------------------------------------------------------------------

/**
 * Bump when any field is added, removed, or renamed in ResearchInputSchema.
 * Mirrors DATA_SCHEMA_VERSION (data-schema/index.ts:15) and CATALOG_VERSION
 * (scene-catalog/schema.ts:25) as the [2026-Q2]-sanctioned versioned-vendorable
 * pattern.
 *
 * v1 → v2 (wave-12 B-1): FactProvenanceSchema gained a 3rd member
 * `"synthetic-grounded"` (AC-21.1-1). The enum shape changed; any vendored copy
 * asserting z.literal(1) will fail Zod parse against v2 inputs.
 */
export const RESEARCH_INPUT_VERSION = 2 as const;

// ---------------------------------------------------------------------------
// Provenance — per-fact source tagging (load-bearing for P-4 Gemini triage)
// ---------------------------------------------------------------------------

/**
 * FactProvenanceSchema — per-fact provenance tag encoding the epistemic status
 * of a piece of researched information.
 *
 * LOAD-BEARING (P-4 Gemini-triage hinge, 4.6 PROVENANCE-DIMENSION clarification):
 * M4-W2 task 4.5 (entity+exhaust generator) will thread this into 4.6
 * `realism-policy.classifyField` so that verified-public real names survive on
 * otherwise-"sensitive" field families, while generated-scenario data is forced
 * to plausible-fictional. Without per-fact provenance, Bet-2 mixed-realism
 * collapses to family-only classification at runtime.
 *
 * Default/absent semantics: treat as `generated-scenario` (the fail-safe
 * conservative assumption — if provenance is unknown, fabricate rather than
 * risk leaking a real sensitive value).
 *
 * Consumer: 4.6 realism-policy `classifyField` descriptor provenance dimension.
 * Consumer: M4-W2 4.5 generator threads per-fact provenance from 4.2 adapter output.
 */
export const FactProvenanceSchema = z.enum([
  /**
   * Fact was sourced from real, publicly available research (e.g. the prospect's
   * website, public LinkedIn, press releases, publicly listed integrations).
   * A `verified-public` company name or exec name MAY survive a "sensitive"
   * field family under the realism-policy — 4.5 decides per classifyField result.
   */
  "verified-public",

  /**
   * Fact was fabricated / generated (not grounded in real public research).
   * Realism-policy MUST force plausible-fictional output for sensitive field
   * families when provenance is `generated-scenario`.
   * This is also the DEFAULT when provenance is absent or unknown.
   */
  "generated-scenario",

  /**
   * Fact was synthesised by a host-side LLM (Gemini) and grounded in real
   * public research about the prospect. The synthesised value is credible
   * (prospect-specific, not generic placeholder) but is NOT an exact quote
   * from a public source.
   *
   * Wave-12 AC-21.1-1: the 3rd provenance tier enabling the credibility
   * synthesis path (M9-W1 Bet-2). Realism-policy classifies non-invariant
   * sensitive families as "neutral" for `synthetic-grounded` content so that
   * the synthesised value survives into the emitted demo (no genericisation
   * substitution). Invariant families `exhaust-attribution` and
   * `decision-thread-body` remain "sensitive" REGARDLESS of this provenance
   * (AC-21.1-3 load-bearing invariant — no verifiedPublicOverride on those).
   *
   * Default/absent → `generated-scenario` (fail-safe unchanged).
   */
  "synthetic-grounded",
]);

/** Inferred TypeScript type for a provenance tag. */
export type FactProvenance = z.infer<typeof FactProvenanceSchema>;

// ---------------------------------------------------------------------------
// SourceRef — a single provenance-tagged evidence source
// ---------------------------------------------------------------------------

/**
 * SourceRefSchema — one evidence source that contributed a fact about the prospect.
 *
 * Models per-fact provenance as a first-class dimension: each source carries
 * a provenance tag so downstream consumers can determine, for any claim in the
 * ResearchInput, whether it is verified-public or generated.
 *
 * Consumer (4.6): realism-policy reads `provenance` from the descriptor that
 *   wraps each generated field; the adapter (4.2) threads source provenance
 *   through the ResearchInput so 4.5 can retrieve it per fact.
 * Consumer (4.3): icp-classifier may weight signals differently based on
 *   source provenance (verified public signals are stronger discriminators).
 * Consumer (W2 4.2): research-adapter populates this list as it discovers
 *   public evidence; each fact references the source URL + provenance.
 */
export const SourceRefSchema = z.object({
  /**
   * Canonical URL or stable identifier of the evidence source.
   * Examples: "https://goautonomous.io", "https://www.linkedin.com/company/zinco-ai"
   *
   * Consumer (4.3): icp-classifier may use source domain to gauge signal quality.
   * Consumer (W2 4.2): research-adapter sets this when recording a discovered fact.
   */
  url: z.string().url(),

  /**
   * Epistemic status of this source and the facts derived from it.
   * Absent provenance MUST be treated as `generated-scenario` by all consumers.
   *
   * Consumer (4.6): classifyField descriptor provenance dimension — 4.5 picks
   *   the provenance of the relevant SourceRef and threads it into classifyField.
   * Consumer (W2 4.2): research-adapter sets `verified-public` for real crawled
   *   sources; `generated-scenario` for synthetic placeholder entries.
   */
  provenance: FactProvenanceSchema,

  /**
   * Optional human-readable label for the source (e.g. "Company homepage",
   * "LinkedIn company page", "Crunchbase profile").
   *
   * Consumer (4.3): may surface in rationale output for human spot-check.
   * Consumer (W2 4.2): research-adapter populates for audit transparency.
   */
  label: z.string().optional(),
});

/** Inferred TypeScript type for one evidence source reference. */
export type SourceRef = z.infer<typeof SourceRefSchema>;

// ---------------------------------------------------------------------------
// Company identity
// ---------------------------------------------------------------------------

/**
 * CompanyIdentitySchema — stable identifiers for the prospect company.
 *
 * Consumer (4.3): icp-classifier uses `name` in rationale text; `url` grounds
 *   the research provenance; `slug` disambiguates in fixture file naming.
 * Consumer (4.6): realism-policy classifies `name` as a "sensitive" entity-name
 *   field family but may hold it at neutral when provenance=verified-public
 *   (the company name is on their public website).
 * Consumer (W2 4.2): research-adapter populates from prospect URL + crawl.
 */
export const CompanyIdentitySchema = z.object({
  /**
   * Legal or trade name of the prospect company.
   * Consumer (4.3): used in rationale output; cross-referenced with goldens.
   * Consumer (4.6): entity-name field family — may be verified-public and thus
   *   survive the neutral classification when provenance tag confirms public source.
   */
  name: z.string().min(1),

  /**
   * Canonical public-facing URL of the prospect (homepage).
   * Consumer (4.3): grounds the company identity; fixture URL matches golden.
   * Consumer (W2 4.2): the primary crawl target for the research-adapter.
   */
  url: z.string().url(),

  /**
   * URL-safe slug derived from the company name (used for demos/<slug>/ config
   * paths and fixture file naming by the customer-config skill).
   * Consumer (skill, M4): customer-config skill writes `demos/<slug>/` using this.
   * Consumer (W2 4.2): research-adapter sets slug from URL or name normalisation.
   */
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/),
});

/** Inferred TypeScript type for company identity. */
export type CompanyIdentity = z.infer<typeof CompanyIdentitySchema>;

// ---------------------------------------------------------------------------
// Industry / vertical signals
// ---------------------------------------------------------------------------

/**
 * IndustrySignalsSchema — vertical and domain signals for ICP discrimination.
 *
 * Consumer (4.3): icp-classifier uses `primaryVertical` and `subVerticals` to
 *   discriminate between rollup (A), complex-enterprise (B), and agency (C)
 *   archetypes. Agencies and multi-client operators cluster in specific verticals.
 * Consumer (W2 4.2): research-adapter extracts from About / product pages.
 */
export const IndustrySignalsSchema = z.object({
  /**
   * Primary industry vertical (free-text, provider-agnostic — e.g. "real-estate",
   * "financial-services", "professional-services", "technology", "agency").
   * Consumer (4.3): primary discriminator for rollup vs enterprise vs agency shape.
   */
  primaryVertical: z.string().min(1).optional(),

  /**
   * Additional sub-verticals or domain tags observed (e.g. ["property-management",
   * "short-term-rental"] for a real-estate rollup operator).
   * Consumer (4.3): sub-verticals refine shape confidence; cross-entity-process
   *   value-moment relevance is stronger for multi-vertical operators.
   */
  subVerticals: z.array(z.string().min(1)).optional(),

  /**
   * Whether the prospect's business model is multi-client / agency-like
   * (i.e. they manage processes across multiple external client entities).
   * Consumer (4.3): the primary discriminator for C-multi-client-agency shape.
   */
  isMultiClientOperator: z.boolean().optional(),
});

/** Inferred TypeScript type for industry signals. */
export type IndustrySignals = z.infer<typeof IndustrySignalsSchema>;

// ---------------------------------------------------------------------------
// Integration-logo signals ("what tools do they use")
// ---------------------------------------------------------------------------

/**
 * IntegrationSignalsSchema — tool-stack evidence for value-moment affinity.
 *
 * "Integration-logo signals" = public evidence of which tools the prospect
 * already uses (integration pages, logos, job postings mentioning tools, etc.).
 * Feeds value-moment affinity: scenes with matching integrationAffinity in the
 * scene-catalog are preferred during skill curation.
 *
 * Consumer (4.3): icp-classifier uses detected integrations to reinforce shape
 *   (e.g. Slack + CRM signals → enterprise; many PM tools → agency/complex).
 * Consumer (skill, M4): value-moment selector matches `detectedTools` against
 *   scene-catalog IntegrationAffinitySchema entries to prefer relevant scenes.
 * Consumer (W2 4.2): research-adapter extracts from integration pages, logos,
 *   public job postings, and tech-stack detection signals.
 */
export const IntegrationSignalsSchema = z.object({
  /**
   * Tools / platforms publicly detected on the prospect's site or in job postings.
   * Free-text, provider-agnostic (e.g. ["slack", "salesforce", "notion", "asana"]).
   * Consumer (4.3): used in shape discrimination (tooling complexity → B vs A vs C).
   * Consumer (skill, M4): matched against scene IntegrationAffinitySchema values.
   */
  detectedTools: z.array(z.string().min(1)).optional(),

  /**
   * Whether the prospect publicly lists an integrations page or marketplace.
   * Consumer (4.3): presence of a dedicated integrations page is a B-complex signal.
   */
  hasIntegrationsPage: z.boolean().optional(),

  /**
   * Raw integration-related page URL if found (for audit / deeper crawl by 4.2).
   * Consumer (W2 4.2): research-adapter uses this as a secondary crawl target.
   */
  integrationsPageUrl: z.string().url().optional(),
});

/** Inferred TypeScript type for integration signals. */
export type IntegrationSignals = z.infer<typeof IntegrationSignalsSchema>;

// ---------------------------------------------------------------------------
// Scale / headcount / role signals
// ---------------------------------------------------------------------------

/**
 * ScaleSignalsSchema — headcount, team structure, and role-mix evidence.
 *
 * Rollup (A) vs complex-enterprise (B) vs agency (C) discriminators are partly
 * driven by scale: A-rollups tend to be SMB-to-mid-market with many parallel
 * entity ops; B enterprises tend to have large headcount + dedicated ops teams;
 * C agencies have a small internal team serving many external clients.
 *
 * Consumer (4.3): headcount range + ops-role presence are key discriminators for
 *   the A/B/C shape boundaries.
 * Consumer (W2 4.2): research-adapter extracts from LinkedIn, About, job postings.
 */
export const ScaleSignalsSchema = z.object({
  /**
   * Approximate headcount band (e.g. "1-10", "11-50", "51-200", "201-500", "500+").
   * Consumer (4.3): headcount band feeds A/B discriminator logic
   *   (large headcount → B-complex-enterprise signal).
   */
  headcountBand: z.string().optional(),

  /**
   * Estimated number of parallel entities the prospect operates (properties,
   * clients, franchises, projects, etc.). Key A-rollup discriminator: high
   * entity count + moderate headcount → strong A-rollup signal.
   * Consumer (4.3): primary A-rollup vs B-enterprise discriminator.
   */
  estimatedEntityCount: z.number().int().positive().optional(),

  /**
   * Whether the prospect has publicly visible dedicated operations / admin roles
   * (job titles containing "operations", "coordinator", "admin", "process").
   * Consumer (4.3): dedicated ops roles reinforce B-complex-enterprise or A-rollup
   *   over the neither classification for sparse signals.
   */
  hasDedicatedOpsRoles: z.boolean().optional(),

  /**
   * Whether the prospect appears to serve external clients (vs. internal ops only).
   * Consumer (4.3): multi-client service model is the primary C-agency signal.
   */
  servesExternalClients: z.boolean().optional(),
});

/** Inferred TypeScript type for scale signals. */
export type ScaleSignals = z.infer<typeof ScaleSignalsSchema>;

// ---------------------------------------------------------------------------
// Presenter context — Flow-1 step 2 optional free-text
// ---------------------------------------------------------------------------

/**
 * PresenterContextSchema — optional free-text context supplied by the presenter
 * at Flow-1 step 2 of the customer-config skill invocation.
 *
 * The presenter may supply additional context that the research-adapter (4.2)
 * cannot derive from public sources alone — e.g. a known pain point, a recent
 * conversation note, or a specific demo angle to emphasise.
 *
 * Consumer (4.3): icp-classifier may use `notes` to override ambiguous shape
 *   discrimination when the presenter supplies clear context.
 * Consumer (4.6): realism-policy treats presenter-supplied text as
 *   `generated-scenario` by default (it is not verified public research) and
 *   applies sensitive field classification accordingly.
 * Consumer (skill, M4): customer-config skill passes this through from the
 *   invocation CLI argument at step 2 (optional; absent = no override).
 */
export const PresenterContextSchema = z.object({
  /**
   * Free-text notes from the presenter — optional, unstructured.
   * Consumer (4.3): may provide a tiebreak signal for ambiguous ICP shapes.
   * Consumer (skill, M4): populated from the optional second CLI argument.
   */
  notes: z.string().optional(),

  /**
   * Specific demo angle or value-moment emphasis the presenter wants to lead with.
   * Consumer (skill, M4): skill may weight matching scenes higher during curation.
   */
  demoAngleHint: z.string().optional(),
});

/** Inferred TypeScript type for presenter context. */
export type PresenterContext = z.infer<typeof PresenterContextSchema>;

// ---------------------------------------------------------------------------
// ResearchInput — the versioned top-level contract
// ---------------------------------------------------------------------------

/**
 * ResearchInputSchema — the canonical post-public-research prospect shape.
 *
 * This is the WD-W7-1 contract: the locked, versioned, drift-checkable shared
 * shape that 4.3 icp-classifier and 4.6 realism-policy consume as inputs, and
 * that M4-W2's 4.2 research-adapter MUST CONFORM to as its output shape.
 *
 * __researchInputVersion mirrors __schemaVersion (data-schema/index.ts) and
 * __catalogVersion (scene-catalog/schema.ts) as the [2026-Q2]-sanctioned
 * versioned-vendorable drift-check pattern. The live drift-check CI job is
 * M4-W3 task 4.9; W1 establishes the versioned contract only.
 *
 * Provider-agnostic (WD-W7-3): no field is shaped to any research API response.
 * The provider choice is Tier-3 deferred to M4-W2 task 4.2.
 *
 * Per-fact provenance (§3.4 load-bearing): the `sources` list carries per-source
 * provenance tags so downstream consumers (4.5 generator via 4.6 realism-policy)
 * can determine whether a specific claim is `verified-public` or
 * `generated-scenario` and apply mixed-realism rules accordingly.
 */
export const ResearchInputSchema = z.object({
  /**
   * Contract version literal. Asserted by consumers (runtime + vendored skill) to
   * detect drift between the in-repo contract and a vendored copy.
   *
   * Mirrors __schemaVersion (data-schema) and __catalogVersion (scene-catalog):
   *   - data-schema/index.ts:15 → DATA_SCHEMA_VERSION = 2 as const
   *   - scene-catalog/schema.ts:25 → CATALOG_VERSION = 1 as const
   *   - here → RESEARCH_INPUT_VERSION = 2 as const (v1→v2: FactProvenance += synthetic-grounded)
   * The version literal in each wrapper schema (`z.literal(VERSION_CONST)`) makes
   * a version mismatch a TypeScript / Zod parse error in any vendored copy.
   *
   * Consumer: M4-W2 4.2 research-adapter output parser.
   * Consumer: M4-W3 4.9 drift-check CI job (not built at W1).
   * Consumer: customer-config skill vendored copy assertion.
   */
  __researchInputVersion: z.literal(RESEARCH_INPUT_VERSION),

  /**
   * Stable company identifiers (name, url, slug).
   * Consumer (4.3): all three fields — name in rationale, url grounds research,
   *   slug used in demos/<slug>/ config path by the skill.
   * Consumer (4.6): `name` is an entity-name field family; may be held at neutral
   *   when sources carry provenance=verified-public for this field.
   * Consumer (W2 4.2): primary crawl seed.
   */
  identity: CompanyIdentitySchema,

  /**
   * Industry / vertical classification signals.
   * Consumer (4.3): primary ICP shape discrimination (A/B/C/neither).
   * Consumer (W2 4.2): extracted from About/product pages.
   */
  industrySignals: IndustrySignalsSchema,

  /**
   * Integration-logo signals — tools the prospect publicly uses.
   * Consumer (4.3): tooling complexity signals B-complex vs A-rollup; integration
   *   match feeds scene-catalog IntegrationAffinitySchema preference.
   * Consumer (skill, M4): value-moment selector uses detectedTools for scene affinity.
   * Consumer (W2 4.2): extracted from integration pages, logos, job postings.
   */
  integrationSignals: IntegrationSignalsSchema,

  /**
   * Scale, headcount, and entity-count signals.
   * Consumer (4.3): headcountBand + estimatedEntityCount are the A/B boundary
   *   discriminators; servesExternalClients drives C-agency classification.
   * Consumer (W2 4.2): extracted from LinkedIn, About pages, job postings.
   */
  scaleSignals: ScaleSignalsSchema,

  /**
   * Optional presenter-supplied context from Flow-1 step 2 invocation.
   * Consumer (4.3): tiebreak for ambiguous ICP shape discrimination.
   * Consumer (4.6): treated as generated-scenario provenance by default.
   * Consumer (skill, M4): passed from the optional CLI argument at step 2.
   */
  presenterContext: PresenterContextSchema,

  /**
   * List of evidence sources from which facts in this ResearchInput were derived.
   *
   * Per-fact provenance (WD-W7-1 §3.4, LOAD-BEARING): each SourceRef carries a
   * `provenance` tag (`verified-public` | `generated-scenario`). M4-W2 task 4.5
   * (entity+exhaust generator) reads the provenance of the relevant SourceRef and
   * passes it into 4.6 `realism-policy.classifyField` so that:
   *   - `verified-public` names survive "sensitive" field families (real company
   *     names from their own homepage are safe to use in the demo).
   *   - `generated-scenario` data triggers plausible-fictional substitution for
   *     sensitive field families.
   * Without this list, Bet-2 mixed-realism collapses to family-only at runtime.
   *
   * Empty list = all facts are treated as generated-scenario (fail-safe).
   *
   * Consumer (4.6): realism-policy classifyField provenance dimension (via 4.5).
   * Consumer (4.3): may weight verified-public signals more heavily in confidence.
   * Consumer (W2 4.2): research-adapter populates this as it discovers sources.
   */
  sources: z.array(SourceRefSchema),
});

// ---------------------------------------------------------------------------
// Catalog wrapper — versioned, vendorable (same structure as SceneCatalogSchema)
// ---------------------------------------------------------------------------

/**
 * ResearchInputBatchSchema — versioned wrapper for a batch of research inputs.
 *
 * Mirrors SceneCatalogSchema's versioned-wrapper pattern: the `__researchInputVersion`
 * literal is the drift-check token asserted by consumers and vendored copies.
 *
 * Use this schema when validating a batch (e.g. fixture files, adapter output
 * collections). For single-prospect parsing, use ResearchInputSchema directly.
 *
 * Consumer (W2 4.2): research-adapter may produce a batch for multi-prospect runs.
 * Consumer (B-5 tests): fixture validation in research-input.test.ts.
 */
export const ResearchInputBatchSchema = z.object({
  /**
   * Version literal — same as ResearchInputSchema.__researchInputVersion.
   * Asserted by the batch consumer to detect drift.
   * Consumer: M4-W3 4.9 drift-check CI job.
   */
  __researchInputVersion: z.literal(RESEARCH_INPUT_VERSION),

  /**
   * One or more research inputs in this batch.
   * Minimum 1 — an empty batch is a misconfiguration.
   * Consumer (W2 4.2): multi-prospect adapter output.
   */
  inputs: z.array(ResearchInputSchema).min(1),
});
