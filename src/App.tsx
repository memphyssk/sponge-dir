import { Button } from "@/components/ui/button";

/**
 * Boot page — stack verification smoke page only.
 * NOT a product scene (those are M2/M3). Verifies:
 *   - React 19 renders (AC1)
 *   - Tailwind 4 utilities apply (AC8) using DESIGN-SYSTEM.md tokens
 *   - shadcn Button primitive renders (AC8)
 *   - Path aliases resolve (@/components/ui/button) (AC7)
 */
export function App() {
  return (
    <div className="min-h-screen bg-ui-base flex items-center justify-center">
      <div className="bg-ui-surface border border-ui-border rounded-lg p-[22px] flex flex-col gap-4 max-w-sm w-full">
        {/* Header — uses text.h1 scale from DESIGN-SYSTEM.md § 2 */}
        <h1 className="text-[22px] font-semibold tracking-tight leading-none text-zinc-900">
          Hello Sponge
        </h1>

        {/* Subtitle — uses text.subtitle scale */}
        <p className="text-[13px] font-medium text-zinc-500">
          Frontend foundation — wave 1 boot page.
        </p>

        {/* Stack token strip — visibly proves Tailwind 4 utility application */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-medium uppercase tracking-widest bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
              active
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-medium uppercase tracking-widest bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-100">
              stalled
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[11px] font-medium uppercase tracking-widest bg-red-50 text-red-700 ring-1 ring-inset ring-red-100">
              at-risk
            </span>
          </div>

          {/* Section label — uses text.section scale */}
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Vite 6 · React 19 · Tailwind 4 · shadcn/ui
          </p>
        </div>

        {/* shadcn Button primitive (AC8) */}
        <Button variant="default" size="default">
          Launch demo
        </Button>

        <Button variant="outline" size="sm">
          Secondary action
        </Button>
      </div>
    </div>
  );
}
