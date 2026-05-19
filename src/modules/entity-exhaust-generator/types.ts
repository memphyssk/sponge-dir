/**
 * entity-exhaust-generator/types.ts — module-private types.
 *
 * Defines CapturedSynthesisPayload: the structured shape this conformer expects
 * from host-side Gemini synthesis. This type is PRIVATE to this module (behind
 * its own barrel only — modules.md:52). It is NOT a cross-module shared contract.
 *
 * Architecture (P-4 SYNTHESIS CONFORMER reframe):
 *   The high-entropy, prospect-grounded synthesis of entities/exhaust/tasks/risks/
 *   decisions happens HOST-SIDE via the customer-config skill's Gemini generateContent
 *   call (sdks.md:7,38). This module takes the parsed, CAPTURED synthesis payload
 *   as input — symmetric with how 4.2's research-adapter takes the captured Gemini
 *   research payload. The in-repo conformer is a pure function over that captured
 *   input; it never calls any LLM or network API directly.
 *
 * CapturedSynthesisPayload shape contract:
 *   Each item carries a `sourceProvenance` field (FactProvenance) threaded from the
 *   originating research fact's SourceRef.provenance. When absent → the conformer
 *   treats it as "generated-scenario" (fail-safe per AC-4.5-2). The host-side skill
 *   is responsible for populating sourceProvenance from the ResearchInput.sources
 *   list; the in-repo conformer does NOT fabricate provenance.
 *
 * WD-W8-2 provenance threading: every payload item MUST carry sourceProvenance so
 *   the conformer can thread it into classifyField({fieldFamily, provenance}).
 *
 * WD-W7-3: zero network / LLM / provider / SDK — this file is pure type declarations.
 */

import type { FactProvenance } from "@/modules/research-input/index.js";

// ---------------------------------------------------------------------------
// Shared building block: provenance-tagged string value
// ---------------------------------------------------------------------------

/**
 * ProvenanceTaggedString — a string value with its originating provenance tag.
 *
 * `value`            — the synthesised string content.
 * `sourceProvenance` — the FactProvenance of the originating research fact.
 *   When absent the conformer applies the fail-safe: treat as "generated-scenario".
 */
export type ProvenanceTaggedString = {
  value: string;
  sourceProvenance?: FactProvenance;
};

// ---------------------------------------------------------------------------
// CapturedSynthesisEntity — one synthesised entity from the host-side payload
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisEntity — a single synthesised entity item in the payload.
 *
 * `id`         — stable UUID string assigned by the host-side synthesis.
 * `name`       — entity display name (field family: entity-name).
 * `type`       — entity type enum value (field family: entity-type).
 * `status`     — entity status enum value (field family: entity-status).
 * `trajectory` — momentum direction (field family: entity-trajectory).
 * `ownerId`    — synthesised owner UUID (field family: entity-owner).
 * `tags`       — string array of tags (field family: entity-metadata / metadata-generic).
 * `metadata`   — free-form key-value map (field family: entity-metadata).
 * `createdAt`  — ISO datetime string.
 * `updatedAt`  — ISO datetime string.
 *
 * `nameProvenance` — provenance of the entity name field (entity-name family).
 * `ownerProvenance`— provenance of the owner field (entity-owner family).
 */
