/**
 * realism-policy/policy-config.ts — WD-W7 versioned, data-driven rule config.
 *
 * This is the authoritative rule table for the mixed-realism field classifier.
 * It is deliberately a DATA OBJECT (not a switch/if-chain) so new sensitive
 * field families can be added by editing `REALISM_POLICY_CONFIG` with ZERO
 * TypeScript changes. modules.md:40 — "The realism-policy is data-driven
 * (a config object), not a hardcoded switch, so new sensitive-field categories
 * can be added without touching the skill's TS code."
 *
 * Field-family taxonomy is derived from data-schema v2 domains:
 *   entities.ts  — name, ownerId, type, status, trajectory, metadata
 *   exhaust.ts   — title, summary, participants, source, tags
 *   agents.ts    — name, description, role, config
 *   decisions.ts — title, rationale, threadEntries (body/authorId)
 *   tasks.ts     — title, description, assigneeId
 *   risks.ts     — title, description, mitigationNotes
 *   playbooks.ts — name, description, steps (title/ownerRole)
 *   lineage.ts   — description
 *
 * Version discipline mirrors DATA_SCHEMA_VERSION (data-schema/index.ts:15),
 * CATALOG_VERSION (scene-catalog/schema.ts:25), and RESEARCH_INPUT_VERSION
 * (research-input/schema.ts:33) as the [2026-Q2]-sanctioned versioned-
 * vendorable pattern.
 *
 * WD-W7-3: zero network / LLM / provider / SDK — pure config + Zod.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Version literal — mirrors the sibling module versioning pattern
// ---------------------------------------------------------------------------

/**
 * Bump when any field family, default classification, or provenance override
 * rule changes in REALISM_POLICY_CONFIG.
 *
 * Mirrors:
 *   DATA_SCHEMA_VERSION      — data-schema/index.ts:15
 *   CATALOG_VERSION          — scene-catalog/schema.ts:25
 *   RESEARCH_INPUT_VERSION   — research-input/schema.ts:33
 */
export const REALISM_POLICY_VERSION = 1 as const;

// ---------------------------------------------------------------------------
// Field-family classification result
// ---------------------------------------------------------------------------

/**
 * FieldClassification — the result of classifyField.
 *
 * "neutral"   — real names are permissible for this field family; the field
 *               value may use the prospect's genuine public identity.
 *
 * "sensitive" — plausible-fictional content is REQUIRED; the generator must
 *               NOT emit real personal names, contact details, or attributed
 *               quotes for this field family unless provenance is verified-public.
 *
 * modules.md:58 canonical risk: a real exec name attached to a FABRICATED quote.
 * The quote/attribution family must classify "sensitive" to prevent this footgun.
 */
export const FieldClassificationSchema = z.enum(["neutral", "sensitive"]);

/** Inferred TypeScript type for a field classification result. */
export type FieldClassification = z.infer<typeof FieldClassificationSchema>;

// ---------------------------------------------------------------------------
// Field-family enum — the taxonomy from data-schema v2 domains
// ---------------------------------------------------------------------------

