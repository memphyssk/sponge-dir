import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import type { Exhaust } from "@/modules/data-schema";

/**
 * SourceTime — §8.4
 *
 * Tiny source-icon + relative-time pair. The "from where, when" microcopy.
 * source prop typed from NonNullable<Exhaust["sourceApp"]> (z.infer from data-schema).
 * Callers should resolve sourceApp from the Exhaust object using:
 *   exhaust.sourceApp ?? sourceChannelToApp[exhaust.source]
 * then pass the result here.
 *
 * Supported sources: gmail, slack, linear, hubspot, zoom, other.
 * Unknown/undefined source: renders just the time text with no icon (fallback per §8.4).
 * Empty state (no recent exhaust): renders "—" only.
 * Icon is decorative; accessible name via sr-only source label.
 */

/** Vendor-app source identity — sourced from data-schema z.infer Exhaust["sourceApp"]. */
export type SourceApp = NonNullable<Exhaust["sourceApp"]>;

export interface SourceTimeProps {
  /**
   * Vendor/app source from z.infer<ExhaustSchema>["sourceApp"].
   * Use sourceChannelToApp from data-schema to derive from channel if needed.
   * Omit or pass undefined for unknown/no source (icon fallback).
   */
  source?: SourceApp;
  /** Pre-formatted relative time string, e.g. "2h ago". Omit for empty state. */
  timeAgo?: string;
  className?: string;
}

function GmailIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {/* envelope */}
      <rect height="16" rx="2" ry="2" width="20" x="2" y="4" />
      <path d="M2 7l10 7 10-7" />
    </svg>
  );
}

function SlackIcon() {
  return (
    <svg aria-hidden="true" className="h-3 w-3.5" fill="currentColor" viewBox="0 0 24 24">
      {/* Slack bolt (simplified) */}
      <path d="M14.5 2l-5 9h4l-1 11 8-12h-5z" />
    </svg>
  );
}

function LinearIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {/* circle mark */}
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4l3 3" />
    </svg>
  );
}

function HubSpotIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {/* disc circle */}
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
    </svg>
  );
}

function ZoomIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {/* camera */}
      <path d="M23 7l-7 5 7 5V7z" />
      <rect height="14" rx="2" ry="2" width="15" x="1" y="5" />
    </svg>
  );
}

function OtherIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      {/* document */}
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

const sourceIcons: Record<SourceApp, ReactElement> = {
  gmail: <GmailIcon />,
  slack: <SlackIcon />,
  linear: <LinearIcon />,
  hubspot: <HubSpotIcon />,
  zoom: <ZoomIcon />,
  other: <OtherIcon />,
};

const sourceLabels: Record<SourceApp, string> = {
  gmail: "Gmail",
  slack: "Slack",
  linear: "Linear",
  hubspot: "HubSpot",
  zoom: "Zoom",
  other: "Other source",
};

export function SourceTime({ source, timeAgo, className }: SourceTimeProps) {
  // Empty state: no timeAgo → render em dash only
  if (!timeAgo) {
    return <span className={cn("text-zinc-400 text-xs", className)}>—</span>;
  }

  const icon = source ? sourceIcons[source] : undefined;
  const label = source ? sourceLabels[source] : "Unknown source";

  return (
    <div className={cn("flex items-center gap-1.5 text-zinc-400", className)}>
      {icon}
      {/* Visually-hidden source name for screen readers (icon is decorative) */}
      <span className="sr-only">{label},</span>
      <span className="text-[11px] text-zinc-500">{timeAgo}</span>
    </div>
  );
}
