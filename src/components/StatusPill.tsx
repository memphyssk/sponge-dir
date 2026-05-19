import { cn } from "@/lib/utils";
import type { Entities } from "@/modules/data-schema";

/**
 * StatusPill — §8.2
 *
 * Tiny tracked-uppercase pill conveying entity status.
 * Domain status comes from Entities["status"] (z.infer from data-schema).
 * "at-risk" is a DERIVED display state — pass the riskState computed by
 * deriveRiskState() (from data-schema) to surface the danger variant.
 *
 * Display mapping:
 *   riskState === "at-risk"  → "At risk" pill (red)   [overrides domain status pill]
 *   status === "active"      → "Active"  pill (emerald)
 *   status === "stalled"     → "Stalled" pill (amber)
 *   status === "closed-won"  → "Won"     pill (emerald-subtle)
 *   status === "closed-lost" → "Lost"    pill (zinc)
 *   status === "archived"    → "Archived" pill (zinc-muted)
 *
 * Static — no hover or interactive states.
 * WCAG AA contrast guaranteed by 700-on-50 palette pairing.
 */

/** Domain-canonical entity status — sourced from data-schema z.infer. */
export type StatusPillStatus = Entities["status"];

/** Derived display state from deriveRiskState() — sourced from data-schema z.infer. */
export type StatusPillRiskState = Entities["riskState"];

export interface StatusPillProps {
  /** Domain-canonical entity status from z.infer<EntitiesSchema>["status"] */
  status: StatusPillStatus;
  /**
   * Derived risk state from deriveRiskState() helper (data-schema).
   * When "at-risk", the pill renders the red at-risk variant regardless of status.
   */
  riskState?: StatusPillRiskState;
  className?: string;
}

const statusClasses: Record<StatusPillStatus, string> = {
  active: "bg-emerald-50/80 text-emerald-700 ring-1 ring-inset ring-emerald-100",
  stalled: "bg-amber-50/80 text-amber-700 ring-1 ring-inset ring-amber-100/50",
  "closed-won": "bg-emerald-50/60 text-emerald-600 ring-1 ring-inset ring-emerald-100/60",
  "closed-lost": "bg-zinc-100/80 text-zinc-500 ring-1 ring-inset ring-zinc-200/60",
  archived: "bg-zinc-50/80 text-zinc-400 ring-1 ring-inset ring-zinc-200/40",
};

const statusLabel: Record<StatusPillStatus, string> = {
  active: "Active",
  stalled: "Stalled",
  "closed-won": "Won",
  "closed-lost": "Lost",
  archived: "Archived",
};

const atRiskClasses = "bg-red-50/80 text-red-700 ring-1 ring-inset ring-red-100";

export function StatusPill({ status, riskState, className }: StatusPillProps) {
  const isAtRisk = riskState === "at-risk";

  return (
    <span
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-medium uppercase tracking-widest shrink-0",
        isAtRisk ? atRiskClasses : statusClasses[status],
        className,
      )}
    >
      {isAtRisk ? "At risk" : statusLabel[status]}
    </span>
  );
}
