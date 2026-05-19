/**
 * SlackMock.tsx — Task 2.10, CLASS B integration mock.
 *
 * CLASS B contract:
 *   - Host chrome (Slack sidebar, channel header, DM list, message composer) is
 *     STATIC markup faithfully reproducing design/integrations-slack.html.
 *     §8 primitives and DESIGN-SYSTEM Aesthetic-DNA do NOT apply to the host shell.
 *     Rounded-xl, shadow-2xl, bg-[#ebebeb], font-bold 700–900, Phosphor icons are
 *     intentional spec — NOT DESIGN-SYSTEM violations.
 *   - ONLY the Sponge-injected message card region is fixture-driven (Bet-1 / BOARD-V-2).
 *     All entity/risk/decision text in the injected card resolves from seed selectors.
 *
 * Fixture-driven payload region:
 *   The Sponge "morning risk brief" message card — the block rendered inside the
 *   Sponge DM channel listing at-risk entities with their risk titles, sourced from
 *   `seed.ts` `entities` + `risks` selectors. Zero hardcoded prospect strings there.
 *
 * Static host chrome carries NO prospect data.
 */

import type { JSX } from "react";
import type { Entities, Risks } from "../modules/data-schema/index.js";
import { entities, getDerivedRiskState, getOpenRisksFor } from "./__fixtures__/seed.js";

// ---------------------------------------------------------------------------
// Types — CLASS B payload only (Bet-1 / BOARD-V-2)
// ---------------------------------------------------------------------------

interface AtRiskEntry {
  entity: Entities;
  topRisk: Risks;
  sourceLabel: string;
}

// ---------------------------------------------------------------------------
// Derive at-risk payload from seed (injected card content only)
// ---------------------------------------------------------------------------

function buildAtRiskEntries(): AtRiskEntry[] {
  const entries: AtRiskEntry[] = [];
  for (const entity of entities) {
    // FIX 4 (B-6): use getDerivedRiskState so entities omitting the optional
    // persisted riskState field are still correctly classified as at-risk.
    if (getDerivedRiskState(entity.id) !== "at-risk") continue;
    const openRisks = getOpenRisksFor(entity.id);
    const topRisk = openRisks.sort((a, b) => {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.severity] - order[b.severity];
    })[0];
    if (!topRisk) continue;
    // Source label derived from risk's sourceExhaustIds length (non-prospect static label)
    const sourceLabel = topRisk.sourceExhaustIds.length > 0 ? "Gmail" : "System";
    entries.push({ entity, topRisk, sourceLabel });
  }
  return entries.slice(0, 3);
}

// ---------------------------------------------------------------------------
// Severity color — maps risk severity to dot color classes (host-shell exempt)
// ---------------------------------------------------------------------------

