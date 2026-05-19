/**
 * RiskFeed — scene 2.4 (CLASS A)
 * Build-to: design/risk-feed.html
 *
 * Risk-prioritised feed of entities/risks surfaced via the hardened
 * deriveRiskState with explicit { hasRecentExhaust } opts (CF-W2-2).
 * No hand-reimplemented at-risk rule.
 *
 * Bet-1 hard AC: zero hardcoded prospect content.
 * CF-W2-2: deriveRiskState called with explicit hasRecentExhaust boolean.
 * BOARD-V-2: z.infer-derived props only.
 *
 * Ordering: critical → high → medium → low severity, then by detectedAt desc.
 */
import { useState } from "react";

import {
  ActivityFeedItem,
  CountsList,
  FilterSegmented,
  SectionHeader,
  SourceTime,
  StatusPill,
} from "@/components";
import type { FilterSegmentedOption } from "@/components/FilterSegmented";
import type { Risks } from "@/modules/data-schema";
import { deriveRiskState } from "@/modules/data-schema";
import {
  entities,
  exhaust,
  getExhaustFor,
  getOpenRisksFor,
  risks,
} from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "./SceneLayout";

// ---------------------------------------------------------------------------
// Owner name / role map (resolves ownerId without hardcoded prospect strings)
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
// Severity order for sort
// ---------------------------------------------------------------------------
const SEVERITY_ORDER: Record<Risks["severity"], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

// Severity dot colours
const SEVERITY_DOT: Record<Risks["severity"], string> = {
  critical: "bg-red-600",
  high: "bg-red-500",
  medium: "bg-amber-500",
  low: "bg-emerald-500",
};

const SEVERITY_TEXT: Record<Risks["severity"], string> = {
  critical: "text-red-700",
  high: "text-red-700",
  medium: "text-amber-700",
  low: "text-emerald-700",
};

