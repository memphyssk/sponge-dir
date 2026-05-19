/**
 * Portfolio — scene 2.3 (CLASS A)
 * Build-to: design/direction.html
 *
 * Full entity portfolio view: EntityCard grid (left), CountsList + ActivityFeed
 * (right rail), FilterSegmented above the grid. All data resolves from seed.ts
 * selectors. deriveRiskState called with explicit hasRecentExhaust signal (CF-W2-2).
 *
 * Bet-1 hard AC: zero hardcoded prospect content.
 * BOARD-V-2: all props consumed from z.infer-derived primitives.
 * CF-W2-2: deriveRiskState called with explicit { hasRecentExhaust } opts.
 *
 * Design deviations (v9-supersedes per product-decisions [2026-Q2]):
 *   - cascade animation removed per product-decisions open polish item #1.
 */
import { useState } from "react";

import {
  ActivityFeedItem,
  CountsList,
  EntityCard,
  FilterSegmented,
  SectionHeader,
} from "@/components";
import type { ActivityTint } from "@/components/ActivityFeedItem";
import type { FilterSegmentedOption } from "@/components/FilterSegmented";
import { deriveRiskState } from "@/modules/data-schema";
import {
  entities,
  exhaust,
  getExhaustFor,
  getOpenRisksFor,
  risks,
  tasks,
} from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "./SceneLayout";

// ---------------------------------------------------------------------------
// Filter options — config-driven
// ---------------------------------------------------------------------------

const FILTER_OPTIONS: FilterSegmentedOption[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "stalled", label: "Stalled" },
  { value: "at-risk", label: "At-risk" },
];

// ---------------------------------------------------------------------------
// Owner name map — resolves ownerId → display name. Seed USER_* constants
// match these UUIDs; scenes must not hardcode prospect names.
// ---------------------------------------------------------------------------
const OWNER_NAMES: Record<string, string> = {
  "aaaaaaaa-0000-0000-0000-000000000001": "Alice Morrow",
  "aaaaaaaa-0000-0000-0000-000000000002": "Ben Osei",
  "aaaaaaaa-0000-0000-0000-000000000003": "Carmen Liu",
  "aaaaaaaa-0000-0000-0000-000000000004": "Darius Khan",
};

const OWNER_ROLES: Record<string, string> = {
  "aaaaaaaa-0000-0000-0000-000000000001": "AE",
  "aaaaaaaa-0000-0000-0000-000000000002": "Solutions Eng",
  "aaaaaaaa-0000-0000-0000-000000000003": "CS Lead",
  "aaaaaaaa-0000-0000-0000-000000000004": "PM",
};

// ---------------------------------------------------------------------------
// Activity feed items derived from seed exhaust — most recent first
// ---------------------------------------------------------------------------
function buildActivityFeed() {
  return [...exhaust]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6)
    .map((ex) => {
      const entity = entities.find((e) => e.id === ex.entityId);
      const entityName = entity?.name ?? "Unknown entity";
      const riskState = entity
        ? deriveRiskState(entity, getOpenRisksFor(entity.id), {
            hasRecentExhaust: getExhaustFor(entity.id).length > 0,
          })
        : "on-track";
      const tint: ActivityTint = riskState === "at-risk" ? "at-risk" : "none";

      // Relative time — simple approximation from timestamp
      const diffMs = Date.now() - new Date(ex.timestamp).getTime();
      const diffH = Math.floor(diffMs / 3_600_000);
      const timeAgo =
        diffH < 1
          ? `${Math.floor(diffMs / 60_000)}m ago`
          : diffH < 24
            ? `${diffH}h ago`
            : `${Math.floor(diffH / 24)}d ago`;

      return {
        id: ex.id,
        actor: entityName,
        action: ex.title,
        timeAgo,
        datetime: ex.timestamp,
        tint,
      };
    });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface PortfolioProps {
  onEntityClick?: (entityId: string) => void;
}

