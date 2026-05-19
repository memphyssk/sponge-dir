import { ExhaustSnippet } from "@/components/ExhaustSnippet";
import { OwnerRow } from "@/components/OwnerRow";
import { SourceTime } from "@/components/SourceTime";
import { StatusPill } from "@/components/StatusPill";
import { TrajectoryBadge } from "@/components/TrajectoryBadge";
import { cn } from "@/lib/utils";
import type { Entities, Exhaust } from "@/modules/data-schema";

/**
 * EntityCard — §8.1 (AC-G6)
 *
 * Reusable card for the portfolio overview's entity grid.
 * Composes: StatusPill, ExhaustSnippet, OwnerRow, SourceTime, TrajectoryBadge.
 *
 * Domain types sourced from data-schema z.infer:
 *   status     → Pick<Entities, "status">  (Entities["status"])
 *   riskState  → Pick<Entities, "riskState"> (for StatusPill at-risk derivation)
 *   trajectory → Pick<Entities, "trajectory"> (Entities["trajectory"])
 *   source     → NonNullable<Exhaust["sourceApp"]>  (vendor app identity)
 *
 * States:
 *   - default: standard rendering.
 *   - opacity-80: stalled entities AND entities with zero recent exhaust.
 *   - active-press: active:scale-[0.99] transform feedback.
 *
 * Entity name rendering (AC-G6 AMENDED):
 *   Optional `headingLevel` prop ('h2' | 'h3' | 'div'), DEFAULT 'div'.
 *   §8.1 class set preserved: text-base font-semibold tracking-tight leading-tight text-zinc-900 pr-2.
 *   When clickable, outer wrapper carries role="link" + accessible name + focus ring.
 *   NOT hardcoded <h2> — heading hierarchy is caller's responsibility.
 */

export type HeadingLevel = "h2" | "h3" | "div";

export interface EntityCardProps {
  /** Entity display name */
  name: string;
  /** Domain-canonical entity status from z.infer<EntitiesSchema>["status"] */
  status: Entities["status"];
  /**
   * Derived risk state from deriveRiskState() helper (data-schema).
   * When "at-risk", StatusPill renders the red at-risk variant.
   */
  riskState?: Entities["riskState"];
  /** Trajectory indicator from z.infer<EntitiesSchema>["trajectory"] */
  trajectory: Entities["trajectory"];
  /** Owner display name */
  ownerName: string;
  /** Owner role / title */
  ownerRole?: string;
  /** Owner initials override */
  ownerInitials?: string;
  /** Exhaust snippet text — empty triggers opacity-80 de-emphasis */
  exhaustText?: string;
  /**
   * Vendor app source from z.infer<ExhaustSchema>["sourceApp"].
   * Use sourceChannelToApp from data-schema to derive from channel if needed.
   * Omit for unknown/no source.
   */
  source?: NonNullable<Exhaust["sourceApp"]>;
  /** Relative time string, e.g. "2h ago" */
  timeAgo?: string;
  /**
   * Controls the HTML element used for the entity name.
   * Defaults to 'div'. Pass 'h2' or 'h3' when heading hierarchy is correct.
   * AC-G6 amended: NOT hardcoded h2.
   */
  headingLevel?: HeadingLevel;
  /**
   * When provided, the card becomes "clickable" — outer wrapper gets
   * role="link" + focus ring + aria-label carrying the entity name.
   */
  onClick?: () => void;
  className?: string;
}

export function EntityCard({
  name,
  status,
  riskState,
  trajectory,
  ownerName,
  ownerRole,
  ownerInitials,
  exhaustText,
  source,
  timeAgo,
  headingLevel = "div",
  onClick,
  className,
}: EntityCardProps) {
  // De-emphasis: stalled status OR zero recent exhaust (empty exhaustText)
  const isDeemphasized = status === "stalled" || !exhaustText;

  // Name element — dynamic heading level
  const NameElement = headingLevel;

  const cardContent = (
    <div
      className={cn(
        "flex flex-col justify-between bg-ui-surface p-[22px] rounded-lg border border-ui-border self-stretch min-h-[160px] group transition-transform duration-200 active:scale-[0.99]",
        isDeemphasized && "opacity-80",
        onClick && "cursor-pointer",
        className,
      )}
    >
      {/* Top section: name + status pill */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <NameElement className="text-base font-semibold tracking-tight leading-tight text-zinc-900 pr-2">
            {name}
          </NameElement>
          <StatusPill riskState={riskState} status={status} />
        </div>
        <ExhaustSnippet text={exhaustText} variant={exhaustText ? "standard" : "empty"} />
      </div>

      {/* Foot row: owner + source+time + trajectory */}
      <div className="mt-5 pt-3 border-t border-ui-border/50 flex items-center justify-between text-xs">
        <OwnerRow initials={ownerInitials} name={ownerName} role={ownerRole} />
        <div className="flex items-center gap-3">
          <SourceTime source={source} timeAgo={timeAgo} />
          <TrajectoryBadge trajectory={trajectory} />
        </div>
      </div>
    </div>
  );

  // Clickable variant: div wrapper with role="link" carries accessible name per AC-G6 spec.
  if (onClick) {
    return (
      // biome-ignore lint/a11y/useSemanticElements: role="link" on div is spec-mandated (AC-G6); no href target in v1
      <div
        aria-label={name}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 rounded-lg"
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        role="link"
        tabIndex={0}
      >
        {cardContent}
      </div>
    );
  }

  return cardContent;
}
