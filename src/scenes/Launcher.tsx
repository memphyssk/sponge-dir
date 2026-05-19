/**
 * Launcher — scene 2.2 (CLASS A)
 * Build-to: design/launcher.html
 *
 * Renders a HeaderBand (launcher variant) plus a data-driven grid of scene-launch
 * cards, one per customerConfig.scenes[] entry resolved by selectCuratedScenes().
 *
 * Data source: useCustomerConfig() (config-loader) — NOT seed fixtures.
 * WD-2 / BOARD-V-3-#10 SETTLED: tiles driven from customerConfig.scenes[].
 * Zero hardcoded prospect content; zero seed imports.
 *
 * States per launcher.md §States:
 *   success — render 1–3 tiles from selectCuratedScenes() resolved[].
 *   error   — friendly placeholder using result.message; no white screen.
 *   loading — static bundle, instantaneous; no spinner needed.
 */
import { HeaderBand } from "@/components/HeaderBand";
import { useCustomerConfig } from "@/modules/config-loader";
import { buildRouteMap, selectCuratedScenes } from "@/modules/scene-router";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface LauncherProps {
  /** Injected by the router; defaults to a navigation handler */
  onNavigate?: (route: string) => void;
}

// Arrow icon — inline SVG (v9-fidelity: Phosphor ph-arrow-right per mockup)
function ArrowRightIcon() {
  return (
    <svg
      aria-hidden="true"
      className="text-[14px] w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-600 group-hover:translate-x-[2px] transition-all duration-200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

export default function Launcher({ onNavigate }: LauncherProps) {
  const result = useCustomerConfig();

  function handleCardClick(route: string) {
    if (onNavigate) {
      onNavigate(route);
    }
  }

  // Error state — friendly placeholder; no white screen (launcher.md §States)
  if (result.status === "error") {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-ui-base text-zinc-900">
        <main className="w-full max-w-[1536px] mx-auto px-6 md:px-10 py-16 lg:py-24 flex-1 flex flex-col justify-center">
          <HeaderBand variant="launcher" title="Sponge Demo" subtitle="Configuration error" />
          <div className="max-w-[800px] mb-12">
            <div className="border border-ui-border rounded-lg p-6 bg-ui-surface">
              <p className="text-[13px] font-semibold text-zinc-700 mb-2">
                Demo configuration could not be loaded
              </p>
              <p className="text-[13px] text-zinc-600 leading-[1.6]">{result.message}</p>
              <p className="text-[11px] text-zinc-400 mt-4 tracking-tight">
                slug: {result.slug} &middot; errorKind: {result.errorKind}
              </p>
            </div>
          </div>
          <footer className="mt-24 border-t border-ui-border flex items-center h-12">
            <p className="text-[11px] text-zinc-400 tracking-tight">
              Sponge Demo &middot; data-schema v2
            </p>
          </footer>
        </main>
      </div>
    );
  }

  // Success state — resolve curated scenes from customerConfig
  const { config, data } = result;
  const routeMap = buildRouteMap();
  const { resolved: allResolved, unknownIds: catalogUnknownIds } = selectCuratedScenes({
    customerConfig: config,
    routeMap,
  });

  // HIGH fix (B-1 contract consumer): for scenes with requiresEntityId, substitute
  // the concrete entity id (data.entities[0]?.id) into the route before navigating.
  // If no entity is resolvable, exclude the tile and surface the id as unavailable.
  const seedEntityId = data.entities[0]?.id;
  const entityUnresolvableIds: string[] = [];
  const resolved = allResolved.flatMap((scene) => {
    if (!scene.requiresEntityId) return [scene];
    if (seedEntityId === undefined) {
      entityUnresolvableIds.push(scene.sceneId);
      return [];
    }
    // Replace the :id segment generically (handles any future requiresEntityId route)
    const concreteRoute = scene.route.replace(/:id(?=\/|$)/, seedEntityId);
    return [{ ...scene, route: concreteRoute as (typeof scene)["route"] }];
  });
  const unknownIds = [...catalogUnknownIds, ...entityUnresolvableIds];

  const headerSubtitle = `${config.framingLine} · ${resolved.length} scene${resolved.length !== 1 ? "s" : ""}`;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-ui-base text-zinc-900">
      <main className="w-full max-w-[1536px] mx-auto px-6 md:px-10 py-16 lg:py-24 flex-1 flex flex-col justify-center">
        {/* §8.12 HeaderBand — launcher variant: no avatar, no bottom-border */}
        <HeaderBand variant="launcher" title={config.customerName} subtitle={headerSubtitle} />

        <div className="max-w-[800px] mb-12">
          <p className="text-[13px] text-zinc-600 leading-[1.6]">
            Here&rsquo;s what Sponge looks like for {config.customerName} &mdash; a one-glance
            picture of every entity your team is operating in parallel, with the kind of
            cross-entity moves Sponge enables. Pick a scene to start.
          </p>
        </div>

        {/* Presenter-facing diagnostic for unknown ids (non-crashing, defense-in-depth) */}
        {unknownIds.length > 0 && (
          <div className="max-w-[800px] mb-6 border border-amber-200 rounded-lg px-4 py-3 bg-amber-50">
            <p className="text-[11px] text-amber-700 tracking-tight">
              Presenter note: scene id(s) not found in catalog &mdash;{" "}
              {unknownIds.map((id) => `"${id}"`).join(", ")}. Check config.json scenes[].id values.
            </p>
          </div>
        )}

        {resolved.length === 0 ? (
          <div className="flex items-center justify-center h-40 border border-ui-border rounded-lg bg-ui-surface">
            <p className="text-[13px] text-zinc-400">No scenes configured.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {resolved.map((scene) => (
              <button
                key={scene.sceneId}
                type="button"
                onClick={() => handleCardClick(scene.route)}
                className="group text-left bg-ui-surface border border-ui-border rounded-lg p-[28px] h-[240px] flex flex-col hover:border-zinc-300 transition-colors duration-150 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
                aria-label={`Open ${scene.title} scene`}
              >
                <span className="block text-xs uppercase tracking-wider text-zinc-400 font-semibold mb-6">
                  {scene.category}
                </span>
                <h2 className="text-[20px] font-semibold tracking-tight text-zinc-900 mb-3 leading-tight">
                  {scene.title}
                </h2>
                <p className="text-[13px] text-zinc-600 leading-[1.5] line-clamp-3">
                  {scene.blurb}
                </p>
                <div className="mt-auto flex items-center justify-end w-full pt-4">
                  <ArrowRightIcon />
                </div>
              </button>
            ))}
          </div>
        )}

        <footer className="mt-24 border-t border-ui-border flex items-center h-12">
          <p className="text-[11px] text-zinc-400 tracking-tight">
            Sponge Demo &middot; data-schema v2
            {config.slug ? ` · slug: ${config.slug}` : ""}
          </p>
        </footer>
      </main>
    </div>
  );
}