/**
 * FieldFamilySchema — the exhaustive set of recognisable field families.
 *
 * Taxonomy derived by reading every data-schema v2 file and categorising
 * each field into a policy-relevant semantic group. The generator (M4-W2 4.5)
 * maps each generated field to one of these families before calling
 * classifyField.
 *
 * Families:
 *
 * entity-name        — entity.name: the display name of a deal, project, or
 *                      account. Real names permissible when verified-public;
 *                      otherwise sensitive (fabricate plausible entity name).
 *
 * entity-owner       — entity.ownerId and derived owner-name field: the person
 *                      or team responsible for an entity. Sensitive by default
 *                      because ownerId traces to a real human.
 *
 * entity-type        — entity.type enum: structural label ("deal", "project",
 *                      "account"). Neutral — enum values carry no personal data.
 *
 * entity-status      — entity.status enum: "active", "stalled", etc. Neutral.
 *
 * entity-trajectory  — entity.trajectory enum: "accelerating", "stable", etc.
 *                      Neutral — directional label only.
 *
 * entity-metadata    — entity.metadata: free-form record. Sensitive by default
 *                      because metadata may contain arbitrary PII or org-internal
 *                      facts.
 *
 * exhaust-title      — exhaust.title: the subject line / headline of an
 *                      activity artifact. Sensitive: titles frequently embed
 *                      real counterpart names ("Call with Alice re: contract").
 *
 * exhaust-summary    — exhaust.summary: prose digest of a call/chat/email.
 *                      Sensitive: may contain attributed statements or
 *                      confidential context.
 *
 * exhaust-attribution — exhaust.participants list or any derived "said by"
 *                       field. The canonical footgun (modules.md:58): a real
 *                       exec name attached to a fabricated quote.
 *                       MUST classify sensitive unconditionally unless
 *                       provenance=verified-public AND the content is directly
 *                       quoted from a confirmed public source.
 *
 * exhaust-source-channel — exhaust.source enum: "call", "chat", etc. Neutral.
 *
 * exhaust-tags       — exhaust.tags: free-text labels on an artifact. Sensitive
 *                      — tags may embed org-internal vocabulary or names.
 *
 * agent-name         — agents.name: the display name of an autonomous agent.
 *                      Neutral — agents are synthetic entities.
 *
 * agent-description  — agents.description: prose role description. Neutral —
 *                      agents are synthetic; no real people named.
 *
 * agent-config       — agents.config: free-form record. Sensitive — may
 *                      embed real endpoint URLs, team names, or credentials.
 *
 * decision-title     — decisions.title: subject of a recorded decision.
 *                      Sensitive: titles may reference real counterparts or
 *                      commercially sensitive outcomes.
 *
 * decision-rationale — decisions.rationale: prose reasoning. Sensitive:
 *                      rationale can surface confidential financial or legal
 *                      context.
 *
 * decision-thread-body — decisions.threadEntries[].body: attributed discussion
 *                        entries. Sensitive: same footgun as exhaust-attribution
 *                        — a real author name attached to fabricated content.
 *
 * task-title         — tasks.title: headline of a work item. Sensitive: titles
 *                      may embed real assignee names or commercial context.
 *
 * task-description   — tasks.description: prose task detail. Sensitive.
 *
 * task-assignee      — tasks.assigneeId and derived name. Sensitive — traces
 *                      to a real internal person.
 *
 * risk-title         — risks.title: headline of a surfaced risk. Sensitive:
 *                      may name real counterparts or sensitive outcomes.
 *
 * risk-description   — risks.description + mitigationNotes. Sensitive.
 *
 * playbook-name      — playbooks.name: the label of a process template.
 *                      Neutral — playbooks are org templates, not personal data.
 *
 * playbook-description — playbooks.description: prose. Neutral — structural.
 *
 * playbook-step-title — playbooks.steps[].title: step label. Neutral.
 *
 * playbook-step-owner — playbooks.steps[].ownerRole: a role label, not a
 *                       named person. Neutral.
 *
 * lineage-description — lineage.description: prose connecting two artifacts.
 *                       Sensitive — may reference real entity names or
 *                       counterpart details.
 *
 * identity-company-name — prospect's company name (from research-input
 *                         identity.name). Sensitive by default; MAY hold neutral
 *                         when provenance=verified-public (the company name is
 *                         on their own homepage and is public record).
 *
 * identity-url       — prospect's URL. Neutral — a public URL is inherently
 *                      public information.
 *
 * metadata-generic   — any free-form metadata record not covered by a more
 *                      specific family. Sensitive fail-safe.
 */
export const FieldFamilySchema = z.enum([
  "entity-name",
  "entity-owner",
  "entity-type",
  "entity-status",
  "entity-trajectory",
  "entity-metadata",
  "exhaust-title",
  "exhaust-summary",
  "exhaust-attribution",
  "exhaust-source-channel",
  "exhaust-tags",
  "agent-name",
  "agent-description",
  "agent-config",
  "decision-title",
  "decision-rationale",
  "decision-thread-body",
  "task-title",
  "task-description",
  "task-assignee",
  "risk-title",
  "risk-description",
  "playbook-name",
  "playbook-description",
  "playbook-step-title",
  "playbook-step-owner",
  "lineage-description",
  "identity-company-name",
  "identity-url",
  "metadata-generic",
]);

/** Inferred TypeScript type for a recognised field family. */
export type FieldFamily = z.infer<typeof FieldFamilySchema>;

// ---------------------------------------------------------------------------
// Per-family rule entry — the unit of the config object
// ---------------------------------------------------------------------------

