import { cn } from "@/lib/utils";
import type { Entities } from "@/modules/data-schema";

/**
 * ActivityFeedItem — §8.10
 *
 * Vertical stream of one-line events with time-ago beneath.
 * Body: actor (bold) + action text + optional arrow + destination.
 * Optional semantic tint: when the noun's status is the point,
 * the entity name is highlighted (e.g., red-700/90 for at-risk, amber-700/90 for stalled).
 *
 * ActivityTint derives from data-schema z.infer:
 *   "at-risk"  → from Entities["riskState"] (NonNullable) — red danger
 *   "stalled"  → from Entities["status"]    (subset)      — amber warning
 *   "none"     → no tint (default)
 */

/**
 * Semantic tint for the actor noun.
 * Derived from schema types — "at-risk" is Entities["riskState"] (non-null),
 * "stalled" is a member of Entities["status"], "none" is the no-tint sentinel.
 */
export type ActivityTint =
  | "none"
  | NonNullable<Entities["riskState"]>
  | Extract<Entities["status"], "stalled">;

export interface ActivityFeedItemProps {
  /** Display name of the actor (rendered bold in zinc-900) */
  actor: string;
  /** Action description text (rendered in zinc-800) */
  action: string;
  /** Optional destination — rendered after an arrow glyph */
  destination?: string;
  /** Optional ISO datetime string for <time datetime=""> */
  datetime?: string;
  /** Human-readable relative time, e.g. "18m ago" */
  timeAgo: string;
  /** Optional semantic tint on the entity noun — derived from schema riskState/status */
  tint?: ActivityTint;
  className?: string;
}

const tintClasses: Record<ActivityTint, string> = {
  none: "text-zinc-900",
  "at-risk": "text-red-700/90",
  "on-track": "text-zinc-900",
  stalled: "text-amber-700/90",
};

export function ActivityFeedItem({
  actor,
  action,
  destination,
  datetime,
  timeAgo,
  tint = "none",
  className,
}: ActivityFeedItemProps) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="text-zinc-800 text-[13px] leading-snug">
        <span className={cn("font-medium", tintClasses[tint])}>{actor}</span> {action}
        {destination && (
          <>
            {" "}
            <span className="mx-0.5 text-zinc-400" aria-hidden="true">
              →
            </span>{" "}
            {destination}
          </>
        )}
      </p>
      <time className="text-[11px] text-zinc-400 font-medium tracking-wide" dateTime={datetime}>
        {timeAgo}
      </time>
    </div>
  );
}
