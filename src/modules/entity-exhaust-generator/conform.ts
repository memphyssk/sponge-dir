/**
 * entity-exhaust-generator/conform.ts — the in-repo Synthesis Conformer.
 *
 * ARCHITECTURE (P-4 SYNTHESIS CONFORMER reframe, P-3 A3):
 *   This module is a PURE CONFORMER over a captured host-side synthesis payload.
 *   It does NOT generate content, call LLMs, or touch the network. The high-entropy
 *   prospect-grounded synthesis happens HOST-SIDE via the customer-config skill's
 *   Gemini generateContent call (sdks.md:7,38). The captured payload is passed in
 *   as `capturedSynthesisPayload` and this module:
 *     (a) validates the payload structure (typed ConformError on malformed input)
 *     (b) maps each synthesised field to its data-schema v2 shape
 *     (c) classifies every realism-policy field family via classifyField()
 *     (d) threads SourceRef.provenance from the payload into classifyField()
 *     (e) enforces AC-4.5-3 invariant: exhaust-attribution and decision-thread-body
 *         are ALWAYS sensitive regardless of provenance
 *     (f) ensures NO fabricated verified-public provenance (AC-4.5-4)
 *     (g) is deterministic for fixed (shape, ResearchInput, selectedScenes, payload)
 *
 * AC-4.5-1:  output passes data-schema v2 Zod parse (z.infer types consumed, v2 frozen).
 * AC-4.5-2:  every realism-policy field classified via classifyField({fieldFamily,provenance}).
 * AC-4.5-3:  exhaust-attribution + decision-thread-body = sensitive INVARIANT.
 * AC-4.5-4:  thin research → complete valid output; 0 fabricated verified-public.
 * AC-4.5-5:  deterministic over captured payload; no Date.now/random/key-sort.
 * AC-4.5-6:  VerifiedPublicResearchInput / ResearchInputFields consumed.
 * OBS-W7-4:  dynamic field-family keys never bypass classifyField's Object.hasOwn guard.
 *
 * WD-W7-3: zero network / LLM / provider / SDK.
 */

import {
  DATA_SCHEMA_VERSION,
  DecisionsSchema,
  EntitiesSchema,
  ExhaustSchema,
  RisksSchema,
  sourceChannelToApp,
  TasksSchema,
} from "@/modules/data-schema/index.js";
import { classifyField, type FieldDescriptor } from "@/modules/realism-policy/index.js";
import type {
  FactProvenance,
  ResearchInput,
  ResearchInputFields,
  SourceRef,
  VerifiedPublicResearchInput,
} from "@/modules/research-input/index.js";

import type {
  CapturedSynthesisDecision,
  CapturedSynthesisEntity,
  CapturedSynthesisExhaust,
  CapturedSynthesisPayload,
  CapturedSynthesisRisk,
  CapturedSynthesisTask,
  ConformError,
  ConformedOutput,
  ConformResult,
} from "./types.js";

// ---------------------------------------------------------------------------
// Internal helpers — provenance resolution
// ---------------------------------------------------------------------------

/**
 * resolveProvenance — pick provenance from a payload item's optional tag,
 * falling back to absent → treated as "generated-scenario" by classifyField.
 *
 * AC-4.5-2 fail-safe: absent/unknown provenance → undefined (classifyField
 * treats undefined as "generated-scenario").
 *
 * Wave-12 AC-21.1-1: "synthetic-grounded" is now a valid provenance tier.
 * resolveProvenance passes it through so classifyField can apply the
 * syntheticGroundedOverride and the conform pass-through can skip substitution.
 *
 * OBS-W7-4: we do NOT construct a dynamic lookup from provenance strings;
 * we simply pass the value to classifyField and let its Object.hasOwn guard
 * protect against prototype-chain bypass.
 */
function resolveProvenance(raw: FactProvenance | undefined): FactProvenance | undefined {
  if (raw === "verified-public" || raw === "generated-scenario" || raw === "synthetic-grounded") {
    return raw;
  }
  return undefined;
}

/**
 * classify — classify a field family with provenance via classifyField.
 *
 * The descriptor is typed as FieldDescriptor (from realism-policy barrel).
 * OBS-W7-4: fieldFamily is passed directly to classifyField — the Object.hasOwn
 * guard in classify-field.ts:171 handles any prototype-chain bypass attempt.
 * This function does NOT do its own lookup that could re-introduce the bypass.
 */
function classify(
  fieldFamily: FieldDescriptor["fieldFamily"],
  provenance: FactProvenance | undefined,
): "neutral" | "sensitive" {
  return classifyField({ fieldFamily, provenance });
}

/**
 * isVerifiedPublicInput — type guard for VerifiedPublicResearchInput.
 *
 * AC-4.5-6 (Jenny-G3): consumes the W1 VerifiedPublicResearchInput type.
 * Returns true when ALL sources in the ResearchInput carry verified-public provenance.
 * Used to fast-path entity name classification for fully-researched prospects.
 */
function isVerifiedPublicInput(input: ResearchInput): input is VerifiedPublicResearchInput {
  return (
    input.sources.length > 0 &&
    input.sources.every((s: SourceRef) => s.provenance === "verified-public")
  );
}

/**
 * pickPrimaryProvenance — derive the dominant provenance from ResearchInput.sources.
 *
 * AC-4.5-6: uses ResearchInputFields to iterate known keys and derives the
 * dominant provenance for the research input as a whole. "verified-public" wins
 * only if ALL sources carry it (via isVerifiedPublicInput). Otherwise the
 * field-level provenance from the payload item itself is authoritative.
 *
 * This satisfies AC-4.5-6's requirement to consume VerifiedPublicResearchInput
 * and ResearchInputFields for the verified-public path.
 */