/**
 * FieldFamilyRuleSchema — one row in the data-driven rule table.
 *
 * `defaultClassification` is the result when provenance is absent or
 * `generated-scenario`.
 *
 * `verifiedPublicOverride` (optional) — when present and the descriptor
 * carries `provenance: "verified-public"`, classifyField returns this value
 * instead of `defaultClassification`. This is the PROVENANCE-DIMENSION rule:
 * a sensitive family MAY be held at "neutral" when the fact was sourced from
 * real public research (e.g., a company name from their own homepage).
 *
 * `syntheticGroundedOverride` (optional) — when present and the descriptor
 * carries `provenance: "synthetic-grounded"`, classifyField returns this value.
 * Wave-12 AC-21.1-2: host-side-synthesised, prospect-grounded content is
 * credible enough to survive as "neutral" on non-invariant families.
 *
 * AC-21.1-3 LOAD-BEARING INVARIANT: the two invariant families
 * `exhaust-attribution` and `decision-thread-body` carry NO
 * `syntheticGroundedOverride` (and no `verifiedPublicOverride`). Their
 * `defaultClassification: "sensitive"` applies regardless of provenance.
 * Do NOT add overrides to those families.
 *
 * Absent `verifiedPublicOverride` / `syntheticGroundedOverride` means the
 * family classification is INVARIANT for that provenance tier.
 */
export const FieldFamilyRuleSchema = z.object({
  /**
   * Classification when provenance is absent or "generated-scenario".
   * This is the fail-safe default.
   */
  defaultClassification: FieldClassificationSchema,

  /**
   * Optional override classification when provenance is "verified-public".
   * When absent, verifiedPublicOverride = defaultClassification (no override).
   *
   * Example: identity-company-name has defaultClassification="sensitive" and
   * verifiedPublicOverride="neutral" — the company's own public name survives.
   */
  verifiedPublicOverride: FieldClassificationSchema.optional(),

  /**
   * Optional override classification when provenance is "synthetic-grounded".
   * When absent, classification falls back to defaultClassification.
   *
   * Wave-12 AC-21.1-2: non-invariant sensitive families that carry
   * syntheticGroundedOverride="neutral" allow the Gemini-synthesised credible
   * value to pass through without substitution.
   *
   * AC-21.1-3: exhaust-attribution and decision-thread-body MUST NOT carry
   * this override — their invariant "sensitive" classification is the
   * PII-footgun guard that applies regardless of provenance tier.
   */
  syntheticGroundedOverride: FieldClassificationSchema.optional(),

  /**
   * Human-readable rationale for this rule — auditable, evolvable.
   * Required so the config self-documents the policy intent.
   */
  rationale: z.string().min(1),
});

/** Inferred TypeScript type for one field-family rule. */
export type FieldFamilyRule = z.infer<typeof FieldFamilyRuleSchema>;

// ---------------------------------------------------------------------------
// Policy config schema — the versioned Zod-validated config object
// ---------------------------------------------------------------------------

/**
 * RealismPolicyConfigSchema — the top-level versioned config object.
 *
 * `__policyVersion` mirrors `__researchInputVersion`, `__schemaVersion`,
 * `__catalogVersion` as the [2026-Q2]-sanctioned version-literal drift-check.
 *
 * `rules` is a Zod record from FieldFamily to FieldFamilyRule. Using a record
 * (not a discriminated union or switch) is the architectural guarantee that
 * new families can be added by extending the config object without any TS
 * changes — modules.md:40.
 *
 * ADDING A NEW SENSITIVE CATEGORY:
 *   1. Add the new family name to FieldFamilySchema (policy-config.ts).
 *   2. Add the corresponding FieldFamilyRule entry to REALISM_POLICY_CONFIG.rules.
 *   3. Bump REALISM_POLICY_VERSION.
 *   Zero TypeScript changes to classifyField or index.ts are needed.
 */
export const RealismPolicyConfigSchema = z.object({
  /**
   * Version literal — bumped whenever the rule table changes.
   * Mirrors the sibling module versioning discipline.
   */
  __policyVersion: z.literal(REALISM_POLICY_VERSION),

  /**
   * Per-family rule table. Each key is a FieldFamily; the value is the
   * classification rule (defaultClassification + optional verifiedPublicOverride).
   *
   * Unknown / unmapped field families are NOT in this record — classifyField
   * handles those via the fail-safe "sensitive" default.
   */
  rules: z.record(FieldFamilySchema, FieldFamilyRuleSchema),
});

