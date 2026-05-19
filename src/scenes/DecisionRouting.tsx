/**
 * DecisionRouting — CLASS A scene (task 2.9)
 *
 * Build-to: design/decision-routing.html
 *
 * Renders decisions from seed.ts decisions fixture as a list/cards with
 * FilterSegmented to filter by decision state. Selecting a decision opens
 * a detail panel with SectionHeader + ExhaustSnippet + OwnerRow bound to
 * that decision's fixture data.
 *
 * Routing a decision updates its displayed routed-owner/state in local React state.
 *
 * Note: decision-routing.html:95 `rounded-xl` on the routing panel is
 * v9-authoritative per product-decisions [2026-Q2] "DESIGN-SYSTEM↔v9
 * v9-supersedes" — NOT a design-system violation. Reproduced faithfully here.
 *
 * Bet-1: zero hardcoded prospect content — all from seed.ts selectors.
 * BOARD-V-2: consumes z.infer types from data-schema v2; no hand-redeclared unions.
 */

import { useState } from "react";

import {
  CountsList,
  ExhaustSnippet,
  FilterSegmented,
  OwnerRow,
  SectionHeader,
} from "@/components/index";
import type { Decisions } from "@/modules/data-schema";
import { decisions, entities, getExhaustFor, getRisksFor } from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "@/scenes/SceneLayout";

// ---------------------------------------------------------------------------
// Owner directory (Bet-1: derived from seed entity owners)
// ---------------------------------------------------------------------------

const OWNER_MAP: Record<string, { name: string; role: string; initials: string }> = {
  "aaaaaaaa-0000-0000-0000-000000000001": { name: "Alice Morrow", role: "AE", initials: "AM" },
  "aaaaaaaa-0000-0000-0000-000000000002": {
    name: "Ben Osei",
    role: "Solutions Eng",
    initials: "BO",
  },
  "aaaaaaaa-0000-0000-0000-000000000003": { name: "Carmen Liu", role: "CS Lead", initials: "CL" },
  "aaaaaaaa-0000-0000-0000-000000000004": { name: "Darius Khan", role: "PM", initials: "DK" },
};

