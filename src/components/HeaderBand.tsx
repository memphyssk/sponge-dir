import { OwnerRow } from "@/components/OwnerRow";
import { cn } from "@/lib/utils";

/**
 * HeaderBand — §8.12 (AC-G7)
 *
 * Page header with discriminated-union variant:'launcher'|'scene'.
 * Single discriminated-union prop per AC-G7 — no loose booleans, invalid combos
 * unrepresentable.
 *
 * STRUCTURAL DOM DIFFERENCE (AC-G7 required):
 *   launcher — NO avatar, NO bottom-border (portfolio overview top band)
 *   scene    — avatar present (OwnerRow), bottom-border separator (per-scene header)
 *
 * Note: DESIGN-SYSTEM §8.12 literal HTML shows border+avatar; AC-G7 (TaskMaster
 * 2.1 authoritative spec) supersedes with the launcher/scene split — TaskMaster
 * is the source of truth. L-1 reconcile note carried per Jenny V-1 Finding 2.
 *
 * NO Layout wrapper — HeaderBand is self-contained.
 * Semantic <header> + <h1>. Subtitle uses <p> (not heading).
 */

interface LauncherVariantProps {
  variant: "launcher";
  title: string;
  /** e.g. "12 entities · synced 4 minutes ago from Slack, Gmail" */
  subtitle: string;
}

interface SceneVariantProps {
  variant: "scene";
  title: string;
  /** Shorter subtitle for per-scene headers */
  subtitle?: string;
  ownerName: string;
  ownerRole?: string;
  ownerInitials?: string;
  ownerPhotoSrc?: string;
}

export type HeaderBandProps = (LauncherVariantProps | SceneVariantProps) & {
  className?: string;
};

export function HeaderBand(props: HeaderBandProps) {
  if (props.variant === "launcher") {
    const { title, subtitle, className } = props;
    // launcher: NO avatar, NO bottom-border (DESIGN-SYSTEM §8.12 / AC-G7)
    return (
      <header
        className={cn("flex items-center justify-between pb-6", className)}
        data-variant="launcher"
      >
        <div className="flex flex-col gap-1.5 cursor-default">
          <h1 className="text-[22px] font-semibold tracking-tight text-zinc-900 leading-none">
            {title}
          </h1>
          {subtitle && <p className="text-[13px] font-medium text-zinc-500">{subtitle}</p>}
        </div>
      </header>
    );
  }

  // scene: avatar + bottom-border (DESIGN-SYSTEM §8.12 / AC-G7)
  const { title, subtitle, ownerName, ownerRole, ownerInitials, ownerPhotoSrc, className } = props;
  return (
    <header
      className={cn("flex items-center justify-between pb-6 border-b border-ui-border", className)}
      data-variant="scene"
    >
      <div className="flex flex-col gap-1.5 cursor-default">
        <h1 className="text-[22px] font-semibold tracking-tight text-zinc-900 leading-none">
          {title}
        </h1>
        {subtitle && <p className="text-[13px] font-medium text-zinc-500">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        <OwnerRow
          initials={ownerInitials}
          name={ownerName}
          photoSrc={ownerPhotoSrc}
          role={ownerRole}
          size="default"
        />
      </div>
    </header>
  );
}