/** Inferred TypeScript type for the full realism-policy config. */
export type RealismPolicyConfig = z.infer<typeof RealismPolicyConfigSchema>;

// ---------------------------------------------------------------------------
// REALISM_POLICY_CONFIG — the canonical data-driven rule table
// ---------------------------------------------------------------------------

/**
 * REALISM_POLICY_CONFIG — the canonical, Zod-validated, versioned rule config.
 *
 * This is a DATA OBJECT — not a switch/if-chain. New sensitive field families
 * are added here (and to FieldFamilySchema) with zero TS changes to the
 * classifier implementation. modules.md:40.
 *
 * Structure: each field family maps to { defaultClassification, verifiedPublicOverride?, rationale }.
 *
 * PROVENANCE-DIMENSION rule summary (WD-W7 P-4 Gemini triage, binding):
 *   - `defaultClassification` applies when provenance is absent or "generated-scenario".
 *   - `verifiedPublicOverride` (when present) applies when provenance is "verified-public".
 *   - Absent verifiedPublicOverride → classification is invariant regardless of provenance.
 *   - The fail-safe for unknown/unmapped families is always "sensitive" (see classifyField).
 *
 * FAIL-SAFE semantics (modules.md:58 canonical footgun):
 *   exhaust-attribution, decision-thread-body — always "sensitive" regardless of
 *   provenance. Even if a participant name is verified-public, the CONTENT
 *   (a fabricated quote or attributed statement) is not itself a public fact.
 *   The policy must classify these fields sensitive to prevent real exec names
 *   being paired with fabricated statements in the demo output.
 */
