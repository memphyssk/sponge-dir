import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * QuietDropdown — §8.7
 *
 * Inline dropdown trigger with chevron, no chrome/border by default.
 * Composes shadcn DropdownMenu (radix-ui/react-dropdown-menu) per AC-G8.
 *
 * States:
 *   - closed (default): zinc-600 text + opacity-60 chevron.
 *   - open: zinc-900 text + chevron rotated 180°.
 *   - with-selection: shows selected value (+ count badge for multi-select).
 *
 * This is the trigger+menu composition layer. The underlying DropdownMenu
 * handles a11y (role=menu, aria-haspopup, keyboard nav).
 */

export interface QuietDropdownOption {
  value: string;
  label: string;
}

export interface QuietDropdownProps {
  /** Placeholder label shown when no selection is active */
  label: string;
  options: QuietDropdownOption[];
  /** Currently selected value(s) — single or multi */
  selectedValues?: string[];
  onSelect: (value: string) => void;
  className?: string;
}

export function QuietDropdown({
  label,
  options,
  selectedValues = [],
  onSelect,
  className,
}: QuietDropdownProps) {
  const hasSelection = selectedValues.length > 0;
  const displayLabel = hasSelection
    ? (options.find((o) => o.value === selectedValues[0])?.label ?? label)
    : label;

  const multiCount = selectedValues.length > 1 ? selectedValues.length : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900 transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-900 rounded",
            className,
          )}
          type="button"
        >
          <span className="text-[13.5px] font-medium">
            {displayLabel}
            {multiCount && <span className="ml-1 text-zinc-400">({multiCount})</span>}
          </span>
          {/* Chevron — rotated when open via data-state */}
          <svg
            aria-hidden="true"
            className="w-3.5 h-3.5 opacity-60 transition-transform duration-150 [[data-state=open]_&]:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {options.map((option) => (
          <DropdownMenuItem key={option.value} onSelect={() => onSelect(option.value)}>
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