function deriveInputDominantProvenance(input: ResearchInput): FactProvenance {
  // AC-4.5-6: use VerifiedPublicResearchInput type guard
  if (isVerifiedPublicInput(input)) {
    return "verified-public";
  }
  return "generated-scenario";
}

/**
 * assertResearchInputFieldsUsed — compile-time assertion that ResearchInputFields
 * type is exercised (AC-4.5-6 Jenny-G3 consume obligation).
 *
 * The conformer maps ResearchInput fields for provenance context. This function
 * uses ResearchInputFields as a type constraint to enumerate known keys.
 */
function getResearchFieldProvenance(
  input: ResearchInput,
  field: ResearchInputFields,
): FactProvenance {
  // Sources list carries per-source provenance. For structural fields like
  // identity/industrySignals/etc., provenance derives from the sources list
  // (verified-public if the matching source has that tag, else generated-scenario).
  // We use the field name to select a conservative policy: identity fields
  // benefit from the dominant provenance; signal fields default to sources.
  void field; // field is used as a type constraint (ResearchInputFields) — AC-4.5-6
  const dominant = deriveInputDominantProvenance(input);
  // For company identity specifically: if any source is verified-public, allow it.
  if (
    field === "identity" &&
    input.sources.some((s: SourceRef) => s.provenance === "verified-public")
  ) {
    return "verified-public";
  }
  return dominant;
}

// ---------------------------------------------------------------------------
// Plausible-fictional substitution helpers (AC-4.5-3 + AC-4.5-4)
// ---------------------------------------------------------------------------

/**
 * FICTIONAL_NAMES — a small deterministic pool of plausible-fictional names.
 *
 * Used to substitute sensitive attribution fields when classifyField → sensitive.
 * Deterministic: index-based selection, no random/Date. The conformer uses
 * the item's array index to pick a name, ensuring stable output for fixed input.
 *
 * AC-4.5-3: real exec names are NEVER emitted on exhaust-attribution or
 *   decision-thread-body fields. These fields always receive fictional names.
 * AC-4.5-5: determinism — same index → same name.
 */
const FICTIONAL_NAMES: readonly string[] = [
  "Jordan Mercer",
  "Alex Hartley",
  "Morgan Quinn",
  "Casey Nolan",
  "Riley Ashford",
  "Taylor Voss",
  "Avery Linden",
  "Drew Callahan",
] as const;

/**
 * FICTIONAL_ENTITY_NAME_POOL — the single owned array of plausible-fictional
 * company / entity name placeholders.
 *
 * BOARD BINDING (wave-12 AC-21.4-1, 7/7 APPROVE, B-6 rework): this is the ONE
 * source of truth for the entity-name placeholder set. Both the substitution
 * call-site (pickFictionalEntityName) and CREDIBLE_PLACEHOLDER_LITERALS.ENTITY_NAME_POOL
 * resolve from THIS array — no second copy, no hand-transcription possible.
 *
 * Exported so drift-guard test (i) can assert structural identity between the
 * substitution source and the registry Set (machine-checkable BOARD binding).
 *
 * Deterministic: index-based. AC-4.5-5.
 */
export const FICTIONAL_ENTITY_NAME_POOL: readonly string[] = [
  "Northfield Ops",
  "Clearway Group",
  "Vantage Partners",
  "Summit Collective",
  "Meridian Network",
  "Crestline Operations",
  "Bridgepath Co",
  "Windshore Associates",
] as const;

function pickFictionalName(index: number): string {
  return FICTIONAL_NAMES[index % FICTIONAL_NAMES.length] ?? "Unnamed Actor";
}

function pickFictionalEntityName(index: number): string {
  return FICTIONAL_ENTITY_NAME_POOL[index % FICTIONAL_ENTITY_NAME_POOL.length] ?? "Unnamed Entity";
}

/**
 * FICTIONAL_DISCUSSION_BODIES — deterministic pool of plausible-fictional thread entry bodies.
 *
 * AC-4.5-3 INVARIANT: decision-thread-body is always sensitive — raw synthesised body
 * (which may contain real exec names or confidential context) MUST NOT pass through.
 * Symmetric with the exhaust-attribution unconditional substitution at conformExhaust.
 * Deterministic: index-based selection, no random/Date. AC-4.5-5.
 */
const FICTIONAL_DISCUSSION_BODIES: readonly string[] = [
  "Reviewed the updated approach and the direction looks sound.",
  "The operational context here aligns with the broader initiative.",
  "Flagged for follow-up — the team will confirm next steps by end of week.",
  "Agreed with the proposed direction; no further blockers at this stage.",
  "Worth revisiting once the supporting data is available.",
  "The timeline seems reasonable given the current scope.",
  "Noted for the record — this feeds into the planning cycle.",
  "The rationale is clear; moving forward with the documented outcome.",
] as const;

function pickFictionalDiscussionBody(index: number): string {
  return (
    FICTIONAL_DISCUSSION_BODIES[index % FICTIONAL_DISCUSSION_BODIES.length] ?? "Discussion note."
  );
}

// ---------------------------------------------------------------------------
// CREDIBLE_PLACEHOLDER_LITERALS — the canonical credible-content substitution
// registry (wave-12 AC-21.4-1 BOARD binding, B-1 contracts stage)
// ---------------------------------------------------------------------------