function severityDotClass(severity: Risks["severity"]): string {
  switch (severity) {
    case "critical":
    case "high":
      return "bg-red-500 ring-4 ring-red-50";
    case "medium":
      return "bg-amber-400 ring-4 ring-amber-50";
    case "low":
      return "bg-zinc-400 ring-4 ring-zinc-100";
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SlackMock(): JSX.Element {
  const atRiskEntries = buildAtRiskEntries();

  return (
    <div className="bg-zinc-200 md:bg-zinc-300/40 text-zinc-900 font-sans antialiased text-[14px] min-h-[100dvh] flex items-center justify-center p-0 md:p-6 lg:p-8">
      {/* Window shell — host Slack chrome */}
      <div
        className="w-full h-[100dvh] md:h-auto md:min-h-[720px] max-w-[1280px] bg-white md:rounded-xl shadow-2xl overflow-hidden flex ring-1 ring-zinc-900/5"
        style={{ maxHeight: "900px", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.15)" }}
      >
        {/* ---------------------------------------------------------------- */}
        {/* LEFT SIDEBAR — static Slack host chrome */}
        {/* ---------------------------------------------------------------- */}
        <aside className="w-[260px] bg-[#ebebeb] flex-col border-r border-zinc-300/60 hidden md:flex h-full">
          {/* Workspace header */}
          <div className="h-[48px] flex items-center justify-between px-4 hover:bg-zinc-300/50 cursor-pointer border-b border-zinc-300/50">
            <div className="flex items-center gap-1">
              <h1 className="font-bold text-[15px] text-zinc-900 tracking-tight">goautonomous</h1>
              <i className="ph ph-caret-down text-zinc-500 text-[10px] mt-0.5" />
            </div>
            <button
              type="button"
              className="w-7 h-7 bg-white rounded-full flex items-center justify-center shadow-sm border border-zinc-200 text-zinc-600"
            >
              <i className="ph ph-pencil-simple text-sm" />
            </button>
          </div>

          {/* Search */}
          <div className="px-3 py-3">
            <button
              type="button"
              className="w-full bg-[#dfdfdf] hover:bg-[#d5d5d5] text-zinc-500 rounded-md h-7 flex items-center px-2.5 text-[13px] border border-zinc-300"
            >
              <i className="ph ph-magnifying-glass mr-2" /> Search...
            </button>
          </div>

          {/* Nav + channels + DMs */}
          <div className="flex-1 overflow-y-auto pb-4 text-[14px]">
            <nav className="flex flex-col mb-4 space-y-[1px]">
              <a
                href="/"
                className="flex items-center px-4 py-1 hover:bg-zinc-300/50 text-zinc-700 font-medium"
              >
                <i className="ph ph-chats text-[18px] mr-3 text-zinc-400" /> Threads
              </a>
              <a
                href="/"
                className="flex items-center px-4 py-1 hover:bg-zinc-300/50 text-zinc-700 font-medium"
              >
                <i className="ph ph-chat-teardrop text-[18px] mr-3 text-zinc-400" /> All DMs
              </a>
              <a
                href="/"
                className="flex items-center px-4 py-1 hover:bg-zinc-300/50 text-zinc-700 font-medium"
              >
                <i className="ph ph-bell text-[18px] mr-3 text-zinc-400" /> Activity
              </a>
              <a
                href="/"
                className="flex items-center px-4 py-1 hover:bg-zinc-300/50 text-zinc-700 font-medium"
              >
                <i className="ph ph-file-text text-[18px] mr-3 text-zinc-400" /> Drafts
              </a>
            </nav>

            {/* Channels */}
            <div className="mb-5">
              <div className="px-4 py-1 mb-1 text-zinc-500">
                <h2 className="text-[12px] font-bold uppercase tracking-wider">
                  Channels <i className="ph ph-caret-down text-[10px] ml-1" />
                </h2>
              </div>
              <ul className="space-y-[1px]">
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-600"
                  >
                    <span className="text-zinc-400 mr-2">#</span> deal-pipeline
                  </a>
                </li>
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-600"
                  >
                    <span className="text-zinc-400 mr-2">#</span> portfolio-updates
                  </a>
                </li>
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-900 font-medium"
                  >
                    <span className="mr-2">#</span> exec-alerts{" "}
                    <span className="ml-auto w-2 h-2 rounded-full bg-red-500" />
                  </a>
                </li>
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-600"
                  >
                    <span className="text-zinc-400 mr-2">#</span> general
                  </a>
                </li>
              </ul>
            </div>

            {/* Direct messages */}
            <div>
              <div className="px-4 py-1 mb-1 text-zinc-500">
                <h2 className="text-[12px] font-bold uppercase tracking-wider">
                  Direct messages <i className="ph ph-caret-down text-[10px] ml-1" />
                </h2>
              </div>
              <ul className="space-y-[1px]">
                {/* Sponge app — active DM */}
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 bg-[#d5d5d5] text-zinc-900 font-medium"
                  >
                    <div className="relative w-4 h-4 rounded bg-zinc-900 flex items-center justify-center text-white text-[9px] font-bold mr-2">
                      S
                      <div className="absolute -bottom-[2px] -right-[2px] w-2 h-2 bg-emerald-500 border border-[#d5d5d5] rounded-full" />
                    </div>
                    Sponge{" "}
                    <span className="bg-zinc-200/80 text-zinc-500 text-[9px] px-1 py-0.5 rounded ml-1.5 uppercase font-bold tracking-wide">
                      App
                    </span>
                  </a>
                </li>
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-600"
                  >
                    <div className="relative w-4 h-4 rounded bg-zinc-200 flex items-center justify-center text-[8px] font-bold text-zinc-700 mr-2">
                      AL
                      <div className="absolute -bottom-[2px] -right-[2px] w-2 h-2 bg-emerald-500 border border-[#ebebeb] rounded-full" />
                    </div>
                    Alice Morrow
                  </a>
                </li>
                <li>
                  <a
                    href="/"
                    className="flex items-center px-4 py-[3px] h-7 hover:bg-zinc-300/50 text-zinc-600"
                  >
                    <div className="relative w-4 h-4 rounded bg-zinc-200 flex items-center justify-center text-[8px] font-bold text-zinc-700 mr-2">
                      BO
                    </div>
                    Ben Osei
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </aside>

        {/* ---------------------------------------------------------------- */}
        {/* MAIN — DM channel with Sponge app */}
        {/* ---------------------------------------------------------------- */}
        <main className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Channel header — static host chrome */}
          <header className="h-[48px] border-b border-zinc-200 flex items-center justify-between px-5 bg-white">
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded bg-zinc-900 flex items-center justify-center text-white text-xs font-bold relative">
                S
                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-500 border border-white rounded-full" />
              </div>
              <div className="flex items-baseline gap-2">
                <h2 className="font-bold text-[15px] text-zinc-900 tracking-tight">Sponge</h2>
                <span className="bg-zinc-100 text-zinc-500 text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded font-bold">
                  App
                </span>
                <span className="text-zinc-400 text-[13px] hidden sm:inline-block ml-1 before:content-['·'] before:mr-2">
                  operating layer
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-zinc-400">
              <button
                type="button"
                className="w-8 h-8 flex items-center justify-center hover:bg-zinc-100 rounded"
              >
                <i className="ph ph-phone-call text-lg" />
              </button>
              <button
                type="button"
                className="w-8 h-8 flex items-center justify-center hover:bg-zinc-100 rounded"
              >
                <i className="ph ph-magnifying-glass text-lg" />
              </button>
            </div>
          </header>

          {/* Message list */}
          <div className="flex-1 overflow-y-auto pt-6 pb-4 flex flex-col justify-end">
            {/* Date divider — static host chrome */}
            <div className="relative flex items-center justify-center my-4">
              <hr className="absolute w-full border-t border-zinc-200 z-0" />
              <span className="bg-white px-4 text-[12px] font-bold text-zinc-800 z-10 border border-zinc-200 rounded-full py-1 shadow-sm">
                Today
              </span>
            </div>

            <div className="flex flex-col w-full space-y-1">
              {/* ---------------------------------------------------------- */}
              {/* SPONGE-INJECTED PAYLOAD REGION — fixture-driven (Bet-1)    */}
              {/*                                                             */}
              {/* All entity names and risk titles come from seed selectors.  */}
              {/* Zero hardcoded prospect strings below this comment.         */}
              {/* ---------------------------------------------------------- */}
              <div className="flex gap-3 px-5 py-2 hover:bg-zinc-50/50">
                <div className="w-9 h-9 rounded bg-zinc-900 flex items-center justify-center text-white font-bold text-lg mt-0.5 shadow-sm">
                  S
                </div>
                <div className="flex-1 min-w-0 pb-1">
                  {/* Message header — static chrome labels */}
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-bold text-[15px] text-zinc-900">Sponge</span>
                    <span className="bg-zinc-100 text-zinc-500 text-[9px] uppercase tracking-widest px-1 py-0.5 rounded font-bold">
                      App
                    </span>
                    <span className="text-xs text-zinc-400">9:01 AM</span>
                  </div>
                  {/* Payload body — fixture-driven */}
                  <div className="text-[14px] leading-relaxed text-zinc-800 space-y-3">
                    <p>
                      Your portfolio has{" "}
                      <span className="font-semibold">{atRiskEntries.length} new risk</span>
                      {atRiskEntries.length === 1 ? "" : "s"} since you logged off:
                    </p>
                    {atRiskEntries.length > 0 ? (
                      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden shadow-sm max-w-xl">
                        <div className="p-3">
                          <ul className="space-y-2">
                            {atRiskEntries.map(({ entity, topRisk, sourceLabel }) => (
                              <li key={entity.id} className="flex items-start gap-2.5">
                                <div
                                  className={`w-2 h-2 rounded-full mt-1.5 ${severityDotClass(topRisk.severity)}`}
                                />
                                <div>
                                  <span className="font-bold text-zinc-900">{entity.name}</span>{" "}
                                  <span className="text-zinc-500">
                                    — {topRisk.title} ({sourceLabel})
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="bg-zinc-50 px-3 py-2 border-t border-zinc-200">
                          <button
                            type="button"
                            className="text-[13px] font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-100 px-3 py-1.5 rounded shadow-sm flex items-center gap-1.5"
                          >
                            Open risks in Sponge <i className="ph ph-arrow-right text-zinc-400" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 max-w-xl">
                        <p className="text-zinc-500 text-[13px]">
                          No open risks at this time. Portfolio is on-track.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {/* ---------------------------------------------------------- */}
              {/* END SPONGE-INJECTED PAYLOAD REGION                          */}
              {/* ---------------------------------------------------------- */}
            </div>
          </div>

          {/* Message composer — static host chrome */}
          <div className="px-5 pb-5 pt-2">
            <div className="border border-zinc-300 rounded-[10px] bg-white overflow-hidden shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
              <div className="h-9 border-b border-zinc-100 bg-zinc-50 flex items-center px-1 gap-0.5">
                <button
                  type="button"
                  className="w-7 h-7 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 rounded text-sm"
                >
                  <b>B</b>
                </button>
                <button
                  type="button"
                  className="w-7 h-7 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 rounded text-sm"
                >
                  <i>I</i>
                </button>
                <button
                  type="button"
                  className="w-7 h-7 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 rounded text-sm underline"
                >
                  U
                </button>
                <div className="w-px h-4 bg-zinc-300 mx-1" />
                <button
                  type="button"
                  className="w-7 h-7 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 rounded"
                >
                  <i className="ph ph-link" />
                </button>
                <button
                  type="button"
                  className="w-7 h-7 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 rounded"
                >
                  <i className="ph ph-list-bullets" />
                </button>
              </div>
              <div className="p-3">
                <textarea
                  className="w-full text-[14px] text-zinc-900 placeholder:text-zinc-400 resize-none outline-none"
                  rows={1}
                  placeholder="Message Sponge..."
                  readOnly
                />
              </div>
            </div>
          </div>
        </main>

        {/* ---------------------------------------------------------------- */}
        {/* RIGHT PANEL — "About this app" — static host chrome */}
        {/* ---------------------------------------------------------------- */}
        <aside className="w-[300px] bg-white border-l border-zinc-200 hidden lg:flex flex-col">
          <header className="h-[48px] border-b border-zinc-200 flex items-center justify-between px-4">
            <h2 className="font-bold text-zinc-900 text-[15px]">About this app</h2>
            <button type="button" className="text-zinc-400 hover:text-zinc-600">
              <i className="ph ph-x" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
            <div className="flex flex-col items-center text-center pb-5 border-b border-zinc-100">
              <div className="w-20 h-20 rounded-xl bg-zinc-900 flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-lg relative">
                S
                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <h3 className="font-bold text-xl text-zinc-900 mb-1 tracking-tight">Sponge</h3>
              <p className="text-[13px] text-zinc-500 leading-relaxed px-2">
                Sponge is the operating layer for your portfolio. Synthesizes exhaust into a live
                cross-entity picture; orchestrates tasks, agents, and decisions.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1 px-1">
                Quick Actions
              </h4>
              <button
                type="button"
                className="w-full bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 rounded-lg p-3 text-left shadow-sm flex items-center justify-between"
              >
                <span className="text-[13px] font-medium text-zinc-800">
                  Open portfolio in Sponge
                </span>
                <i className="ph ph-arrow-up-right text-zinc-400" />
              </button>
              <button
                type="button"
                className="w-full bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 rounded-lg p-3 text-left shadow-sm flex items-center justify-between"
              >
                <span className="text-[13px] font-medium text-zinc-800">
                  Open decisions in Sponge
                </span>
                <i className="ph ph-arrow-up-right text-zinc-400" />
              </button>
              <button
                type="button"
                className="w-full bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 rounded-lg p-3 text-left shadow-sm flex items-center justify-between"
              >
                <span className="text-[13px] font-medium text-zinc-800">Open settings</span>
                <i className="ph ph-gear text-zinc-400" />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
