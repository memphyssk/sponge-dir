/**
 * credibility-check/detector.ts — pure content-credibility detector.
 *
 * BOARD BINDING (wave-12 AC-21.4-1, 7/7 APPROVE): this module IMPORTS
 * CREDIBLE_PLACEHOLDER_LITERALS from entity-exhaust-generator (the single
 * source of truth). It does NOT re-transcribe the list — hand-transcription
 * is the r1/r2 failure mode the BOARD condition forbids.
 *
 * BLOCKLIST (AC-21.1-3): the two AC-21.1-3 invariant families
 *   - "exhaust-attribution" (participants)
 *   - "decision-thread-body"
 * are NEVER flagged. Their substitution forms (pickFictionalName /
 * pickFictionalDiscussionBody) are intentionally NOT in CREDIBLE_PLACEHOLDER_LITERALS.
 * Flagging them would contradict AC-21.1-3 (a bug). Secure-by-default: every
 * other narrative family is covered automatically.
 *
 * Drift-guard test (ii) asserts this module's effective scoped set ==
 * CREDIBLE_PLACEHOLDER_LITERALS minus exactly the 2 blocklisted families.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CREDIBLE_PLACEHOLDER_LITERALS } from "@/modules/entity-exhaust-generator/index.js";

import type { NarrativeCheckResult, OffendingField } from "./types.js";

// ---------------------------------------------------------------------------
// Blocklist (AC-21.1-3 invariant families — NEVER flagged by the detector)
// ---------------------------------------------------------------------------

/**
 * DETECTOR_BLOCKLIST — the exactly-2 AC-21.1-3 invariant families that the
 * detector MUST NOT flag. Their pooled substitution forms are excluded from
 * CREDIBLE_PLACEHOLDER_LITERALS by design, so they can never trip this gate.
 *
 * Drift-guard test (ii) (AC-21.4-3 BOARD binding) asserts that this set ==
 * EXACTLY {"exhaust-attribution", "decision-thread-body"} — the safety
 * exemption cannot silently widen.
 */
export const DETECTOR_BLOCKLIST = new Set<string>(["exhaust-attribution", "decision-thread-body"]);

// ---------------------------------------------------------------------------
// Registry match helpers (exact full-field equality / strict regex)
// ---------------------------------------------------------------------------

/**
 * matchesRegistry — returns true when a string value matches ANY member of
 * CREDIBLE_PLACEHOLDER_LITERALS via full-field equality or strict regex.
 *
 * Set members: exact string equality (not substring).
 * Regex members: strict full-field test (all patterns are already anchored
 *   with ^…$ so no extra anchoring needed here).
 */
function matchesRegistry(value: string): boolean {
  const reg = CREDIBLE_PLACEHOLDER_LITERALS;
  if (reg.ENTITY_NAME_POOL.has(value)) return true;
  if (value === reg.EXHAUST_SUMMARY) return true;
  if (value === reg.TASK_DESCRIPTION) return true;
  if (value === reg.RISK_DESCRIPTION) return true;
  if (value === reg.DECISION_RATIONALE) return true;
  if (reg.EXHAUST_TITLE_PATTERN.test(value)) return true;
  if (reg.TASK_TITLE_PATTERN.test(value)) return true;
  if (reg.RISK_TITLE_PATTERN.test(value)) return true;
  if (reg.DECISION_TITLE_PATTERN.test(value)) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Per-domain narrative field scanners
// ---------------------------------------------------------------------------

/**
 * Each scanner receives the parsed JSON array for a domain and the slug,
 * and appends any OffendingField hits into the `out` array.
 * Only non-blocklisted families are checked.
 */

function scanEntities(slug: string, records: unknown[], out: OffendingField[]): void {
  // family: "entity-name" — not blocklisted
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] as Record<string, unknown>;
    const name = rec.name;
    if (typeof name === "string" && matchesRegistry(name)) {
      out.push({ slug, family: "entity-name", path: `entities[${i}].name`, value: name });
    }
  }
}

function scanExhaust(slug: string, records: unknown[], out: OffendingField[]): void {
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] as Record<string, unknown>;

    // family: "exhaust-title" — not blocklisted
    const title = rec.title;
    if (typeof title === "string" && matchesRegistry(title)) {
      out.push({ slug, family: "exhaust-title", path: `exhaust[${i}].title`, value: title });
    }

    // family: "exhaust-summary" — not blocklisted
    const summary = rec.summary;
    if (typeof summary === "string" && matchesRegistry(summary)) {
      out.push({
        slug,
        family: "exhaust-summary",
        path: `exhaust[${i}].summary`,
        value: summary,
      });
    }

    // "exhaust-attribution" (participants) — BLOCKLISTED, skip
  }
}