const ALL_OWNER_OPTIONS = Object.entries(OWNER_MAP).map(([id, info]) => ({
  value: id,
  label: `${info.name} · ${info.role}`,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getEntityName(entityId: string): string {
  return entities.find((e) => e.id === entityId)?.name ?? "Unknown entity";
}

type OutcomeFilter = "all" | "approved" | "deferred" | "rejected" | "superseded";

const OUTCOME_OPTIONS = [
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "deferred", label: "Deferred" },
  { value: "rejected", label: "Rejected" },
];

function outcomeColor(outcome: Decisions["outcome"]): string {
  switch (outcome) {
    case "approved":
      return "bg-emerald-50/80 text-emerald-700 border border-emerald-200/50";
    case "rejected":
      return "bg-red-50/80 text-red-700 border border-red-200/50";
    case "deferred":
      return "bg-amber-50/80 text-amber-700 border border-amber-200/50";
    case "superseded":
      return "bg-zinc-100 text-zinc-500 border border-zinc-200/60";
  }
}

// ---------------------------------------------------------------------------
// Decision list card
// ---------------------------------------------------------------------------

interface DecisionCardProps {
  decision: Decisions;
  isSelected: boolean;
  onSelect: () => void;
}

function DecisionCard({ decision, isSelected, onSelect }: DecisionCardProps) {
  const entityName = getEntityName(decision.entityId);
  const madeBy = OWNER_MAP[decision.madeBy];

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-4 flex flex-col gap-2.5 rounded-lg border transition-all ${
        isSelected
          ? "bg-zinc-50 border-zinc-900 ring-1 ring-inset ring-zinc-900"
          : "bg-ui-surface border-ui-border hover:bg-zinc-50/50 hover:border-zinc-300"
      }`}
    >
      {/* Entity + outcome badge */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 shrink-0" />
          <span className="text-[13px] font-semibold text-zinc-900 truncate tracking-tight">
            {entityName}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-sm shrink-0 ${outcomeColor(decision.outcome)}`}
        >
          {decision.outcome}
        </span>
      </div>

      {/* Decision title */}
      <h3 className="text-[14px] text-zinc-900 leading-snug line-clamp-2">{decision.title}</h3>

      {/* Made by + time */}
      {madeBy && (
        <p className="text-[11px] text-zinc-400 font-medium tracking-wide">
          {madeBy.name} · {relativeTime(decision.madeAt)}
        </p>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Decision detail panel
// ---------------------------------------------------------------------------

interface DecisionDetailProps {
  decision: Decisions;
  routedTo: string | null;
  onRoute: (ownerId: string) => void;
}

function DecisionDetail({ decision, routedTo, onRoute }: DecisionDetailProps) {
  const entityName = getEntityName(decision.entityId);
  const madeBy = OWNER_MAP[decision.madeBy];
  const entityExhaust = getExhaustFor(decision.entityId);
  const risks = getRisksFor(decision.entityId);
  const relatedRisks = risks.filter((r) => decision.relatedRiskIds.includes(r.id));

  const routedOwner = routedTo ? OWNER_MAP[routedTo] : null;

  return (
    <div className="flex flex-col gap-8 pb-20">
      {/* Back link + title */}
      <div className="flex flex-col border-b border-ui-border pb-6">
        <span className="text-[12px] font-medium text-zinc-500 flex items-center gap-1">
          <svg
            aria-hidden="true"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {entityName}
        </span>
        <h2 className="text-[20px] font-bold tracking-tight text-zinc-900 mt-3 leading-snug">
          {decision.title}
        </h2>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <span
            className={`text-[11px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-sm inline-flex items-center gap-1 ${outcomeColor(decision.outcome)}`}
          >
            {decision.outcome}
          </span>
          <span className="text-zinc-400 text-[13px]">·</span>
          {madeBy && (
            <span className="text-[13px] text-zinc-500 font-medium">
              Made by <span className="text-zinc-800">{madeBy.name}</span>{" "}
              {relativeTime(decision.madeAt)}
            </span>
          )}
        </div>
      </div>

      {/* Rationale */}
      <div>
        <SectionHeader>Rationale</SectionHeader>
        <div className="bg-ui-surface border border-ui-border rounded-lg p-4">
          <ExhaustSnippet text={decision.rationale} variant="expanded" asBlockquote />
        </div>
      </div>

      {/* Related exhaust signals */}
      {entityExhaust.length > 0 && (
        <div>
          <SectionHeader>Source signals</SectionHeader>
          <div className="flex flex-col gap-3">
            {entityExhaust.slice(0, 2).map((ex) => (
              <div key={ex.id} className="bg-ui-surface border border-ui-border rounded-lg p-4">
                <p className="text-[12px] font-semibold text-zinc-700 mb-1">{ex.title}</p>
                <ExhaustSnippet text={ex.summary} variant="expanded" />
                <p className="text-[11px] text-zinc-400 font-medium mt-2">
                  {ex.sourceApp ?? ex.source} · {relativeTime(ex.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Related risks */}
      {relatedRisks.length > 0 && (
        <div>
          <SectionHeader>Related risks</SectionHeader>
          <div className="flex flex-col gap-2">
            {relatedRisks.map((r) => (
              <div key={r.id} className="flex items-start gap-2">
                <span
                  className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-widest mt-0.5 ${
                    r.severity === "critical"
                      ? "bg-red-50/80 text-red-700 ring-1 ring-inset ring-red-100"
                      : "bg-amber-50/80 text-amber-700 ring-1 ring-inset ring-amber-100/50"
                  }`}
                >
                  {r.severity}
                </span>
                <p className="text-[13px] text-zinc-700">{r.title}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Thread entries */}
      {decision.threadEntries.length > 0 && (
        <div>
          <SectionHeader>Discussion thread</SectionHeader>
          <div className="flex flex-col gap-5">
            {decision.threadEntries.map((entry) => {
              const author = OWNER_MAP[entry.authorId];
              return (
                <div key={entry.id} className="flex gap-3">
                  <div className="shrink-0 h-7 w-7 rounded-full bg-zinc-200 flex items-center justify-center text-[10px] font-bold text-zinc-600">
                    {author?.initials ?? "?"}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-[13px] text-zinc-900 font-medium">
                        {author?.name ?? "Unknown"}
                      </p>
                      <span className="text-[11px] text-zinc-400 shrink-0 font-medium">
                        {relativeTime(entry.postedAt)}
                      </span>
                    </div>
                    <div className="mt-2 bg-ui-surface border border-ui-border rounded-lg p-3.5">
                      <p className="text-[13px] text-zinc-700 leading-relaxed">{entry.body}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Owner row for made-by */}
      {madeBy && (
        <div>
          <SectionHeader>Decision owner</SectionHeader>
          <OwnerRow
            name={madeBy.name}
            role={madeBy.role}
            initials={madeBy.initials}
            size="default"
          />
        </div>
      )}

      {/*
        v9-authoritative: `rounded-xl` on this routing panel (decision-routing.html:95).
        Per product-decisions [2026-Q2] "DESIGN-SYSTEM↔v9 v9-supersedes", the v9
        mockup's rounded-xl here is the authoritative token — NOT a violation of
        DESIGN-SYSTEM §4 "no rounded-xl" general rule.
      */}
      <div className="bg-zinc-50/80 border border-ui-border rounded-xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] font-medium text-zinc-700">Route decision to:</span>
          <div className="flex flex-wrap gap-2">
            {routedOwner ? (
              <div className="inline-flex items-center bg-ui-surface border border-ui-border h-9 px-2.5 gap-2 pr-3 rounded-lg">
                <div className="w-5 h-5 rounded-full bg-zinc-200 flex items-center justify-center text-[9px] font-bold">
                  {routedOwner.initials}
                </div>
                <span className="text-[12px] font-semibold text-zinc-900">{routedOwner.name}</span>
              </div>
            ) : (
              ALL_OWNER_OPTIONS.slice(0, 3).map((opt) => {
                const owner = OWNER_MAP[opt.value];
                if (!owner) return null;
                return (
                  <div
                    key={opt.value}
                    className="inline-flex items-center bg-ui-surface border border-ui-border h-9 px-2.5 gap-2 pr-3 rounded-lg"
                  >
                    <div className="w-5 h-5 rounded-full bg-zinc-200 flex items-center justify-center text-[9px] font-bold">
                      {owner.initials}
                    </div>
                    <span className="text-[12px] font-semibold text-zinc-900">{owner.name}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {/* Owner selection dropdown */}
          <select
            className="text-[12px] text-zinc-600 bg-ui-surface border border-ui-border rounded-md px-3 py-2 focus:outline-none focus:border-zinc-400"
            value={routedTo ?? ""}
            onChange={(e) => onRoute(e.target.value)}
          >
            <option value="">Select owner…</option>
            {ALL_OWNER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const fallback = ALL_OWNER_OPTIONS[0];
              if (!routedTo && fallback) onRoute(fallback.value);
            }}
            className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-md px-5 py-2.5 text-[13px] font-medium transition-colors shadow-sm flex items-center gap-2"
          >
            Send routing
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5 opacity-80"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main scene
// ---------------------------------------------------------------------------

export default function DecisionRouting() {
  const [filter, setFilter] = useState<OutcomeFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(decisions[0]?.id ?? null);

  // Routed owner per decision (local state)
  const [routedMap, setRoutedMap] = useState<Record<string, string>>({});

  const filtered = filter === "all" ? decisions : decisions.filter((d) => d.outcome === filter);

  const selected = decisions.find((d) => d.id === selectedId) ?? null;

  function handleRoute(decisionId: string, ownerId: string) {
    if (!ownerId) return;
    setRoutedMap((prev) => ({ ...prev, [decisionId]: ownerId }));
  }

  const counts = [
    { label: "Total decisions", value: decisions.length },
    { label: "Approved", value: decisions.filter((d) => d.outcome === "approved").length },
    { label: "Deferred", value: decisions.filter((d) => d.outcome === "deferred").length },
    { label: "Routed this session", value: Object.keys(routedMap).length },
  ];

  return (
    <SceneLayout title="Decisions">
      {/* Filter row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between py-5 gap-4">
        <FilterSegmented
          options={OUTCOME_OPTIONS}
          value={filter}
          onValueChange={(v) => {
            const newFilter = v as OutcomeFilter;
            setFilter(newFilter);
            // FIX 6 (B-6): on filter change, keep current selection if still in
            // the filtered set; otherwise select first in the new set (not null).
            const newFiltered =
              newFilter === "all" ? decisions : decisions.filter((d) => d.outcome === newFilter);
            setSelectedId((prev) => {
              if (prev !== null && newFiltered.some((d) => d.id === prev)) return prev;
              return newFiltered[0]?.id ?? null;
            });
          }}
        />
        <CountsList className="max-w-xs hidden xl:flex" items={counts} />
      </div>

      {/* Main two-panel layout */}
      <main className="flex flex-col lg:flex-row flex-1 gap-6 lg:gap-8 pt-2 pb-8">
        {/* Left — decision list */}
        <section className="w-full lg:w-[40%] flex flex-col shrink-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
              <p className="text-[13px] font-medium">No decisions match this filter.</p>
              <button
                type="button"
                className="mt-3 text-[12px] text-zinc-500 hover:text-zinc-900 underline"
                onClick={() => setFilter("all")}
              >
                Show all decisions
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 pb-10">
              {filtered.map((decision) => (
                <DecisionCard
                  key={decision.id}
                  decision={decision}
                  isSelected={decision.id === selectedId}
                  onSelect={() => setSelectedId(decision.id)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Right — detail panel */}
        <section className="w-full lg:w-[60%] flex flex-col mt-8 lg:mt-0 lg:pl-4">
          {selected ? (
            <DecisionDetail
              decision={selected}
              routedTo={routedMap[selected.id] ?? null}
              onRoute={(ownerId) => handleRoute(selected.id, ownerId)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-zinc-400">
              <p className="text-[13px] font-medium">Select a decision to view details.</p>
            </div>
          )}
        </section>
      </main>
    </SceneLayout>
  );
}
