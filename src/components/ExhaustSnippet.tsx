import { cn } from "@/lib/utils";

/**
 * ExhaustSnippet — §8.11
 *
 * Italic single-line quote with optional empty and expanded states.
 *
 * Variants:
 *   - standard (default): italic zinc-600 text, line-clamp-3.
 *   - empty: "(no activity in N days)" in zinc-400, not italic.
 *   - expanded: no line-clamp (full text for modals/detail views).
 *
 * `exhaust-quote` CSS class applies font-variant-numeric: tabular-nums
 * (defined in src/index.css global layer per Jenny G-1 directive).
 *
 * Standalone use: wrap in <blockquote>; inside cards, <p> is appropriate.
 */

export type ExhaustSnippetVariant = "standard" | "empty" | "expanded";

export interface ExhaustSnippetProps {
  /** The exhaust text to display */
  text?: string;
  /** Number of days with no activity (used in empty state message) */
  emptyDays?: number;
  variant?: ExhaustSnippetVariant;
  /** When true, renders as <blockquote> (standalone use); default <p> */
  asBlockquote?: boolean;
  className?: string;
}

export function ExhaustSnippet({
  text,
  emptyDays,
  variant = "standard",
  asBlockquote = false,
  className,
}: ExhaustSnippetProps) {
  if (variant === "empty") {
    const message =
      emptyDays !== undefined
        ? `(no activity in ${emptyDays} day${emptyDays === 1 ? "" : "s"})`
        : "(no recent activity)";

    const emptyClass = cn("text-[13px] leading-relaxed text-zinc-400", className);

    if (asBlockquote) {
      return <blockquote className={emptyClass}>{message}</blockquote>;
    }
    return <p className={emptyClass}>{message}</p>;
  }

  const displayText = text ?? "";
  const standardClass = cn(
    "text-[13px] leading-relaxed text-zinc-600 italic exhaust-quote",
    variant === "standard" && "line-clamp-3",
    className,
  );

  if (asBlockquote) {
    return <blockquote className={standardClass}>{displayText}</blockquote>;
  }
  return <p className={standardClass}>{displayText}</p>;
}