export default function Portfolio({ onEntityClick }: PortfolioProps) {
  const [filter, setFilter] = useState<string>("all");

  // Compute derived risk states for all entities using explicit exhaust signal (CF-W2-2)
  const entityRows = entities.map((entity) => {
    const openRisks = getOpenRisksFor(entity.id);
    const entityExhaust = getExhaustFor(entity.id);
    const hasRecentExhaust = entityExhaust.length > 0;
    const derivedRiskState = deriveRiskState(entity, openRisks, { hasRecentExhaust });
    const latestExhaust = entityExhaust[0];
    return {
      entity,
      derivedRiskState,
      latestExhaust,
      hasRecentExhaust,
    };
  });

  // Apply filter
  const filteredRows = entityRows.filter(({ entity, derivedRiskState }) => {
    if (filter === "all") return true;
    if (filter === "at-risk") return derivedRiskState === "at-risk";
    return entity.status === filter;
  });

  // Counts — update dynamically with filter
  const openRiskCount = risks.filter((r) => r.status === "open").length;
  const inFlightTaskCount = tasks.filter((t) => t.status !== "done").length;
  const atRiskCount = entityRows.filter((r) => r.derivedRiskState === "at-risk").length;

  const countItems = [
    { label: "Entities shown", value: filteredRows.length },
    { label: "Total entities", value: entities.length },
    { label: "At-risk", value: atRiskCount },
    { label: "Open risks", value: openRiskCount },
    { label: "In-flight tasks", value: inFlightTaskCount },
  ];

  const activityFeed = buildActivityFeed();

  const subtitle = `${entities.length} entities · synced from seed`;

  return (
    <SceneLayout title="Portfolio">
      {/* Filter row */}
      <div className="flex items-center justify-between py-5 mb-2">
        <FilterSegmented options={FILTER_OPTIONS} value={filter} onValueChange={setFilter} />
      </div>

      {/* Header subtitle */}
      <p className="text-[13px] font-medium text-zinc-500 mb-6">{subtitle}</p>

      {/* Asymmetric split: 72% entity grid / 28% right rail */}
      <div className="flex flex-col xl:flex-row gap-12 lg:gap-16 flex-1 relative">
        {/* Entity grid (left) */}
        <main className="w-full xl:w-[72%]">
          {filteredRows.length === 0 ? (
            <div className="flex items-center justify-center h-40 border border-ui-border rounded-lg bg-ui-surface">
              <p className="text-[13px] text-zinc-400">
                No entities match the current filter.{" "}
                <button
                  type="button"
                  className="underline text-zinc-600 hover:text-zinc-900 transition-colors"
                  onClick={() => setFilter("all")}
                >
                  Reset filter
                </button>
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-[18px]">
              {filteredRows.map(({ entity, derivedRiskState, latestExhaust }) => {
                const ownerName = OWNER_NAMES[entity.ownerId] ?? "Unknown";
                const ownerRole = OWNER_ROLES[entity.ownerId];

                // Time-ago for latest exhaust
                let timeAgo: string | undefined;
                if (latestExhaust) {
                  const diffMs = Date.now() - new Date(latestExhaust.timestamp).getTime();
                  const diffH = Math.floor(diffMs / 3_600_000);
                  timeAgo =
                    diffH < 1
                      ? `${Math.floor(diffMs / 60_000)}m ago`
                      : diffH < 24
                        ? `${diffH}h ago`
                        : `${Math.floor(diffH / 24)}d ago`;
                }

                return (
                  <EntityCard
                    key={entity.id}
                    headingLevel="h2"
                    name={entity.name}
                    status={entity.status}
                    riskState={derivedRiskState}
                    trajectory={entity.trajectory}
                    ownerName={ownerName}
                    ownerRole={ownerRole}
                    exhaustText={latestExhaust?.summary}
                    source={latestExhaust?.sourceApp ?? undefined}
                    timeAgo={timeAgo}
                    onClick={onEntityClick ? () => onEntityClick(entity.id) : undefined}
                  />
                );
              })}
            </div>
          )}
        </main>

        {/* Right rail (28%) */}
        <aside className="w-full xl:w-[28%] shrink-0 flex flex-col gap-10 xl:sticky xl:top-20 self-start border-t xl:border-t-0 xl:border-l border-ui-border pt-8 xl:pt-0 xl:pl-10">
          <div>
            <SectionHeader>Current state</SectionHeader>
            <CountsList items={countItems} />
          </div>

          <div>
            <SectionHeader>Recent activity</SectionHeader>
            <div className="flex flex-col gap-4">
              {activityFeed.map((item) => (
                <ActivityFeedItem
                  key={item.id}
                  actor={item.actor}
                  action={item.action}
                  timeAgo={item.timeAgo}
                  datetime={item.datetime}
                  tint={item.tint}
                />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </SceneLayout>
  );
}
