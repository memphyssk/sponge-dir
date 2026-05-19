import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * FilterSegmented — §8.6
 *
 * Horizontal segmented control for the filter row.
 * Composes shadcn Tabs (radix-ui/react-tabs) per AC-G8.
 *
 * States:
 *   - selected: white bg + zinc-900 fg + subtle shadow.
 *   - unselected: transparent + zinc-500 fg; hover → zinc-900.
 * CARVE-OUT: disabled state NOT built (deferred per v1 spec, §8.6 carve-out).
 *
 * A11y: role="tablist" on container (provided by Tabs primitive),
 *       role="tab" + aria-selected on each item (provided by TabsTrigger).
 *       Keyboard arrow navigation handled by Radix primitives.
 */

export interface FilterSegmentedOption {
  value: string;
  label: string;
}

export interface FilterSegmentedProps {
  options: FilterSegmentedOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function FilterSegmented({
  options,
  value,
  onValueChange,
  className,
}: FilterSegmentedProps) {
  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <TabsList className={cn(className)}>
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