export const REALISM_POLICY_CONFIG: RealismPolicyConfig = RealismPolicyConfigSchema.parse({
  __policyVersion: REALISM_POLICY_VERSION,
  rules: {
    // --- Entity domain ---
    "entity-name": {
      defaultClassification: "sensitive",
      verifiedPublicOverride: "neutral",
      syntheticGroundedOverride: "neutral",
      rationale:
        "An entity's display name may be the real company/deal name. When sourced from verified-public research the real name is safe. When synthesised-and-grounded (synthetic-grounded, wave-12 AC-21.1-2), the Gemini-generated credible name survives substitution. When generated (generated-scenario), fabricate a plausible name.",
    },
    "entity-owner": {
      defaultClassification: "sensitive",
      rationale:
        "ownerId traces to a real internal person. Even verified-public sources rarely name internal deal owners publicly. Always fabricate to avoid personal data leakage.",
    },
    "entity-type": {
      defaultClassification: "neutral",
      rationale:
        "Structural enum ('deal', 'project', 'account'). Carries no personal or commercially sensitive information.",
    },
    "entity-status": {
      defaultClassification: "neutral",
      rationale:
        "Structural enum ('active', 'stalled', etc.). No personal data; directional label only.",
    },
    "entity-trajectory": {
      defaultClassification: "neutral",
      rationale:
        "Structural enum ('accelerating', 'stable', 'slipping'). Directional indicator only; no personal data.",
    },
    "entity-metadata": {
      defaultClassification: "sensitive",
      rationale:
        "Free-form record with arbitrary keys. May contain PII, org-internal facts, or commercial-in-confidence data. Fail-safe: always sensitive.",
    },

    // --- Exhaust domain ---
    "exhaust-title": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Activity artifact titles frequently embed real counterpart names. Must fabricate for generated-scenario. Synthesised-grounded titles are credible prospect-specific content and survive (AC-21.1-2).",
    },
    "exhaust-summary": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Prose digest of a call/chat/email. Fabricate for generated-scenario. Synthesised-grounded summaries are credible prospect-grounded content and survive (AC-21.1-2).",
    },
    "exhaust-attribution": {
      defaultClassification: "sensitive",
      rationale:
        "CANONICAL FOOTGUN (modules.md:58): a real exec name attached to a FABRICATED quote. The participants list and any 'said by' attribution field MUST classify sensitive regardless of provenance — the content (a fabricated statement) is not itself a verified-public fact even if the participant name is. No verifiedPublicOverride: invariant sensitive.",
    },
    "exhaust-source-channel": {
      defaultClassification: "neutral",
      rationale:
        "Structural enum ('call', 'chat', 'email', etc.). No personal data; describes the channel category, not the content.",
    },
    "exhaust-tags": {
      defaultClassification: "sensitive",
      rationale:
        "Free-text tag arrays may embed org-internal vocabulary, team names, or counterpart identifiers. Fabricate to avoid leaking internal taxonomy.",
    },

    // --- Agent domain ---
    "agent-name": {
      defaultClassification: "neutral",
      rationale:
        "Agents are synthetic software workers, not real people. Their display names carry no personal data.",
    },
    "agent-description": {
      defaultClassification: "neutral",
      rationale:
        "Agent role descriptions are structural / functional prose. No personal data named.",
    },
    "agent-config": {
      defaultClassification: "sensitive",
      rationale:
        "Free-form config record may embed real endpoint URLs, internal team names, API parameters, or credentials. Fail-safe: always sensitive.",
    },

    // --- Decision domain ---
    "decision-title": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Decision subjects may reference real counterparts. Fabricate for generated-scenario. Synthesised-grounded decision titles are credible prospect-grounded content and survive (AC-21.1-2).",
    },
    "decision-rationale": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Prose reasoning may surface confidential context. Fabricate for generated-scenario. Synthesised-grounded rationale is credible prospect-grounded content and survives (AC-21.1-2).",
    },
    "decision-thread-body": {
      defaultClassification: "sensitive",
      rationale:
        "Thread entries carry authorId + body: same footgun as exhaust-attribution. A real author's name attached to a fabricated discussion body is a trust boundary violation. No verifiedPublicOverride: invariant sensitive.",
    },

    // --- Task domain ---
    "task-title": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Task titles frequently embed real assignee names or commercial context. Fabricate for generated-scenario. Synthesised-grounded task titles are credible prospect-grounded content and survive (AC-21.1-2).",
    },
    "task-description": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Task prose may contain confidential scope or counterpart names. Fabricate for generated-scenario. Synthesised-grounded task descriptions are credible prospect-grounded content and survive (AC-21.1-2).",
    },
    "task-assignee": {
      defaultClassification: "sensitive",
      rationale:
        "assigneeId traces to a real internal team member. Always fabricate the assignee to avoid leaking internal org structure.",
    },

    // --- Risk domain ---
    "risk-title": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Risk headlines may name real counterparts or sensitive outcomes. Fabricate for generated-scenario. Synthesised-grounded risk titles are credible prospect-grounded content and survive (AC-21.1-2).",
    },
    "risk-description": {
      defaultClassification: "sensitive",
      syntheticGroundedOverride: "neutral",
      rationale:
        "Risk description and mitigationNotes may surface sensitive context. Fabricate for generated-scenario. Synthesised-grounded risk descriptions are credible prospect-grounded content and survive (AC-21.1-2).",
    },

    // --- Playbook domain ---
    "playbook-name": {
      defaultClassification: "neutral",
      rationale:
        "Playbooks are reusable process templates named by function ('New-deal onboarding', 'Stall recovery'). No personal data.",
    },
    "playbook-description": {
      defaultClassification: "neutral",
      rationale: "Playbook prose describes process structure, not individuals. Neutral.",
    },
    "playbook-step-title": {
      defaultClassification: "neutral",
      rationale: "Step labels describe actions, not people ('Schedule kickoff call'). Neutral.",
    },
    "playbook-step-owner": {
      defaultClassification: "neutral",
      rationale: "ownerRole is a role label ('Account Executive'), not a named person. Neutral.",
    },

    // --- Lineage domain ---
    "lineage-description": {
      defaultClassification: "sensitive",
      rationale:
        "Lineage edge descriptions may reference real entity names or counterpart details in causal context. Fabricate.",
    },

    // --- Identity / research-input domain ---
    "identity-company-name": {
      defaultClassification: "sensitive",
      verifiedPublicOverride: "neutral",
      syntheticGroundedOverride: "neutral",
      rationale:
        "The prospect's company name is sensitive when generated (fabricate a plausible placeholder). When provenance=verified-public the name is from the prospect's own public website. When provenance=synthetic-grounded the Gemini-synthesised name is credible and survives substitution (AC-21.1-2).",
    },
    "identity-url": {
      defaultClassification: "neutral",
      rationale:
        "A public URL is inherently public information. Always neutral regardless of provenance.",
    },

    // --- Generic metadata ---
    "metadata-generic": {
      defaultClassification: "sensitive",
      rationale:
        "Catch-all for free-form metadata records not covered by a more specific family. Fail-safe: always sensitive.",
    },
  },
});
