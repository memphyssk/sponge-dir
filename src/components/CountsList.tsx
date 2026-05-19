import { cn } from "@/lib/utils";

/**
 * CountsList — §8.9
 *
 * Vertical label-value pairs with bottom-border separators, tabular numerics.
 * Uses <ul>/<li> per Karen flag (§ P-3 plan).
 * Static — clickable variant is DEFERRED (carve-out, not built).
 * Final <li> drops the border-b.
 */

export interface CountsListItem {
  label: string;
  value: number | string;
}

export interface CountsListProps {
  items: CountsListItem[];
  className?: string;
}

export function CountsList({ items, className }: CountsListProps) {
  return (
    <ul className={cn("flex flex-col gap-0 text-[13.5px]", className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <li
            key={item.label}
            className={cn(
              "flex items-center justify-between py-2",
              !isLast && "border-b border-ui-border/60",
            )}
          >
            <span className="text-zinc-600">{item.label}</span>
            <span className="font-semibold text-zinc-900 tabular-nums">{item.value}</span>
          </li>
        );
      })}
    </ul>
  );
}
