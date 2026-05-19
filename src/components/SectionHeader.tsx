import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * SectionHeader — §8.8
 *
 * Small-caps title for right-rail sections + future grouped lists.
 * Semantic <h3> — appropriate beneath the <h1> page header.
 * Static — no interactive states.
 */

export interface SectionHeaderProps {
  children: ReactNode;
  className?: string;
}

export function SectionHeader({ children, className }: SectionHeaderProps) {
  return (
    <h3
      className={cn("text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-4", className)}
    >
      {children}
    </h3>
  );
}