// ---------------------------------------------------------------------------
// Filter options — severity-based
// ---------------------------------------------------------------------------
const FILTER_OPTIONS: FilterSegmentedOption[] = [
  { value: "all", label: "All" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

// ---------------------------------------------------------------------------
// Relative time helper
// ---------------------------------------------------------------------------
function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffH = Math.floor(diffMs / 3_600_000);
  if (diffH < 1) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffH < 24) return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface RiskFeedProps {
  onEntityClick?: (entityId: string) => void;
}

export default function RiskFeed({ onEntityClick }: RiskFeedProps) {
  const [severityFilter, setSeverityFilter] = useState<string>("all");

  // Build risk rows — only open risks
  const openRisks = risks
    .filter((r) => r.status === "open")
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime(),
    );

  const filteredRisks = openRisks.filter((r) =>
    severityFilter === "all" ? true : r.severity === severityFilter,
  );

  // Build counts by severity
  const bySeverity = (["critical", "high", "medium", "low"] as const).map((sev) => ({
    label: sev.charAt(0).toUpperCase() + sev.slice(1),
    value: openRisks.filter((r) => r.severity === sev).length,
  }));

  // Build counts by source-app from exhaust linked to open risks
  const sourceAppCounts: Record<string, number> = {};
  for (const risk of openRisks) {
    for (const exhId of risk.sourceExhaustIds) {
      const ex = exhaust.find((e) => e.id === exhId);
      if (ex) {
        const label = ex.sourceApp ?? ex.source;
        sourceAppCounts[label] = (sourceAppCounts[label] ?? 0) + 1;
      }
    }
  }
  const bySource = Object.entries(sourceAppCounts).map(([label, value]) => ({ label, value }));

  // Recent routing activity — latest 3 decisions from exhaust
  const recentActivity = [...exhaust]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 3)
    .map((ex) => {
      const entity = entities.find((e) => e.id === ex.entityId);
      return {
        id: ex.id,
        actor: entity?.name ?? "Unknown",
        action: ex.title,
        timeAgo: relativeTime(ex.timestamp),
        datetime: ex.timestamp,
      };
    });

  const openCount = openRisks.length;
  const subtitle = `${openCount} open · last refresh from seed`;

  return (
    <SceneLayout title="Risks">
      {/* Subtitle */}
      <p className="text-[13px] text-zinc-500 font-medium mt-2 mb-6">{subtitle}</p>

      {/* Filter row */}
      <div className="flex flex-wrap items-center justify-between mb-8 gap-4">
        <FilterSegmented
          options={FILTER_OPTIONS}
          value={severityFilter}
          onValueChange={setSeverityFilter}
        />
      </div>

      {/* Split: 72% feed / 28% aside */}
      <div className="grid grid-cols-1 xl:grid-cols-[72%_minmax(0,1fr)] gap-8 xl:gap-16 items-start">
        {/* Risk feed */}
        <main className="flex flex-col gap-3">
          {filteredRisks.length === 0 ? (
            <div className="flex items-center justify-center h-40 border border-ui-border rounded-lg bg-ui-surface">
              <p className="text-[13px] text-zinc-400">
                {openRisks.length === 0
                  ? "Nothing at risk — all entities on track."
                  : "No risks match the current filter."}
                {severityFilter !== "all" && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="underline text-zinc-600 hover:text-zinc-900 transition-colors"
                      onClick={() => setSeverityFilter("all")}
                    >
                      Reset filter
                    </button>
                  </>
                )}
              </p>
            </div>
          ) : (
            filteredRisks.map((risk) => {
              const entity = entities.find((e) => e.id === risk.entityId);
              if (!entity) return null;

              // CF-W2-2 — explicit hasRecentExhaust signal, no empty-array ambiguity
              const entityExhaust = getExhaustFor(entity.id);
              const hasRecentExhaust = entityExhaust.length > 0;
              const derivedRiskState = deriveRiskState(entity, getOpenRisksFor(entity.id), {
                hasRecentExhaust,
              });

              const ownerName = OWNER_NAMES[entity.ownerId] ?? "Unknown";
              const ownerRole = OWNER_ROLES[entity.ownerId];

              // Primary exhaust item for SourceTime
              const primaryExhaustId = risk.sourceExhaustIds[0];
              const primaryExhaust = exhaust.find((e) => e.id === primaryExhaustId);
              const timeAgo = risk.detectedAt ? relativeTime(risk.detectedAt) : undefined;

              return (
                <article
                  key={risk.id}
                  className="group bg-ui-surface border border-ui-border rounded-lg p-[22px] flex items-start hover:border-zinc-300 transition-colors"
                  onClick={onEntityClick ? () => onEntityClick(entity.id) : undefined}
                  onKeyDown={
                    onEntityClick
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onEntityClick(entity.id);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onEntityClick ? 0 : undefined}
                  role={onEntityClick ? "button" : undefined}
                  style={onEntityClick ? { cursor: "pointer" } : undefined}
                >
                  {/* Severity dot */}
                  <div className="mt-[6px] shrink-0 mr-4">
                    <div className={`w-2 h-2 rounded-full ${SEVERITY_DOT[risk.severity]}`} />
                  </div>

                  {/* Main content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-widest ${SEVERITY_TEXT[risk.severity]}`}
                      >
                        {risk.severity.charAt(0).toUpperCase() + risk.severity.slice(1)}
                      </span>
                      <span className="text-zinc-300 text-[10px]">&bull;</span>
                      <h2 className="text-base font-semibold text-zinc-900 truncate">
                        {entity.name}
                      </h2>
                      <StatusPill status={entity.status} riskState={derivedRiskState} />
                    </div>

                    <p className="text-[13px] text-zinc-600 italic leading-relaxed mb-3 font-medium">
                      {risk.title}
                    </p>
                    {risk.description && (
                      <p className="text-[12px] text-zinc-500 leading-relaxed mb-3">
                        {risk.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-500 flex-wrap">
                      {primaryExhaust && (
                        <SourceTime
                          source={primaryExhaust.sourceApp ?? undefined}
                          timeAgo={timeAgo}
                        />
                      )}
                      <span className="text-zinc-300">&bull;</span>
                      <span className="text-zinc-700">
                        {ownerName}
                        {ownerRole ? ` · ${ownerRole}` : ""}
                      </span>
                    </div>
                  </div>

                  {/* Hover action */}
                  {onEntityClick && (
                    <div className="shrink-0 ml-6 mt-1 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-[12px] font-semibold text-zinc-500 group-hover:text-zinc-900 transition-colors">
                        View entity
                      </span>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </main>

        {/* Right aside */}
        <aside className="flex flex-col gap-10 mt-2 xl:mt-0 pt-8 xl:pt-0 border-t xl:border-t-0 border-ui-border">
          <section>
            <SectionHeader>By severity</SectionHeader>
            <CountsList items={bySeverity} />
          </section>

          {bySource.length > 0 && (
            <section>
              <SectionHeader>By source</SectionHeader>
              <CountsList items={bySource} />
            </section>
          )}

          <section>
            <SectionHeader>Recent activity</SectionHeader>
            <div className="flex flex-col gap-4">
              {recentActivity.map((item) => (
                <ActivityFeedItem
                  key={item.id}
                  actor={item.actor}
                  action={item.action}
                  timeAgo={item.timeAgo}
                  datetime={item.datetime}
                />
              ))}
            </div>
          </section>
        </aside>
      </div>
    </SceneLayout>
  );
}
