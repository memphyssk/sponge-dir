/**
 * EmailDigestMock.tsx — Task 2.11, CLASS B integration mock.
 *
 * CLASS B contract:
 *   - Host chrome (mail sidebar, inbox list, reading pane frame) is STATIC markup
 *     faithfully reproducing design/integrations-email.html.
 *     §8 primitives and DESIGN-SYSTEM Aesthetic-DNA do NOT apply to the host shell.
 *   - ONLY the Sponge digest body region is fixture-driven (Bet-1 / BOARD-V-2).
 *     All entity names, risk titles, and decision titles resolve from seed selectors.
 *     Zero hardcoded prospect strings in the digest payload.
 *
 * Fixture-driven payload region:
 *   The Sponge digest email body — "Top risks", "Decisions awaiting input", "Recent wins"
 *   sections + summary counts — all sourced from seed entities/risks/decisions/tasks.
 *
 * Static email host chrome carries NO prospect data.
 */

import type { JSX } from "react";
import type { Decisions, Entities, Risks } from "../modules/data-schema/index.js";
import {
  decisions,
  entities,
  getDerivedRiskState,
  getExhaustFor,
  getOpenRisksFor,
  risks,
  tasks,
} from "./__fixtures__/seed.js";

// ---------------------------------------------------------------------------
// Types — digest payload shape (CLASS B injected region only)
// ---------------------------------------------------------------------------

interface DigestRiskRow {
  entity: Entities;
  topRisk: Risks;
  sourceLabel: string;
  ago: string;
}

interface DigestDecisionRow {
  decision: Decisions;
  entity: Entities;
  dueLabel: string;
}

interface DigestWinRow {
  entity: Entities;
  summary: string;
}

// ---------------------------------------------------------------------------
// Derive digest payload from seed
// ---------------------------------------------------------------------------

function buildRiskRows(): DigestRiskRow[] {
  const rows: DigestRiskRow[] = [];
  for (const entity of entities) {
    // FIX 4 (B-6): use getDerivedRiskState so entities omitting the optional
    // persisted riskState field are still correctly classified as at-risk.
    if (getDerivedRiskState(entity.id) !== "at-risk") continue;
    const openRisks = getOpenRisksFor(entity.id).sort((a, b) => {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.severity] - order[b.severity];
    });
    const topRisk = openRisks[0];
    if (!topRisk) continue;
    const exhaust = getExhaustFor(entity.id);
    const firstExhaust = exhaust[0];
    const sourceLabel =
      firstExhaust != null ? capitalise(firstExhaust.sourceApp ?? firstExhaust.source) : "System";
    rows.push({ entity, topRisk, sourceLabel, ago: relativeAgo(topRisk.detectedAt) });
  }
  return rows.slice(0, 3);
}

function buildDecisionRows(): DigestDecisionRow[] {
  const pending = decisions.filter((d) => d.outcome === "deferred" || d.outcome === "approved");
  const rows: DigestDecisionRow[] = [];
  for (const decision of pending.slice(0, 2)) {
    const entity = entities.find((e) => e.id === decision.entityId);
    if (!entity) continue;
    rows.push({ decision, entity, dueLabel: "Due Mon" });
  }
  return rows;
}

function buildWinRows(): DigestWinRow[] {
  const doneTasks = tasks.filter((t) => t.status === "done");
  const rows: DigestWinRow[] = [];
  for (const task of doneTasks.slice(0, 2)) {
    const entity = entities.find((e) => e.id === task.entityId);
    if (!entity) continue;
    rows.push({ entity, summary: task.title });
  }
  return rows;
}