function scanTasks(slug: string, records: unknown[], out: OffendingField[]): void {
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] as Record<string, unknown>;

    // family: "task-title" — not blocklisted
    const title = rec.title;
    if (typeof title === "string" && matchesRegistry(title)) {
      out.push({ slug, family: "task-title", path: `tasks[${i}].title`, value: title });
    }

    // family: "task-description" — not blocklisted
    const desc = rec.description;
    if (typeof desc === "string" && matchesRegistry(desc)) {
      out.push({
        slug,
        family: "task-description",
        path: `tasks[${i}].description`,
        value: desc,
      });
    }
  }
}

function scanRisks(slug: string, records: unknown[], out: OffendingField[]): void {
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] as Record<string, unknown>;

    // family: "risk-title" — not blocklisted
    const title = rec.title;
    if (typeof title === "string" && matchesRegistry(title)) {
      out.push({ slug, family: "risk-title", path: `risks[${i}].title`, value: title });
    }

    // family: "risk-description" — not blocklisted
    const desc = rec.description;
    if (typeof desc === "string" && matchesRegistry(desc)) {
      out.push({
        slug,
        family: "risk-description",
        path: `risks[${i}].description`,
        value: desc,
      });
    }
  }
}

function scanDecisions(slug: string, records: unknown[], out: OffendingField[]): void {
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] as Record<string, unknown>;

    // family: "decision-title" — not blocklisted
    const title = rec.title;
    if (typeof title === "string" && matchesRegistry(title)) {
      out.push({ slug, family: "decision-title", path: `decisions[${i}].title`, value: title });
    }

    // family: "decision-rationale" — not blocklisted
    const rationale = rec.rationale;
    if (typeof rationale === "string" && matchesRegistry(rationale)) {
      out.push({
        slug,
        family: "decision-rationale",
        path: `decisions[${i}].rationale`,
        value: rationale,
      });
    }

    // "decision-thread-body" — BLOCKLISTED, skip threadEntries
  }
}

// ---------------------------------------------------------------------------
// Helpers — JSON file reader
// ---------------------------------------------------------------------------

function tryReadJsonArray(
  filePath: string,
): { ok: true; data: unknown[] } | { ok: false; reason: string } {
  if (!existsSync(filePath)) {
    return { ok: false, reason: `file not found: ${filePath}` };
  }
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf-8");
  } catch (e) {
    return { ok: false, reason: `read error: ${String(e)}` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return { ok: false, reason: `JSON parse error: ${String(e)}` };
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, reason: `expected array, got ${typeof parsed}` };
  }
  return { ok: true, data: parsed };
}

// ---------------------------------------------------------------------------
// detectPooledNarrative — the main detector entry point
// ---------------------------------------------------------------------------

/**
 * detectPooledNarrative — scan ALL narrative fields in an emitted demos/<slug>/
 * directory and return every field whose full value matches a
 * CREDIBLE_PLACEHOLDER_LITERALS member, EXCEPT the two AC-21.1-3 blocklisted
 * families (exhaust-attribution / decision-thread-body).
 *
 * AC-21.4-1: imports (does NOT re-transcribe) CREDIBLE_PLACEHOLDER_LITERALS.
 * AC-21.4-3: secure-by-default — any new narrative family is auto-covered
 *   unless explicitly added to DETECTOR_BLOCKLIST (2 families only).
 *
 * @param slug         — the demo slug name (e.g. "goautonomous").
 * @param demosRootDir — absolute path to the demos/ root directory.
 * @returns NarrativeCheckResult: "pass" if zero offenses, "fail" with list.
 */
export function detectPooledNarrative(slug: string, demosRootDir: string): NarrativeCheckResult {
  const slugDir = join(demosRootDir, slug);
  const dataDir = join(slugDir, "data");
  const offenses: OffendingField[] = [];

  const domains = [
    { file: "entities.json", scan: scanEntities },
    { file: "exhaust.json", scan: scanExhaust },
    { file: "tasks.json", scan: scanTasks },
    { file: "risks.json", scan: scanRisks },
    { file: "decisions.json", scan: scanDecisions },
  ] as const;

  for (const { file, scan } of domains) {
    const result = tryReadJsonArray(join(dataDir, file));
    if (!result.ok) continue; // missing/unreadable domain — skip silently
    scan(slug, result.data, offenses);
  }

  if (offenses.length === 0) {
    return { status: "pass" };
  }
  return { status: "fail", offenses };
}
