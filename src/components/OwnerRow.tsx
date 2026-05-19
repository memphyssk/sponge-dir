import { cn } from "@/lib/utils";

/**
 * OwnerRow — §8.5
 *
 * Small avatar (initials-circle or photo) + name + optional role.
 *
 * Variants:
 *   - micro (default) — h-4 w-4 avatar; used in EntityCard foot row.
 *   - default — h-8 w-8 avatar; used in header band.
 *
 * Avatar display:
 *   - Initials: 2-char string from name (auto-computed or overridden).
 *   - Photo: provide `photoSrc` prop; requires `name` for alt text.
 */

export interface OwnerRowProps {
  /** Full name of the owner */
  name: string;
  /** Optional role / title e.g. "GM" */
  role?: string;
  /** Override the 2-char initials shown in the avatar */
  initials?: string;
  /** Photo URL — triggers photo variant; falls back to initials if load fails */
  photoSrc?: string;
  /** Avatar size variant. Defaults to "micro". */
  size?: "micro" | "default";
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase().slice(0, 2);
}

export function OwnerRow({
  name,
  role,
  initials,
  photoSrc,
  size = "micro",
  className,
}: OwnerRowProps) {
  const displayInitials = initials ?? getInitials(name);
  const isMicro = size === "micro";

  const avatarSizeClass = isMicro ? "h-4 w-4" : "h-8 w-8";
  const initialsFontClass = isMicro ? "text-[9px]" : "text-[13px]";

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        aria-label={name}
        className={cn(
          "bg-zinc-100 rounded-full flex items-center justify-center shrink-0",
          avatarSizeClass,
        )}
        role="img"
      >
        {photoSrc ? (
          <img alt={name} className="rounded-full object-cover w-full h-full" src={photoSrc} />
        ) : (
          <span className={cn("font-semibold text-zinc-600 block leading-none", initialsFontClass)}>
            {displayInitials}
          </span>
        )}
      </div>
      <span className="font-medium text-zinc-800 text-xs">
        {name}
        {role && (
          <>
            <span className="text-zinc-400 font-normal mx-0.5">·</span>
            <span className="text-zinc-500 font-normal">{role}</span>
          </>
        )}
      </span>
    </div>
  );
}