function relativeAgo(iso: string): string {
  // FIX 3 (B-6): clamp elapsed to >= 0 so future-dated records never render
  // negative "ago"; add minute branch for the < 1h case.
  const ms = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(ms / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(ms / 3_600_000);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------------------
// Summary counts (fixture-derived)
// ---------------------------------------------------------------------------

const totalEntities = entities.length;
const openRisksCount = risks.filter((r) => r.status === "open").length;
const pendingDecisions = decisions.filter((d) => d.outcome === "deferred").length;
const inFlightTasks = tasks.filter((t) => t.status !== "done").length;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EmailDigestMock(): JSX.Element {
  const riskRows = buildRiskRows();
  const decisionRows = buildDecisionRows();
  const winRows = buildWinRows();

  return (
    <div className="selection:bg-zinc-200 flex flex-col h-[100dvh] bg-white text-zinc-900 font-sans antialiased text-[14px] overflow-hidden">
      <div className="flex flex-1 overflow-hidden w-full bg-white">
        {/* ---------------------------------------------------------------- */}
        {/* LEFT SIDEBAR — static email host chrome */}
        {/* ---------------------------------------------------------------- */}
        <aside className="hidden lg:flex w-[240px] flex-col border-r border-zinc-200 bg-zinc-50/50 pt-4">
          <div className="px-5 pb-6 flex items-center gap-2">
            <i className="ph-fill ph-envelope-simple text-xl text-zinc-900" />
            <span className="font-bold text-sm tracking-tight text-zinc-900">Mail App</span>
          </div>
          <div className="px-3 mb-6">
            <button
              type="button"
              className="flex items-center gap-2 bg-zinc-900 text-white font-medium text-[14px] px-5 py-2.5 rounded-lg shadow-md"
            >
              <i className="ph ph-pencil-simple text-lg" />
              Compose
            </button>
          </div>
          <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
            <a
              href="/"
              className="flex items-center justify-between px-3 py-2 bg-zinc-200/60 rounded-md text-zinc-900 font-semibold"
            >
              <div className="flex items-center gap-3">
                <i className="ph-fill ph-tray text-lg" />
                <span className="text-[13.5px]">Inbox</span>
              </div>
              <span className="text-[11px] font-bold bg-zinc-900 text-white rounded px-1.5 py-0.5">
                12
              </span>
            </a>
            <a
              href="/"
              className="flex items-center px-3 py-2 rounded-md text-zinc-700 hover:bg-zinc-100"
            >
              <i className="ph ph-star text-lg mr-3" />
              <span className="text-[13.5px] font-medium">Starred</span>
            </a>
            <a
              href="/"
              className="flex items-center px-3 py-2 rounded-md text-zinc-700 hover:bg-zinc-100"
            >
              <i className="ph ph-paper-plane-right text-lg mr-3" />
              <span className="text-[13.5px] font-medium">Sent</span>
            </a>
            <a
              href="/"
              className="flex items-center px-3 py-2 rounded-md text-zinc-700 hover:bg-zinc-100"
            >
              <i className="ph ph-file text-lg mr-3" />
              <span className="text-[13.5px] font-medium">Drafts</span>
            </a>
            <a
              href="/"
              className="flex items-center px-3 py-2 rounded-md text-zinc-700 hover:bg-zinc-100"
            >
              <i className="ph ph-envelope-open text-lg mr-3" />
              <span className="text-[13.5px] font-medium">All Mail</span>
            </a>
            <div className="pt-8 pb-1 px-3 flex items-center justify-between">
              <h3 className="text-[11px] uppercase tracking-wider font-bold text-zinc-400">
                Labels
              </h3>
            </div>
            <a href="/" className="flex items-center px-3 py-1.5 rounded-md text-zinc-700">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-sky-500 mr-3" />
              <span className="text-[13px]">Portfolio</span>
            </a>
            <a
              href="/"
              className="flex items-center px-3 py-1.5 rounded-md text-zinc-900 font-semibold"
            >
              <span className="w-2.5 h-2.5 rounded-[2px] bg-zinc-900 mr-3" />
              <span className="text-[13px]">Sponge</span>
            </a>
          </nav>
        </aside>

        {/* ---------------------------------------------------------------- */}
        {/* MAIN — email reading pane */}
        {/* ---------------------------------------------------------------- */}
        <main className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Reading pane header — static host chrome */}
          <header className="h-14 border-b border-zinc-200 bg-white flex items-center justify-between px-4 lg:px-6 sticky top-0 z-10">
            <div className="flex items-center gap-4">
              <h1 className="text-[16px] font-semibold text-zinc-900 tracking-tight hidden sm:block">
                Inbox
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative hidden sm:block w-64">
                <i className="ph ph-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search mail"
                  readOnly
                  className="w-full bg-zinc-100/80 border border-transparent rounded-full py-1.5 pl-9 pr-4 text-[13px] h-8"
                />
              </div>
              <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-[11px] font-bold text-zinc-700">
                AL
              </div>
            </div>
          </header>

          {/* Email body scroll area */}
          <div className="flex-1 overflow-y-auto">
            <article className="max-w-[720px] mx-auto px-4 sm:px-8 py-8 sm:py-12 bg-white pb-32">
              {/* ---------------------------------------------------------- */}
              {/* SPONGE-INJECTED DIGEST PAYLOAD REGION — fixture-driven (Bet-1)  */}
              {/*                                                                   */}
              {/* All entity names, risk titles, decision titles, and summary        */}
              {/* counts resolve from seed selectors. Zero hardcoded prospect text.  */}
              {/* ---------------------------------------------------------- */}

              {/* Email header — sender info (static labels; no prospect data) */}
              <div className="mb-10">
                <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-zinc-900 leading-tight mb-6">
                  Your portfolio · Mon May 14
                </h2>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-900 rounded flex items-center justify-center shadow-sm">
                      <span className="text-white font-bold text-lg">S</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[14px] text-zinc-900">Sponge</span>
                        <span className="text-[13px] text-zinc-500 font-medium">
                          &lt;portfolio@sponge.app&gt;
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                        to me <i className="ph-fill ph-caret-down text-[10px]" />
                      </div>
                    </div>
                  </div>
                  <div className="text-[12px] text-zinc-400 font-medium">9:01 AM (3 hours ago)</div>
                </div>
              </div>

              <div className="text-zinc-800 leading-relaxed text-[14px]">
                {/* Greeting — static (no prospect name) */}
                <p className="text-[15px] font-medium text-zinc-700 mb-10">
                  Good morning — quick scan before your 10am with the Operating Committee:
                </p>

                {/* TOP RISKS — fixture-driven */}
                <div className="mt-10">
                  <h3 className="text-[11.5px] uppercase tracking-[0.1em] font-bold text-zinc-400 mb-4 flex items-center gap-2">
                    <i className="ph-fill ph-warning-circle text-rose-400 text-sm" />
                    Top {riskRows.length > 0 ? riskRows.length : ""} risk
                    {riskRows.length === 1 ? "" : "s"} this week
                  </h3>
                  {riskRows.length > 0 ? (
                    <div className="space-y-2.5">
                      {riskRows.map(({ entity, topRisk, sourceLabel, ago }) => (
                        <div
                          key={topRisk.id}
                          className="bg-white border border-zinc-200 rounded-lg p-3.5 flex items-start gap-3.5"
                        >
                          <div className="pt-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-baseline justify-between mb-0.5">
                              <span className="font-bold text-[14px] text-zinc-900 tracking-tight">
                                {entity.name}
                              </span>
                              <i className="ph ph-arrow-up-right text-zinc-300 text-sm" />
                            </div>
                            <p className="text-[13px] text-zinc-600 font-medium mb-1.5">
                              {topRisk.title}
                            </p>
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                              <i className="ph-fill ph-envelope-simple" /> {sourceLabel}{" "}
                              <span className="mx-0.5 opacity-50">&bull;</span> {ago}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 text-[13px] text-zinc-500">
                      No open risks this week. Portfolio is on-track.
                    </div>
                  )}
                </div>

                {/* DECISIONS AWAITING INPUT — fixture-driven */}
                <div className="mt-8 pt-4 border-t border-zinc-100">
                  <h3 className="text-[11.5px] uppercase tracking-[0.1em] font-bold text-zinc-400 mb-4 flex items-center gap-2">
                    <i className="ph-fill ph-check-square-offset text-amber-500 text-sm" />
                    Decisions awaiting your input
                  </h3>
                  {decisionRows.length > 0 ? (
                    <div className="space-y-2.5">
                      {decisionRows.map(({ decision, entity, dueLabel }) => (
                        <div
                          key={decision.id}
                          className="bg-white border border-zinc-200 rounded-lg p-3.5"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="font-bold text-[14px] text-zinc-900 tracking-tight mb-0.5">
                                {entity.name}
                              </div>
                              <div className="text-[13px] text-zinc-600 font-medium">
                                {decision.title}
                              </div>
                            </div>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold bg-amber-100 text-amber-800 shrink-0">
                              {dueLabel}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 text-[13px] text-zinc-500">
                      No decisions pending your input.
                    </div>
                  )}
                </div>

                {/* RECENT WINS — fixture-driven */}
                {winRows.length > 0 && (
                  <div className="mt-8 pt-4 border-t border-zinc-100">
                    <h3 className="text-[11.5px] uppercase tracking-[0.1em] font-bold text-zinc-400 mb-4 flex items-center gap-2">
                      <i className="ph-fill ph-trend-up text-emerald-500 text-sm" />
                      Recent wins
                    </h3>
                    <div className="space-y-3 pl-1">
                      {winRows.map(({ entity, summary }) => (
                        <div key={entity.id} className="flex items-start gap-3">
                          <div className="pt-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          </div>
                          <div>
                            <span className="font-bold text-zinc-900">{entity.name}</span>
                            <span className="mx-1 text-zinc-400">·</span>
                            <span className="text-zinc-600">{summary}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SUMMARY COUNTS — fixture-derived */}
                <div className="mt-12 mb-10 pt-8 border-t border-zinc-200/80 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                  <div className="flex items-center gap-1.5 text-[13px] text-zinc-700 font-medium bg-zinc-50 px-3 py-1.5 rounded border border-zinc-200/60">
                    <span className="font-bold text-zinc-900">{totalEntities}</span> entities
                  </div>
                  <span className="text-zinc-300">·</span>
                  <div className="flex items-center gap-1.5 text-[13px] text-zinc-700 font-medium bg-rose-50/50 px-3 py-1.5 rounded border border-rose-100">
                    <span className="font-bold text-rose-600">{openRisksCount}</span> open risks
                  </div>
                  <span className="text-zinc-300">·</span>
                  <div className="flex items-center gap-1.5 text-[13px] text-zinc-700 font-medium bg-amber-50/50 px-3 py-1.5 rounded border border-amber-100">
                    <span className="font-bold text-amber-600">{pendingDecisions}</span> pending
                    decisions
                  </div>
                  <span className="text-zinc-300">·</span>
                  <div className="flex items-center gap-1.5 text-[13px] text-zinc-700 font-medium bg-zinc-50 px-3 py-1.5 rounded border border-zinc-200/60">
                    <span className="font-bold text-zinc-900">{inFlightTasks}</span> in-flight tasks
                  </div>
                </div>

                {/* CTA button — static label (no prospect text) */}
                <div className="mt-10 mb-16 text-center">
                  <button
                    type="button"
                    className="inline-flex items-center justify-center bg-zinc-900 text-white rounded-lg px-8 py-3.5 font-medium text-[15px] tracking-wide shadow-lg"
                  >
                    Open Sponge Dashboard
                    <i className="ph-bold ph-arrow-right ml-2" />
                  </button>
                </div>

                {/* Footer — static host chrome */}
                <div className="text-center pt-8 border-t border-zinc-100">
                  <p className="text-[11px] text-zinc-400 font-medium inline-flex items-center gap-1">
                    <span className="w-3 h-3 bg-zinc-900 rounded-[2px] flex items-center justify-center text-[8px] text-white font-bold">
                      S
                    </span>
                    Sponge &middot; sponge.app
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-2">
                    You&apos;re receiving this because you&apos;re a portfolio operator.
                  </p>
                  <div className="mt-2 text-[11px] text-zinc-400">
                    <a href="/" className="underline hover:text-zinc-600">
                      Unsubscribe
                    </a>
                    <span className="mx-1">·</span>
                    <a href="/" className="underline hover:text-zinc-600">
                      Manage preferences
                    </a>
                  </div>
                </div>
              </div>

              {/* ---------------------------------------------------------- */}
              {/* END SPONGE-INJECTED DIGEST PAYLOAD REGION                    */}
              {/* ---------------------------------------------------------- */}
            </article>
          </div>
        </main>
      </div>
    </div>
  );
}