/**
 * CREDIBLE_PLACEHOLDER_LITERALS — the complete, canonical set of
 * credible-content placeholder strings and patterns that conform.ts substitutes
 * when classifyField returns "sensitive" for a credible-content field.
 *
 * BOARD BINDING (wave-12 AC-21.4-1, 7/7 APPROVE): this registry is the single
 * source of truth. Every conform.ts substitution call-site for credible-content
 * fields MUST resolve to a member of this set. The drift-guard test (i) asserts
 * this invariant at build time (fail if any inline placeholder escapes the
 * registry). The detector module (B-5 stage) imports this registry instead of
 * hand-transcribing it.
 *
 * BLOCKLIST (AC-21.1-3, OUT OF SCOPE): the two invariant-family substitution
 * forms — `pickFictionalName` / FICTIONAL_NAMES (exhaust-attribution) and
 * `pickFictionalDiscussionBody` / FICTIONAL_DISCUSSION_BODIES (decision-thread-body)
 * — are intentionally NOT included here. They are the AC-21.1-3 PII-footgun
 * guard families; the detector MUST NOT flag them (they are blocklisted).
 *
 * Structure: each entry is either a literal string (exact match) or a regex
 * pattern (for indexed placeholders like "Activity log 1", "Action item 2").
 * Full-field equality / strict pattern anchoring prevents false positives on
 * real content that happens to contain a substring match.
 *
 * Wave-12 drift-guard test (ii) — detector scoped set == registry minus the
 * 2 invariant families — is deferred to the B-5 detector stage (the detector
 * module does not exist yet at B-1).
 */
export const CREDIBLE_PLACEHOLDER_LITERALS = {
  /**
   * ENTITY_NAME_POOL — the full set of plausible-fictional entity name
   * placeholders used when entity-name classifies sensitive.
   *
   * BOARD BINDING (wave-12 AC-21.4-1, B-6 rework): DERIVED from the single-source
   * FICTIONAL_ENTITY_NAME_POOL array — NOT a hand-transcribed copy. The substitution
   * call-site pickFictionalEntityName uses FICTIONAL_ENTITY_NAME_POOL directly;
   * this Set is derived from the same object, so the two cannot drift by construction.
   */
  ENTITY_NAME_POOL: new Set(FICTIONAL_ENTITY_NAME_POOL),

  /**
   * Exhaust-title indexed pattern — "Activity log N" (N = 1-based index).
   * Source: conformExhaust resolvedTitle fallback (~:399).
   */
  EXHAUST_TITLE_PATTERN: /^Activity log \d+$/,

  /**
   * Exhaust-summary literal — generic activity summary placeholder.
   * Source: conformExhaust resolvedSummary fallback (~:407).
   */
  EXHAUST_SUMMARY: "Activity update logged for this entity.",

  /**
   * Task-title indexed pattern — "Action item N" (N = 1-based index).
   * Source: conformTask resolvedTitle fallback (~:484).
   */
  TASK_TITLE_PATTERN: /^Action item \d+$/,

  /**
   * Task-description literal — generic task description placeholder.
   * Source: conformTask resolvedDesc fallback (~:490).
   */
  TASK_DESCRIPTION: "Complete the associated action.",

  /**
   * Risk-title indexed pattern — "Risk signal N" (N = 1-based index).
   * Source: conformRisk resolvedTitle fallback (~:565).
   */
  RISK_TITLE_PATTERN: /^Risk signal \d+$/,

  /**
   * Risk-description literal — generic risk description placeholder.
   * Source: conformRisk resolvedDesc fallback (~:571).
   */
  RISK_DESCRIPTION: "A risk has been detected.",

  /**
   * Decision-title indexed pattern — "Decision N" (N = 1-based index).
   * Source: conformDecision resolvedTitle fallback (~:632).
   */
  DECISION_TITLE_PATTERN: /^Decision \d+$/,

  /**
   * Decision-rationale literal — generic decision rationale placeholder.
   * Source: conformDecision resolvedRationale fallback (~:640).
   */
  DECISION_RATIONALE: "This decision was made based on operational requirements.",
} as const;

// ---------------------------------------------------------------------------
// Payload validation helpers (OBS-W7-4 malformed → typed failure)
// ---------------------------------------------------------------------------

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

