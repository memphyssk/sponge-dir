import type { JSX, ReactNode } from "react";

import { HeaderBand } from "@/components/HeaderBand";

/**
 * SceneLayout — shared CLASS A chrome wrapper (B-3 Batch 1).
 *
 * Frozen prop contract (PARALLEL-SAFE):
 *   export function SceneLayout({ title, children }: { title: string; children: React.ReactNode }): JSX.Element
 *
 * Renders the §8 HeaderBand primitive (scene variant) with a Sponge presenter
 * ownerRow, then the children in the Sponge zinc/off-white content region
 * per DESIGN-SYSTEM Aesthetic DNA.
 *
 * CLASS B scenes do NOT use this wrapper (host-chrome fidelity is their spec).
 */

export interface SceneLayoutProps {
  title: string;
  children: ReactNode;
}

export function SceneLayout({ title, children }: SceneLayoutProps): JSX.Element {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-ui-base text-zinc-900">
      <div className="max-w-[1536px] mx-auto w-full flex-1 flex flex-col px-6 md:px-10 py-8 lg:py-12">
        {/* §8.12 HeaderBand — scene variant: avatar + bottom-border */}
        <HeaderBand
          variant="scene"
          title={title}
          ownerName="Presenter"
          ownerInitials="SP"
          ownerRole="Demo"
        />
        {/* Content region — direct children from each CLASS A scene */}
        <div className="flex-1 flex flex-col mt-0">{children}</div>
      </div>
    </div>
  );
}