export type CapturedSynthesisEntity = {
  id: string;
  name: ProvenanceTaggedString;
  type: string;
  status: string;
  trajectory: string;
  ownerId: string;
  ownerProvenance?: FactProvenance;
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// CapturedSynthesisExhaust — one synthesised exhaust artifact
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisExhaust — a single synthesised exhaust artifact.
 *
 * `title`        — artifact title (field family: exhaust-title).
 * `summary`      — prose digest (field family: exhaust-summary).
 * `participants` — participant list (field family: exhaust-attribution — INVARIANT sensitive).
 * `source`       — channel enum value (field family: exhaust-source-channel).
 * `tags`         — tag array (field family: exhaust-tags).
 * `sentiment`    — optional sentiment string.
 * `url`          — optional URL string.
 *
 * AC-4.5-3 INVARIANT: exhaust-attribution (participants) is ALWAYS sensitive
 *   regardless of sourceProvenance — the conformer enforces this unconditionally.
 */
export type CapturedSynthesisExhaust = {
  id: string;
  entityId: string;
  source: string;
  title: ProvenanceTaggedString;
  summary: ProvenanceTaggedString;
  participants: string[];
  participantsProvenance?: FactProvenance;
  timestamp: string;
  url?: string;
  sentiment?: string;
  tags: string[];
  tagsProvenance?: FactProvenance;
};

// ---------------------------------------------------------------------------
// CapturedSynthesisTask — one synthesised task
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisTask — a single synthesised task item.
 *
 * `title`       — task headline (field family: task-title).
 * `description` — prose detail (field family: task-description).
 * `assigneeId`  — optional assignee UUID (field family: task-assignee).
 * `priority`    — priority enum value.
 * `status`      — task status enum value.
 */
export type CapturedSynthesisTask = {
  id: string;
  entityId: string;
  title: ProvenanceTaggedString;
  description: ProvenanceTaggedString;
  status: string;
  priority: string;
  assigneeId?: string;
  assigneeProvenance?: FactProvenance;
  agentId?: string;
  dueAt?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
};

// ---------------------------------------------------------------------------
// CapturedSynthesisRisk — one synthesised risk
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisRisk — a single synthesised risk signal.
 *
 * `title`           — risk headline (field family: risk-title).
 * `description`     — prose detail (field family: risk-description).
 * `mitigationNotes` — optional mitigation prose (field family: risk-description).
 * `severity`        — severity enum value.
 * `status`          — risk status enum value.
 */
export type CapturedSynthesisRisk = {
  id: string;
  entityId: string;
  title: ProvenanceTaggedString;
  description: ProvenanceTaggedString;
  severity: string;
  status: string;
  detectedAt: string;
  resolvedAt?: string;
  sourceExhaustIds: string[];
  mitigationNotes?: string;
  mitigationNotesProvenance?: FactProvenance;
};

// ---------------------------------------------------------------------------
// CapturedSynthesisDecision — one synthesised decision record
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisDecision — a single synthesised decision.
 *
 * `title`    — decision subject (field family: decision-title).
 * `rationale`— reasoning prose (field family: decision-rationale).
 * `outcome`  — outcome enum value.
 * `madeBy`   — author UUID (a synthetic UUID; plausible-fictional).
 * `threadEntries` — discussion entries (field family: decision-thread-body — INVARIANT sensitive).
 *
 * AC-4.5-3 INVARIANT: decision-thread-body is ALWAYS sensitive regardless of
 *   sourceProvenance — the conformer enforces this unconditionally.
 */
export type CapturedSynthesisDecisionThreadEntry = {
  id: string;
  authorId: string;
  body: string;
  bodyProvenance?: FactProvenance;
  postedAt: string;
};

export type CapturedSynthesisDecision = {
  id: string;
  entityId: string;
  title: ProvenanceTaggedString;
  rationale: ProvenanceTaggedString;
  outcome: string;
  madeBy: string;
  madeAt: string;
  relatedTaskIds: string[];
  relatedRiskIds: string[];
  threadEntries: CapturedSynthesisDecisionThreadEntry[];
};

// ---------------------------------------------------------------------------
// CapturedSynthesisPayload — the top-level host-side synthesis result
// ---------------------------------------------------------------------------

/**
 * CapturedSynthesisPayload — the structured shape this conformer expects from
 * the host-side Gemini synthesis call.
 *
 * PRIVATE to this module — not re-exported through any cross-module barrel.
 * The host-side skill populates this by calling Gemini generateContent with a
 * structured-output prompt, then the resulting JSON is parsed into this shape
 * before being passed to conformSynthesisPayload().
 *
 * `wedgeSceneId`  — the catalog ID of the wedge scene (must be "processes" for
 *   Shape B / C; the host-side synthesis aligns its entity/exhaust content with
 *   this scene). The conformer asserts that wedge entities are non-template
 *   (AC-4.5-4).
 *
 * `shapeId`       — ICP shape identifier ("A" | "B" | "C" | "neither").
 *   Threaded to provenance-honest labeling decisions in the conformer.
 *
 * `entities`      — synthesised entity items.
 * `exhaustItems`  — synthesised exhaust artifacts.
 * `tasks`         — synthesised tasks.
 * `risks`         — synthesised risk signals.
 * `decisions`     — synthesised decisions.
 *
 * Malformed payload (wrong types, missing required fields) → typed conformer
 *   failure (ConformError) rather than silent partial output (OBS-W7-4).
 */
export type CapturedSynthesisPayload = {
  wedgeSceneId: string;
  shapeId: string;
  entities: CapturedSynthesisEntity[];
  exhaustItems: CapturedSynthesisExhaust[];
  tasks: CapturedSynthesisTask[];
  risks: CapturedSynthesisRisk[];
  decisions: CapturedSynthesisDecision[];
};

// ---------------------------------------------------------------------------
// ConformResult — the typed output of conformSynthesisPayload
// ---------------------------------------------------------------------------

import type { Decisions, Entities, Exhaust, Risks, Tasks } from "@/modules/data-schema/index.js";

/**
 * ConformedOutput — data-schema-v2-valid output from the conformer.
 *
 * All arrays are z.infer types from data-schema v2 (BOARD-V-2 frozen).
 * This is the shape that validate-configs checks against the Zod schemas.
 */
export type ConformedOutput = {
  entities: Entities[];
  exhaustItems: Exhaust[];
  tasks: Tasks[];
  risks: Risks[];
  decisions: Decisions[];
};

/**
 * ConformError — typed failure from the conformer.
 *
 * Returned when the captured synthesis payload is malformed, or when a
 * required field cannot be conformed to the data-schema v2 shape.
 * The conformer NEVER returns silent partial output on malformed input.
 *
 * `kind`    — discriminant: always "conform-error".
 * `message` — human-readable description of the failure.
 * `cause`   — optional structured cause for programmatic inspection.
 */
export type ConformError = {
  kind: "conform-error";
  message: string;
  cause?: unknown;
};

/**
 * ConformResult — discriminated union: success or typed failure.
 *
 * Callers pattern-match on `result.kind` before accessing the output.
 */
export type ConformResult = { kind: "ok"; output: ConformedOutput } | ConformError;