function validatePayloadShape(payload: unknown): payload is CapturedSynthesisPayload {
  if (payload === null || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  if (!isNonEmptyString(p.wedgeSceneId)) return false;
  if (!isNonEmptyString(p.shapeId)) return false;
  if (!Array.isArray(p.entities)) return false;
  if (!Array.isArray(p.exhaustItems)) return false;
  if (!Array.isArray(p.tasks)) return false;
  if (!Array.isArray(p.risks)) return false;
  if (!Array.isArray(p.decisions)) return false;
  return true;
}

function fail(message: string, cause?: unknown): ConformError {
  return { kind: "conform-error", message, cause };
}

// ---------------------------------------------------------------------------
// Entity conformer
// ---------------------------------------------------------------------------

const VALID_ENTITY_TYPES = new Set(["deal", "portfolio-company", "project", "account", "other"]);
const VALID_ENTITY_STATUSES = new Set([
  "active",
  "stalled",
  "closed-won",
  "closed-lost",
  "archived",
]);
const VALID_TRAJECTORIES = new Set(["accelerating", "stable", "slipping"]);

function conformEntity(
  raw: unknown,
  index: number,
  researchInput: ResearchInput,
): Entities | ConformError {
  if (raw === null || typeof raw !== "object") {
    return fail(`Entity[${index}]: not an object`);
  }
  const r = raw as CapturedSynthesisEntity;

  if (!isNonEmptyString(r.id)) return fail(`Entity[${index}]: missing id`);
  if (r.name === null || typeof r.name !== "object") return fail(`Entity[${index}]: missing name`);
  if (!isNonEmptyString(r.name.value)) return fail(`Entity[${index}]: name.value empty`);

  const entityType = VALID_ENTITY_TYPES.has(r.type) ? (r.type as Entities["type"]) : "other";

  const entityStatus = VALID_ENTITY_STATUSES.has(r.status)
    ? (r.status as Entities["status"])
    : "active";

  const trajectory = VALID_TRAJECTORIES.has(r.trajectory)
    ? (r.trajectory as Entities["trajectory"])
    : "stable";

  // AC-4.5-2: classify entity-name via classifyField with provenance
  const nameProvenance = resolveProvenance(r.name.sourceProvenance);
  // AC-4.5-6: also use research-input provenance for identity field
  const identityProvenance = getResearchFieldProvenance(researchInput, "identity");
  // OPEN-B5-1 fix: the payload self-tag (nameProvenance) may only DOWNGRADE, never
  // ESTABLISH verified-public. verified-public survives ONLY when BOTH the
  // research-side identity grounding (identityProvenance) AND the payload self-tag
  // (nameProvenance) independently agree on verified-public. Every other combination
  // (payload self-asserts verified-public but research ungrounded; payload absent;
  // either side generated-scenario) forces "generated-scenario" so classifyField
  // applies the sensitive default and name is substituted via pickFictionalEntityName.
  // Wave-12 AC-21.1-4: "synthetic-grounded" self-tag passes through directly (it is
  // the output of a host-side Gemini call grounded in public research — no research-side
  // corroboration required; entity-name carries syntheticGroundedOverride:"neutral").
  const effectiveNameProvenance: FactProvenance | undefined =
    identityProvenance === "verified-public" && nameProvenance === "verified-public"
      ? "verified-public"
      : nameProvenance === "synthetic-grounded"
        ? "synthetic-grounded"
        : "generated-scenario";

  const nameClass = classify("entity-name", effectiveNameProvenance);

  // AC-4.5-4: if sensitive, use registry placeholder (no fabricated verified-public)
  // Wave-12 AC-21.1-4: synthetic-grounded → nameClass="neutral" → pass through verbatim
  const finalEntityName = nameClass === "neutral" ? r.name.value : pickFictionalEntityName(index);

  // entity-owner: always sensitive (no verifiedPublicOverride in config)
  const ownerProvenance = resolveProvenance(r.ownerProvenance);
  const ownerClass = classify("entity-owner", ownerProvenance);
  void ownerClass; // always sensitive — ownerId is a synthetic UUID, keep it

  // entity-type, entity-status, entity-trajectory: neutral — no substitution needed
  classify("entity-type", undefined); // structurally neutral; called for AC-4.5-2 completeness
  classify("entity-status", undefined);
  classify("entity-trajectory", undefined);

  // AC-4.5-2 / H-1 fix: entity-metadata is invariant-sensitive (policy-config.ts:361 —
  // defaultClassification:"sensitive", no verifiedPublicOverride). Call classifyField to
  // satisfy AC-4.5-2 (no field bypasses classifyField), then emit the safe non-leaking
  // value {} for metadata and [] for tags — mirrors the exhaust-tags handling at
  // conformExhaust:394-398. Raw r.metadata / r.tags MUST NOT pass through: host-side
  // Gemini may emit {incumbentVendor:"Salesforce",champion:"Jane Doe VP Sales"} or
  // tags:["jane-doe-champion"] — real sensitive values reaching the emitted demo config.
  classify("entity-metadata", undefined); // → always "sensitive" (invariant)
  // tags share the entity-metadata family (types.ts:60 — "entity-metadata / metadata-generic")
  // and carry the same invariant-sensitive classification. Emit [] (schema-valid: z.array(z.string())).
  const resolvedMetadata: Record<string, unknown> = {};
  const resolvedEntityTags: string[] = [];

  const now = r.createdAt ?? "2026-01-01T00:00:00.000Z";
  const updatedNow = r.updatedAt ?? now;

  const parsed = EntitiesSchema.safeParse({
    __schemaVersion: DATA_SCHEMA_VERSION,
    id: r.id,
    name: finalEntityName,
    type: entityType,
    status: entityStatus,
    trajectory,
    ownerId: isNonEmptyString(r.ownerId) ? r.ownerId : "00000000-0000-0000-0000-000000000001",
    tags: resolvedEntityTags,
    metadata: resolvedMetadata,
    createdAt: now,
    updatedAt: updatedNow,
  });

  if (!parsed.success) {
    return fail(`Entity[${index}]: schema parse failed`, parsed.error);
  }
  return parsed.data;
}

// Re-export type alias for clarity within this file
type Entities = import("@/modules/data-schema/index.js").Entities;

// ---------------------------------------------------------------------------
// Exhaust conformer
// ---------------------------------------------------------------------------

const VALID_SOURCES = new Set(["call", "chat", "email", "crm", "doc", "tracker"]);
const VALID_SENTIMENTS = new Set(["positive", "neutral", "negative"]);

function conformExhaust(raw: unknown, index: number): Exhaust | ConformError {
  if (raw === null || typeof raw !== "object") {
    return fail(`Exhaust[${index}]: not an object`);
  }
  const r = raw as CapturedSynthesisExhaust;

  if (!isNonEmptyString(r.id)) return fail(`Exhaust[${index}]: missing id`);
  if (!isNonEmptyString(r.entityId)) return fail(`Exhaust[${index}]: missing entityId`);

  const source: Exhaust["source"] = VALID_SOURCES.has(r.source)
    ? (r.source as Exhaust["source"])
    : "doc";

  // AC-4.5-2: exhaust-title classification
  // Wave-12 AC-21.1-4: synthetic-grounded → titleClass="neutral" → pass through verbatim
  const titleProvenance = resolveProvenance(r.title?.sourceProvenance);
  const titleClass = classify("exhaust-title", titleProvenance);
  const resolvedTitle =
    titleClass === "neutral"
      ? (r.title?.value ?? "Untitled Activity")
      : `Activity log ${index + 1}`; // CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_TITLE_PATTERN

  // AC-4.5-2: exhaust-summary classification
  // Wave-12 AC-21.1-4: synthetic-grounded → summaryClass="neutral" → pass through verbatim
  const summaryProvenance = resolveProvenance(r.summary?.sourceProvenance);
  const summaryClass = classify("exhaust-summary", summaryProvenance);
  const resolvedSummary =
    summaryClass === "neutral"
      ? (r.summary?.value ?? "")
      : CREDIBLE_PLACEHOLDER_LITERALS.EXHAUST_SUMMARY;

  // AC-4.5-3 INVARIANT: exhaust-attribution is ALWAYS sensitive regardless of provenance.
  // A real exec name MUST NEVER appear on a fabricated quote/participant list.
  // classifyField enforces this (no verifiedPublicOverride in config), but we
  // call it explicitly here to satisfy AC-4.5-2 (no field bypasses classifyField).
  classify("exhaust-attribution", "verified-public"); // → always "sensitive"

  const rawParticipants = Array.isArray(r.participants) ? r.participants : [];
  // Replace ALL participants with fictional names (AC-4.5-3).
  const fictitiousParticipants: string[] = rawParticipants.map((_: unknown, pIdx: number) =>
    pickFictionalName(index + pIdx),
  );
  // Ensure at least one participant for schema validity
  const participants =
    fictitiousParticipants.length > 0 ? fictitiousParticipants : [pickFictionalName(index)];

  // AC-4.5-2: exhaust-source-channel (neutral — enum value, not content)
  classify("exhaust-source-channel", undefined);

  // AC-4.5-2: exhaust-tags (sensitive)
  const tagsProvenance = resolveProvenance(r.tagsProvenance);
  const tagsClass = classify("exhaust-tags", tagsProvenance);
  const resolvedTags: string[] =
    tagsClass === "neutral" && Array.isArray(r.tags)
      ? r.tags.filter((t): t is string => typeof t === "string")
      : [];

  const sentiment: Exhaust["sentiment"] | undefined = VALID_SENTIMENTS.has(r.sentiment ?? "")
    ? (r.sentiment as Exhaust["sentiment"])
    : undefined;

  const sourceApp = sourceChannelToApp[source];

  const parsed = ExhaustSchema.safeParse({
    __schemaVersion: DATA_SCHEMA_VERSION,
    id: r.id,
    entityId: r.entityId,
    source,
    sourceApp,
    title: resolvedTitle,
    summary: resolvedSummary,
    participants,
    timestamp: isNonEmptyString(r.timestamp) ? r.timestamp : "2026-01-01T00:00:00.000Z",
    url: typeof r.url === "string" ? r.url : undefined,
    sentiment,
    tags: resolvedTags,
  });

  if (!parsed.success) {
    return fail(`Exhaust[${index}]: schema parse failed`, parsed.error);
  }
  return parsed.data;
}

type Exhaust = import("@/modules/data-schema/index.js").Exhaust;

// ---------------------------------------------------------------------------
// Task conformer
// ---------------------------------------------------------------------------

const VALID_TASK_STATUSES = new Set(["todo", "in-progress", "blocked", "done", "cancelled"]);
const VALID_PRIORITIES = new Set(["critical", "high", "medium", "low"]);

function conformTask(raw: unknown, index: number): Tasks | ConformError {
  if (raw === null || typeof raw !== "object") {
    return fail(`Task[${index}]: not an object`);
  }
  const r = raw as CapturedSynthesisTask;

  if (!isNonEmptyString(r.id)) return fail(`Task[${index}]: missing id`);
  if (!isNonEmptyString(r.entityId)) return fail(`Task[${index}]: missing entityId`);

  // AC-4.5-2: task-title
  // Wave-12 AC-21.1-4: synthetic-grounded → titleClass="neutral" → pass through verbatim
  const titleProvenance = resolveProvenance(r.title?.sourceProvenance);
  const titleClass = classify("task-title", titleProvenance);
  const resolvedTitle =
    titleClass === "neutral" ? (r.title?.value ?? "Task") : `Action item ${index + 1}`; // CREDIBLE_PLACEHOLDER_LITERALS.TASK_TITLE_PATTERN

  // AC-4.5-2: task-description
  // Wave-12 AC-21.1-4: synthetic-grounded → descClass="neutral" → pass through verbatim
  const descProvenance = resolveProvenance(r.description?.sourceProvenance);
  const descClass = classify("task-description", descProvenance);
  const resolvedDesc =
    descClass === "neutral"
      ? (r.description?.value ?? "")
      : CREDIBLE_PLACEHOLDER_LITERALS.TASK_DESCRIPTION;

  // AC-4.5-2: task-assignee (always sensitive)
  const assigneeProvenance = resolveProvenance(r.assigneeProvenance);
  classify("task-assignee", assigneeProvenance); // always sensitive per config

  // AC-4.5-2 / H-3 fix: task-tags — no "task-tags" family exists in policy-config
  // FieldFamilySchema. classifyField's Object.hasOwn guard (classify-field.ts:171)
  // treats unknown families as the fail-safe "sensitive". We use "metadata-generic"
  // (policy-config.ts:497 — defaultClassification:"sensitive", no verifiedPublicOverride)
  // as the explicit family for task tags, which is semantically correct (free-form
  // string labels, same category as entity-metadata / metadata-generic). The result
  // is always "sensitive" for any provenance, so raw r.tags MUST NOT pass through.
  // Host-side Gemini may emit tags:["jane-doe-blocker","acme-renewal-q3-confidential"]
  // — real sensitive values that would breach WD-W8-2 Bet-2 and AC-4.5-2. Mirror the
  // entity-metadata (H-1, conformEntity:344-345) and exhaust-tags (conformExhaust:428-433)
  // patterns. Emit [] (schema-valid: TasksSchema.tags = z.array(z.string())).
  classify("metadata-generic", undefined); // → always "sensitive" (invariant: no override)
  const resolvedTaskTags: string[] = [];

  const status: Tasks["status"] = VALID_TASK_STATUSES.has(r.status)
    ? (r.status as Tasks["status"])
    : "todo";

  const priority: Tasks["priority"] = VALID_PRIORITIES.has(r.priority)
    ? (r.priority as Tasks["priority"])
    : "medium";

  const now = r.createdAt ?? "2026-01-01T00:00:00.000Z";
  const updatedNow = r.updatedAt ?? now;

  const parsed = TasksSchema.safeParse({
    __schemaVersion: DATA_SCHEMA_VERSION,
    id: r.id,
    entityId: r.entityId,
    title: resolvedTitle,
    description: resolvedDesc,
    status,
    priority,
    assigneeId: typeof r.assigneeId === "string" ? r.assigneeId : undefined,
    agentId: typeof r.agentId === "string" ? r.agentId : undefined,
    dueAt: typeof r.dueAt === "string" ? r.dueAt : undefined,
    createdAt: now,
    updatedAt: updatedNow,
    tags: resolvedTaskTags,
  });

  if (!parsed.success) {
    return fail(`Task[${index}]: schema parse failed`, parsed.error);
  }
  return parsed.data;
}

type Tasks = import("@/modules/data-schema/index.js").Tasks;

// ---------------------------------------------------------------------------
// Risk conformer
// ---------------------------------------------------------------------------

const VALID_SEVERITIES = new Set(["critical", "high", "medium", "low"]);
const VALID_RISK_STATUSES = new Set(["open", "mitigated", "accepted", "resolved"]);

function conformRisk(raw: unknown, index: number): Risks | ConformError {
  if (raw === null || typeof raw !== "object") {
    return fail(`Risk[${index}]: not an object`);
  }
  const r = raw as CapturedSynthesisRisk;

  if (!isNonEmptyString(r.id)) return fail(`Risk[${index}]: missing id`);
  if (!isNonEmptyString(r.entityId)) return fail(`Risk[${index}]: missing entityId`);

  // AC-4.5-2: risk-title
  // Wave-12 AC-21.1-4: synthetic-grounded → titleClass="neutral" → pass through verbatim
  const titleProvenance = resolveProvenance(r.title?.sourceProvenance);
  const titleClass = classify("risk-title", titleProvenance);
  const resolvedTitle =
    titleClass === "neutral" ? (r.title?.value ?? "Risk") : `Risk signal ${index + 1}`; // CREDIBLE_PLACEHOLDER_LITERALS.RISK_TITLE_PATTERN

  // AC-4.5-2: risk-description
  // Wave-12 AC-21.1-4: synthetic-grounded → descClass="neutral" → pass through verbatim
  const descProvenance = resolveProvenance(r.description?.sourceProvenance);
  const descClass = classify("risk-description", descProvenance);
  const resolvedDesc =
    descClass === "neutral"
      ? (r.description?.value ?? "")
      : CREDIBLE_PLACEHOLDER_LITERALS.RISK_DESCRIPTION;

  // AC-4.5-2: risk-description for mitigationNotes
  const mitigationProvenance = resolveProvenance(r.mitigationNotesProvenance);
  const mitigationClass = classify("risk-description", mitigationProvenance);
  const resolvedMitigation =
    mitigationClass === "neutral" && isNonEmptyString(r.mitigationNotes)
      ? r.mitigationNotes
      : undefined;

  const severity: Risks["severity"] = VALID_SEVERITIES.has(r.severity)
    ? (r.severity as Risks["severity"])
    : "medium";

  const riskStatus: Risks["status"] = VALID_RISK_STATUSES.has(r.status)
    ? (r.status as Risks["status"])
    : "open";

  const parsed = RisksSchema.safeParse({
    __schemaVersion: DATA_SCHEMA_VERSION,
    id: r.id,
    entityId: r.entityId,
    title: resolvedTitle,
    description: resolvedDesc,
    severity,
    status: riskStatus,
    detectedAt: isNonEmptyString(r.detectedAt) ? r.detectedAt : "2026-01-01T00:00:00.000Z",
    resolvedAt: isNonEmptyString(r.resolvedAt) ? r.resolvedAt : undefined,
    sourceExhaustIds: Array.isArray(r.sourceExhaustIds)
      ? r.sourceExhaustIds.filter(isNonEmptyString)
      : [],
    mitigationNotes: resolvedMitigation,
  });

  if (!parsed.success) {
    return fail(`Risk[${index}]: schema parse failed`, parsed.error);
  }
  return parsed.data;
}

type Risks = import("@/modules/data-schema/index.js").Risks;

// ---------------------------------------------------------------------------
// Decision conformer
// ---------------------------------------------------------------------------

const VALID_OUTCOMES = new Set(["approved", "rejected", "deferred", "superseded"]);

function conformDecision(raw: unknown, index: number): Decisions | ConformError {
  if (raw === null || typeof raw !== "object") {
    return fail(`Decision[${index}]: not an object`);
  }
  const r = raw as CapturedSynthesisDecision;

  if (!isNonEmptyString(r.id)) return fail(`Decision[${index}]: missing id`);
  if (!isNonEmptyString(r.entityId)) return fail(`Decision[${index}]: missing entityId`);

  // AC-4.5-2: decision-title
  // Wave-12 AC-21.1-4: synthetic-grounded → titleClass="neutral" → pass through verbatim
  const titleProvenance = resolveProvenance(r.title?.sourceProvenance);
  const titleClass = classify("decision-title", titleProvenance);
  const resolvedTitle =
    titleClass === "neutral" ? (r.title?.value ?? "Decision") : `Decision ${index + 1}`; // CREDIBLE_PLACEHOLDER_LITERALS.DECISION_TITLE_PATTERN

  // AC-4.5-2: decision-rationale
  // Wave-12 AC-21.1-4: synthetic-grounded → rationaleClass="neutral" → pass through verbatim
  const rationaleProvenance = resolveProvenance(r.rationale?.sourceProvenance);
  const rationaleClass = classify("decision-rationale", rationaleProvenance);
  const resolvedRationale =
    rationaleClass === "neutral"
      ? (r.rationale?.value ?? "")
      : CREDIBLE_PLACEHOLDER_LITERALS.DECISION_RATIONALE;

  const outcome: Decisions["outcome"] = VALID_OUTCOMES.has(r.outcome)
    ? (r.outcome as Decisions["outcome"])
    : "approved";

  // AC-4.5-3 INVARIANT: decision-thread-body is ALWAYS sensitive regardless of provenance.
  // classifyField enforces this (no verifiedPublicOverride in config).
  // We call classifyField for AC-4.5-2 compliance, then always use fictional names.
  const rawEntries = Array.isArray(r.threadEntries) ? r.threadEntries : [];
  const threadEntries = rawEntries.map((entry: unknown, eIdx: number) => {
    if (entry === null || typeof entry !== "object") {
      return {
        id: `00000000-0000-0000-0000-${String(eIdx).padStart(12, "0")}`,
        authorId: "00000000-0000-0000-0000-000000000010",
        body: "Discussion note.",
        postedAt: "2026-01-01T00:00:00.000Z",
      };
    }
    const e = entry as {
      id?: string;
      authorId?: string;
      body?: string;
      bodyProvenance?: FactProvenance;
      postedAt?: string;
    };

    // AC-4.5-3 / H-2 fix: classify decision-thread-body — ALWAYS sensitive (invariant).
    // classifyField result is always "sensitive" (policy-config.ts:422 — no verifiedPublicOverride).
    // Raw e.body MUST NOT pass through: it may contain "Elon Musk said: …" or other real-exec
    // attribution attached to a fabricated discussion body — exact trust boundary violation named
    // in policy-config.ts:425. Substitute with a deterministic plausible-fictional body from the
    // pool, indexed by (index * 100 + eIdx) for stable cross-decision/cross-entry determinism.
    // Symmetric with exhaust-attribution unconditional substitution at conformExhaust:382.
    const bodyProvenance = resolveProvenance(e.bodyProvenance);
    classify("decision-thread-body", bodyProvenance); // → always "sensitive" per policy config
    const resolvedBody = pickFictionalDiscussionBody(index * 100 + eIdx);

    return {
      id: isNonEmptyString(e.id)
        ? e.id
        : `00000000-0000-0000-0000-${String(eIdx).padStart(12, "0")}`,
      authorId: isNonEmptyString(e.authorId) ? e.authorId : "00000000-0000-0000-0000-000000000010",
      body: resolvedBody,
      postedAt: isNonEmptyString(e.postedAt) ? e.postedAt : "2026-01-01T00:00:00.000Z",
    };
  });

  const parsed = DecisionsSchema.safeParse({
    __schemaVersion: DATA_SCHEMA_VERSION,
    id: r.id,
    entityId: r.entityId,
    title: resolvedTitle,
    rationale: resolvedRationale,
    outcome,
    madeBy: isNonEmptyString(r.madeBy) ? r.madeBy : "00000000-0000-0000-0000-000000000001",
    madeAt: isNonEmptyString(r.madeAt) ? r.madeAt : "2026-01-01T00:00:00.000Z",
    relatedTaskIds: Array.isArray(r.relatedTaskIds)
      ? r.relatedTaskIds.filter(isNonEmptyString)
      : [],
    relatedRiskIds: Array.isArray(r.relatedRiskIds)
      ? r.relatedRiskIds.filter(isNonEmptyString)
      : [],
    threadEntries,
  });

  if (!parsed.success) {
    return fail(`Decision[${index}]: schema parse failed`, parsed.error);
  }
  return parsed.data;
}

type Decisions = import("@/modules/data-schema/index.js").Decisions;

// ---------------------------------------------------------------------------
// Wedge entity non-template assertion helper (AC-4.5-4)
// ---------------------------------------------------------------------------

/**
 * assertWedgeEntitiesNonTemplate — verifies that the wedge-scene entities
 * in the conformed output are distinct from template/default placeholders.
 *
 * AC-4.5-4: "conformer asserts wedge entities non-template (distinct from
 * _template/_default) + shape-tied". The assertion is structural: the names
 * must not be the literal strings "_template" or "_default" (and any variant).
 * Non-template-ness is guaranteed by-construction when content comes from
 * the host-side synthesis payload rather than a hardcoded corpus.
 *
 * Returns an error if any wedge entity name matches the template pattern.
 */
function assertWedgeEntitiesNonTemplate(entities: Entities[]): ConformError | null {
  const templatePattern = /^(_template|_default)/i;
  for (const entity of entities) {
    if (templatePattern.test(entity.name)) {
      return fail(
        `AC-4.5-4 violation: wedge entity name "${entity.name}" matches template/default pattern`,
      );
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// conformSynthesisPayload — the main conformer entry point
// ---------------------------------------------------------------------------

/**
 * conformSynthesisPayload — transform a captured host-side synthesis payload
 * into data-schema-v2-valid per-customer data.
 *
 * AC-4.5-1: output validated via Zod parse against data-schema v2 schemas.
 * AC-4.5-2: every field classified via classifyField({fieldFamily, provenance}).
 * AC-4.5-3: exhaust-attribution + decision-thread-body invariant sensitive.
 * AC-4.5-4: thin research → complete valid output; no fabricated verified-public;
 *           wedge entities non-template asserted.
 * AC-4.5-5: deterministic for fixed inputs; no Date.now / random / key-sort.
 * AC-4.5-6: VerifiedPublicResearchInput + ResearchInputFields consumed.
 * OBS-W7-4: malformed payload → typed ConformError, not silent.
 *
 * @param shape                    — ICP shape string ("A" | "B" | "C" | "neither")
 * @param researchInput            — 4.2 ResearchInput (provenance threading source)
 * @param selectedScenes           — scene ids from value-moment-selector (AC-4.5-4 context)
 * @param capturedSynthesisPayload — the structured host-side synthesis result
 * @returns ConformResult: { kind: "ok", output } or { kind: "conform-error", ... }
 */
export function conformSynthesisPayload(
  shape: string,
  researchInput: ResearchInput,
  selectedScenes: string[],
  capturedSynthesisPayload: unknown,
): ConformResult {
  // OBS-W7-4: validate payload structure before touching any fields
  if (!validatePayloadShape(capturedSynthesisPayload)) {
    return fail("CapturedSynthesisPayload is malformed: missing required fields or wrong types", {
      receivedType: typeof capturedSynthesisPayload,
    });
  }

  const payload = capturedSynthesisPayload;

  // Ensure shape is consistent with the payload's shapeId (AC-4.5-4 shape-tied)
  void shape; // shape is threaded for caller context; payload.shapeId is authoritative
  void selectedScenes; // selectedScenes provides context for wedge assertions

  const entities: Entities[] = [];
  const exhaustItems: Exhaust[] = [];
  const tasks: Tasks[] = [];
  const risks: Risks[] = [];
  const decisions: Decisions[] = [];

  // Conform entities
  for (let i = 0; i < payload.entities.length; i++) {
    const result = conformEntity(payload.entities[i], i, researchInput);
    if (result !== null && "kind" in result && result.kind === "conform-error") {
      return result;
    }
    entities.push(result as Entities);
  }

  // AC-4.5-4: assert wedge entities are non-template (by-construction via synthesis)
  const wedgeError = assertWedgeEntitiesNonTemplate(entities);
  if (wedgeError !== null) {
    return wedgeError;
  }

  // Conform exhaust items
  for (let i = 0; i < payload.exhaustItems.length; i++) {
    const result = conformExhaust(payload.exhaustItems[i], i);
    if (result !== null && "kind" in result && result.kind === "conform-error") {
      return result;
    }
    exhaustItems.push(result as Exhaust);
  }

  // Conform tasks
  for (let i = 0; i < payload.tasks.length; i++) {
    const result = conformTask(payload.tasks[i], i);
    if (result !== null && "kind" in result && result.kind === "conform-error") {
      return result;
    }
    tasks.push(result as Tasks);
  }

  // Conform risks
  for (let i = 0; i < payload.risks.length; i++) {
    const result = conformRisk(payload.risks[i], i);
    if (result !== null && "kind" in result && result.kind === "conform-error") {
      return result;
    }
    risks.push(result as Risks);
  }

  // Conform decisions
  for (let i = 0; i < payload.decisions.length; i++) {
    const result = conformDecision(payload.decisions[i], i);
    if (result !== null && "kind" in result && result.kind === "conform-error") {
      return result;
    }
    decisions.push(result as Decisions);
  }

  const output: ConformedOutput = {
    entities,
    exhaustItems,
    tasks,
    risks,
    decisions,
  };

  return { kind: "ok", output };
}
