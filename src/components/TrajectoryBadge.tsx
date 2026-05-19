import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import type { Entities } from "@/modules/data-schema";

/**
 * TrajectoryBadge — §8.3
 *
 * Tiny icon + word indicator: accelerating / stable / slipping.
 * trajectory prop typed from Entities["trajectory"] (z.infer from data-schema).
 * Icon is decorative (aria-hidden); word is the a11y source of truth.
 * stable uses zinc-400 to recede; accelerating=emerald-600/80; slipping=red-600/80.
 */

/** Trajectory value sourced from data-schema z.infer — Entities["trajectory"]. */
export type TrajectoryValue = Entities["trajectory"];

export interface TrajectoryBadgeProps {
  /** Momentum direction — from z.infer<EntitiesSchema>["trajectory"] */
  trajectory: TrajectoryValue;
  className?: string;
}

const trajectoryClasses: Record<TrajectoryValue, string> = {
  accelerating: "text-emerald-600/80",
  stable: "text-zinc-400",
  slipping: "text-red-600/80",
};

function AcceleratingIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      {/* slim arrow up-right (accelerating) */}
      <path d="M7 17L17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}

function StableIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      {/* slim right arrow (stable) */}
      <path d="M5 12h14" />
      <path d="M12 5l7 7-7 7" />
    </svg>
  );
}

function SlippingIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      {/* slim chevron-down (slipping) */}
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

const trajectoryIcons: Record<TrajectoryValue, ReactElement> = {
  accelerating: <AcceleratingIcon />,
  stable: <StableIcon />,
  slipping: <SlippingIcon />,
};

export function TrajectoryBadge({ trajectory, className }: TrajectoryBadgeProps) {
  return (
    <div className={cn("flex items-center gap-1", trajectoryClasses[trajectory], className)}>
      {trajectoryIcons[trajectory]}
      <span className="text-[11px] font-medium tracking-wide">{trajectory}</span>
    </div>
  );
}
