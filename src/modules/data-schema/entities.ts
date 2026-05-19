import { z } from "zod";

import type { Risks } from "./risks.js";

/**
 * Options for the explicit recent-exhaust axis of deriveRiskState.
 *
 * Pass this as the third argument to deriveRiskState to unambiguously drive
 * Axis 3 (recent-exhaust signal). When provided, it supersedes the legacy
 * empty-array inference described in the deprecated note below.
 *
 * @example
 *   // Preferred — explicit signal
 *   deriveRiskState(entity, openRisks, { hasRecentExhaust: false }); // at-risk (no exhaust)
 *   deriveRiskState(entity, openRisks, { hasRecentExhaust: true });  // axis 3 does not trip
 */
export type DeriveRiskStateOpts = {
  /** When false: entity has zero recent exhaust — trips Axis 3 → "at-risk". */
  hasRecentExhaust: boolean;
};

/**
 * Entities — the stateful objects a company runs in parallel.
 * Examples: a deal, a portfolio company, a project, a customer account.
 * Sponge's operating layer tracks each entity's live state, exhaust streams,
 * tasks, risks, and decisions across the portfolio.
 *
 * __schemaVersion 2 additions (additive, non-breaking in practice):
 *   - trajectory: required enum — the momentum direction visible in §8.3
 *     TrajectoryBadge. Intentional required-add: no v1 runtime consumer exists
 *     (risk-officer confirmed empty blast radius at BOARD V-2-schema-underspec);
 *     all fixtures updated to include trajectory.
 *   - riskState: optional derived enum — "on-track" | "at-risk"; computed via
 *     deriveRiskState(). Present on the schema so downstream components type
 *     off z.infer<typeof EntitiesSchema>.riskState rather than hand-declaring
 *     the union.
 */
export const EntitiesSchema = z.object({
  __schemaVersion: z.literal(2),
  id: z.string().uuid(),
  name: z.string().min(1),
  type: z.enum(["deal", "portfolio-company", "project", "account", "other"]),
  /**
   * Domain-canonical status for an entity.
   * NOTE: "at-risk" is NOT a status value — it is a derived display state
   * computed by deriveRiskState() from status + open risks + recent exhaust.
   * StatusPill renders "at-risk" using riskState, not this field.
   */
  status: z.enum(["active", "stalled", "closed-won", "closed-lost", "archived"]),
  /**
   * Momentum direction of the entity — the load-bearing §8.3 TrajectoryBadge
   * value. Required: every entity MUST declare its trajectory (no default makes
   * sense; omitting it would silently render TrajectoryBadge in an invalid
   * state). Added at __schemaVersion 2.
   */
  trajectory: z.enum(["accelerating", "stable", "slipping"]),
  /**
   * Derived display state for StatusPill's "at-risk" variant. Optional because
   * callers may prefer to compute it fresh via deriveRiskState(); persisting it
   * in the object is a convenience. Added at __schemaVersion 2.
   */
  riskState: z.enum(["on-track", "at-risk"]).optional(),
  ownerId: z.string().uuid(),
  tags: z.array(z.string()),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Entities = z.infer<typeof EntitiesSchema>;

/**
 * deriveRiskState — encodes the canonical at-risk derivation rule so every
 * consumer (StatusPill, EntityCard, scene data-mappers) applies the same logic.
 *
 * Three independent axes evaluated in order:
 *
 *   Axis 1 — Stalled:      status === "stalled"  →  at-risk (unconditional)
 *   Axis 2 — Open risk:    any openRisk with severity "critical" | "high"  →  at-risk
 *   Axis 3 — No exhaust:   entity has zero recent exhaust  →  at-risk
 *
 * Axis 3 signal sources (evaluated in priority order):
 *   1. opts.hasRecentExhaust (explicit — preferred; provided by Risk 2.4 / Portfolio 2.3)
 *   2. Legacy: openRisks.length === 0 when opts is omitted (DEPRECATED, backwards-compat only)
 *
 * @param entity     - Parsed Entities object (z.infer<typeof EntitiesSchema>)
 * @param openRisks  - Array of Risks objects for this entity whose status is
 *                     "open". Required when opts is provided (may be empty —
 *                     Axis 3 is then driven by opts, not array length).
 *                     Pass undefined to skip the risk/exhaust axes entirely
 *                     (status-only check).
 * @param opts       - Explicit recent-exhaust signal (preferred over the legacy
 *                     empty-array convention). When provided, opts.hasRecentExhaust
 *                     authoritatively drives Axis 3: false → at-risk, true → axis
 *                     does not trip. Array length is IGNORED for Axis 3 when opts
 *                     is present.
 *
 * @deprecated Passing an empty `openRisks` array to signal zero recent exhaust
 *   (the legacy "[]  = no exhaust" convention) is supported for backwards
 *   compatibility but should not be used in new callers. Pass an explicit
 *   `opts: { hasRecentExhaust: boolean }` instead to make the intent unambiguous.
 *
 * @example
 *   // Preferred — explicit signal (new callers)
 *   deriveRiskState(entity, openRisks, { hasRecentExhaust: true });   // exhaust present, axis 3 clear
 *   deriveRiskState(entity, openRisks, { hasRecentExhaust: false });  // no exhaust → at-risk
 *
 *   // Legacy — backwards-compat only (existing callers are not broken)
 *   deriveRiskState(entity, []);          // still → at-risk via legacy empty-array branch
 *   deriveRiskState(entity, openRisks);  // no opts → status + Axis 2 + legacy Axis 3
 *
 * StatusPill usage:
 *   const riskState = deriveRiskState(entity, openRisks, { hasRecentExhaust: !!exhaustCount });
 *   // render with entity.status for domain state, riskState for danger pill
 */
export function deriveRiskState(
  entity: Pick<Entities, "status">,
  openRisks?: Pick<Risks, "severity" | "status">[],
  opts?: DeriveRiskStateOpts,
): "on-track" | "at-risk" {
  // Axis 1: stalled status is always at-risk regardless of risk signals
  if (entity.status === "stalled") {
    return "at-risk";
  }

  if (openRisks !== undefined) {
    // Axis 2: any open risk of critical or high severity
    const hasHighSeverityRisk = openRisks.some(
      (r) => r.status === "open" && (r.severity === "critical" || r.severity === "high"),
    );
    if (hasHighSeverityRisk) {
      return "at-risk";
    }

    // Axis 3: zero recent exhaust
    if (opts !== undefined) {
      // Explicit signal (preferred path — new callers): opts drives Axis 3 authoritatively.
      // Array length is IGNORED when opts is provided.
      if (!opts.hasRecentExhaust) {
        return "at-risk";
      }
    } else {
      // Legacy path (backwards-compat): caller signals no exhaust via empty array.
      // @deprecated — use opts.hasRecentExhaust for new callers.
      if (openRisks.length === 0) {
        return "at-risk";
      }
    }
  }

  return "on-track";
}
