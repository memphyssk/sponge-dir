/**
 * CrmSidebarMock.tsx — Task 2.12, CLASS B integration mock.
 *
 * CLASS B contract:
 *   - Host chrome (CRM sidebar nav, account record header, tabs, fields, activity,
 *     opportunities, files) is STATIC markup faithfully reproducing
 *     design/integrations-crm.html.
 *     §8 primitives and DESIGN-SYSTEM Aesthetic-DNA do NOT apply to the host shell.
 *   - ONLY the Sponge sidebar panel (right column) is fixture-driven (Bet-1 / BOARD-V-2).
 *     All entity name, risk title, exhaust summary, task titles, and decision titles
 *     in the panel resolve from seed selectors. Zero hardcoded prospect strings there.
 *
 * Fixture-driven payload region:
 *   The right-hand Sponge sidebar panel — "Linked Sponge Entity", "Latest Exhaust",
 *   "Open Risks", "Open Tasks", "Pending Decisions", "Agent Dispatches" — all sourced
 *   from seed selectors for the first at-risk entity in the seed.
 *
 * Static CRM host chrome carries NO prospect data (account name "Cardinal Air Systems"
 * in the host chrome is a static mock label consistent with the mockup spec; all
 * Sponge-surfaced data resolves from fixture).
 */

import type { JSX } from "react";
import type {
  Agents,
  Decisions,
  Entities,
  Exhaust,
  Risks,
  Tasks,
} from "../modules/data-schema/index.js";
import {
  entities,
  getAgentsFor,
  getDecisionsFor,
  getDerivedRiskState,
  getExhaustFor,
  getOpenRisksFor,
  getTasksFor,
} from "./__fixtures__/seed.js";

// ---------------------------------------------------------------------------
// Types — sidebar payload (CLASS B injected region only)
// ---------------------------------------------------------------------------

interface SidebarPayload {
  entity: Entities;
  topExhaust: Exhaust | null;
  openRisks: Risks[];
  openTasks: Tasks[];
  pendingDecisions: Decisions[];
  agents: Agents[];
}

// ---------------------------------------------------------------------------
// Derive sidebar payload from seed
// ---------------------------------------------------------------------------

function buildSidebarPayload(): SidebarPayload | null {
  // FIX 4 (B-6): use getDerivedRiskState so entities omitting the optional
  // persisted riskState field are still correctly classified as at-risk.
  // Pick the first at-risk entity — this is the CRM "linked entity"
  const entity = entities.find((e) => getDerivedRiskState(e.id) === "at-risk");
  if (!entity) return null;

  const exhaustItems = getExhaustFor(entity.id);
  const topExhaust = exhaustItems[0] ?? null;
  const openRisks = getOpenRisksFor(entity.id);
  const openTasks = getTasksFor(entity.id).filter((t) => t.status !== "done");
  const pendingDecisions = getDecisionsFor(entity.id).filter((d) => d.outcome === "deferred");
  const agentsForEntity = getAgentsFor(entity.id);

  return {
    entity,
    topExhaust,
    openRisks,
    openTasks,
    pendingDecisions,
    agents: agentsForEntity,
  };
}

function relativeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const h = Math.floor(ms / 3_600_000);
  if (h < 1) return `${Math.floor(ms / 60_000)}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sourceIcon(sourceApp: string | undefined, source: string): string {
  const app = sourceApp ?? source;
  if (app === "gmail" || app === "email") return "ph ph-envelope-simple text-blue-500";
  if (app === "slack" || app === "chat") return "ph ph-slack-logo text-purple-500";
  if (app === "zoom" || app === "call") return "ph ph-video-camera text-sky-500";
  if (app === "linear" || app === "tracker") return "ph ph-check-square text-indigo-500";
  return "ph ph-brain text-zinc-400";
}

// FIX 5 (B-6): resolve assigneeId through the shared owner map so avatars
// render real initials ("AM"/"BO") instead of UUID digit slices ("0"/"2").
const OWNER_MAP: Record<string, { name: string; initials: string }> = {
  "aaaaaaaa-0000-0000-0000-000000000001": { name: "Alice Morrow", initials: "AM" },
  "aaaaaaaa-0000-0000-0000-000000000002": { name: "Ben Osei", initials: "BO" },
  "aaaaaaaa-0000-0000-0000-000000000003": { name: "Carmen Liu", initials: "CL" },
  "aaaaaaaa-0000-0000-0000-000000000004": { name: "Darius Khan", initials: "DK" },
};

function resolveInitials(assigneeId: string): string {
  return OWNER_MAP[assigneeId]?.initials ?? initials(assigneeId.slice(0, 2));
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// ---------------------------------------------------------------------------
// Empty state — no matching entity
// ---------------------------------------------------------------------------

function NoSpongeContext(): JSX.Element {
  return (
    <div className="p-4 flex flex-col gap-3">
      <div className="flex gap-3 items-start">
        <div className="w-8 h-8 bg-zinc-900 text-white rounded-[6px] flex items-center justify-center font-bold text-[16px]">
          S
        </div>
        <div>
          <h2 className="font-semibold text-zinc-900 leading-tight">Sponge</h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-[6px] h-[6px] rounded-full bg-zinc-300" />
            <span className="text-[11px] text-zinc-400 font-medium tracking-wide">NO CONTEXT</span>
          </div>
        </div>
      </div>
      <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4 text-[13px] text-zinc-500 leading-relaxed">
        No Sponge context found for this CRM record. Link an entity in Sponge to surface risks,
        tasks, and decisions here.
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CrmSidebarMock(): JSX.Element {
  const payload = buildSidebarPayload();

  return (
    <div className="min-h-[100dvh] w-full flex flex-col md:flex-row overflow-hidden bg-white text-[14px] font-sans antialiased text-zinc-900">
      {/* ------------------------------------------------------------------ */}
      {/* LEFT NAV — static CRM host chrome */}
      {/* ------------------------------------------------------------------ */}
      <aside className="w-full md:w-[240px] flex-shrink-0 bg-zinc-50 border-r border-zinc-200 flex-col h-[100dvh] overflow-y-auto hidden md:flex">
        {/* App header — static */}
        <div className="h-14 flex items-center px-4 border-b border-zinc-200/60 sticky top-0 bg-zinc-50/95">
          <i className="ph ph-cloud-check text-xl text-zinc-600 mr-2" />
          <span className="font-semibold text-zinc-700 tracking-tight">Salesforce</span>
        </div>
        <nav className="flex flex-col gap-1 p-3">
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-house text-[18px] text-zinc-400" />
            <span className="font-medium">Home</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 bg-zinc-100 text-zinc-900 rounded-md"
          >
            <i className="ph ph-buildings text-[18px]" />
            <span className="font-medium">Accounts</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-users text-[18px] text-zinc-400" />
            <span className="font-medium">Contacts</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-chart-line-up text-[18px] text-zinc-400" />
            <span className="font-medium">Opportunities</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-target text-[18px] text-zinc-400" />
            <span className="font-medium">Leads</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-chart-pie-slice text-[18px] text-zinc-400" />
            <span className="font-medium">Reports</span>
          </a>
          <a
            href="/"
            className="flex items-center gap-3 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-check-square text-[18px] text-zinc-400" />
            <span className="font-medium">Tasks</span>
          </a>
        </nav>
        <div className="px-6 py-2">
          <div className="h-px bg-zinc-200" />
        </div>
        {/* Recent accounts — static labels */}
        <div className="px-3 pb-6 flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 px-3 py-2">
            Recent Accounts
          </span>
          <a
            href="/"
            className="flex items-center px-3 py-1.5 text-zinc-600 hover:text-zinc-900 text-[13px] hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-clock-counter-clockwise text-zinc-400 mr-2" />
            <span>Bayou Boiler Works</span>
          </a>
          <a
            href="/"
            className="flex items-center px-3 py-1.5 text-zinc-600 hover:text-zinc-900 text-[13px] hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-clock-counter-clockwise text-zinc-400 mr-2" />
            <span>Magnolia Service Co.</span>
          </a>
          <a
            href="/"
            className="flex items-center px-3 py-1.5 text-zinc-600 hover:text-zinc-900 text-[13px] hover:bg-zinc-100 rounded-md"
          >
            <i className="ph ph-clock-counter-clockwise text-zinc-400 mr-2" />
            <span>Iron Triangle HVAC</span>
          </a>
        </div>
        {/* User footer — static */}
        <div className="mt-auto p-4 border-t border-zinc-200 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-[11px] font-bold text-zinc-700">
            DP
          </div>
          <div className="flex flex-col">
            <span className="text-[13px] font-medium text-zinc-800 leading-tight">Devon Patel</span>
            <span className="text-[11px] text-zinc-500">Account Executive</span>
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* MAIN — CRM record view */}
      {/* ------------------------------------------------------------------ */}
      <main className="flex-1 w-full flex flex-col min-w-0 bg-white h-[100dvh] overflow-y-auto">
        {/* Breadcrumb — static */}
        <div className="px-8 pt-6 pb-2">
          <div className="flex items-center text-[12px] font-medium text-zinc-500 gap-2 mb-2">
            <a href="/" className="hover:text-zinc-800">
              Accounts
            </a>
            <i className="ph ph-caret-right text-zinc-400 text-[10px]" />
            <span className="text-zinc-800">Cardinal Air Systems</span>
          </div>
        </div>

        {/* Record header — static host chrome */}
        <header className="px-8 pb-6 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="text-[24px] font-semibold tracking-tight text-zinc-900 leading-none">
              Cardinal Air Systems
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Active Customer
              </span>
              <div className="text-zinc-500 flex items-center gap-2">
                <span>Industry: HVAC</span>
                <span className="text-zinc-300">·</span>
                <span>Annual revenue: $42M</span>
                <span className="text-zinc-300">·</span>
                <span>Employees: 280</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="px-3 py-1.5 text-[13px] font-medium text-zinc-700 bg-white border border-zinc-200 rounded-md shadow-sm hover:bg-zinc-50"
            >
              Edit
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-[13px] font-medium text-zinc-700 bg-white border border-zinc-200 rounded-md shadow-sm hover:bg-zinc-50"
            >
              Log call
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-[13px] font-medium text-white bg-zinc-900 border border-zinc-900 rounded-md shadow-sm hover:bg-zinc-800"
            >
              Send email
            </button>
          </div>
        </header>

        {/* Tab bar — static */}
        <div className="px-8 border-b border-zinc-200 bg-white sticky top-0 z-10">
          <nav className="flex gap-6 text-[14px]">
            <button
              type="button"
              className="py-3 font-medium text-zinc-900 border-b-2 border-zinc-900 mb-[-1px]"
            >
              Overview
            </button>
            <button type="button" className="py-3 font-medium text-zinc-500 hover:text-zinc-800">
              Activity
            </button>
            <button
              type="button"
              className="py-3 font-medium text-zinc-500 hover:text-zinc-800 flex items-center gap-1.5"
            >
              Opportunities{" "}
              <span className="bg-zinc-100 text-zinc-600 px-1.5 py-0 rounded text-[11px] font-bold">
                2
              </span>
            </button>
            <button type="button" className="py-3 font-medium text-zinc-500 hover:text-zinc-800">
              Tasks
            </button>
            <button type="button" className="py-3 font-medium text-zinc-500 hover:text-zinc-800">
              Notes
            </button>
          </nav>
        </div>

        {/* Record body — static host chrome */}
        <div className="flex-1 bg-zinc-50/50 p-6 lg:p-8">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 max-w-5xl">
            {/* Left column */}
            <div className="flex flex-col gap-6">
              {/* About section — static */}
              <section className="bg-white border border-zinc-200 rounded-lg p-5">
                <h2 className="text-[15px] font-semibold text-zinc-900 mb-4 flex justify-between items-center">
                  About
                  <i className="ph ph-caret-down text-zinc-400" />
                </h2>
                <div className="space-y-3">
                  <div className="grid grid-cols-3 py-1 border-b border-zinc-100 pb-2">
                    <span className="text-zinc-500 text-[13px]">Type</span>
                    <span className="col-span-2 text-zinc-900 text-[13px]">Customer - Direct</span>
                  </div>
                  <div className="grid grid-cols-3 py-1 border-b border-zinc-100 pb-2">
                    <span className="text-zinc-500 text-[13px]">Industry</span>
                    <span className="col-span-2 text-zinc-900 text-[13px]">HVAC</span>
                  </div>
                  <div className="grid grid-cols-3 py-1 border-b border-zinc-100 pb-2">
                    <span className="text-zinc-500 text-[13px]">Phone</span>
                    <span className="col-span-2 text-zinc-900 text-[13px]">(555) 019-8472</span>
                  </div>
                  <div className="grid grid-cols-3 py-1">
                    <span className="text-zinc-500 text-[13px]">Billing address</span>
                    <span className="col-span-2 text-zinc-900 text-[13px] leading-relaxed">
                      Chicago, IL
                    </span>
                  </div>
                </div>
              </section>

              {/* Recent activity — static */}
              <section className="bg-white border border-zinc-200 rounded-lg p-5">
                <h2 className="text-[15px] font-semibold text-zinc-900 mb-4">Recent activity</h2>
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center">
                      <i className="ph ph-phone text-zinc-500" />
                    </div>
                    <div className="flex-1 pt-1.5">
                      <p className="text-[13px] text-zinc-900 font-medium">Call logged</p>
                      <p className="text-[13px] text-zinc-600 mt-0.5">
                        Discussed Q3 maintenance contract renewal.
                      </p>
                      <span className="text-[11px] text-zinc-500 block mt-1">
                        Devon Patel &middot; Today, 10:15 AM
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center">
                      <i className="ph ph-envelope-simple text-blue-500" />
                    </div>
                    <div className="flex-1 pt-1.5">
                      <p className="text-[13px] text-zinc-900 font-medium">
                        Email sent: &ldquo;Updated Proposals attached&rdquo;
                      </p>
                      <span className="text-[11px] text-zinc-500 block mt-1">
                        Devon Patel &middot; Yesterday, 4:30 PM
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Right column — static CRM sections */}
            <div className="flex flex-col gap-6">
              {/* Open opportunities — static */}
              <section className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
                <div className="p-5 pb-4 border-b border-zinc-200 flex justify-between items-center">
                  <h2 className="text-[15px] font-semibold text-zinc-900">Open opportunities</h2>
                  <button
                    type="button"
                    className="text-blue-600 hover:underline text-[13px] font-medium"
                  >
                    New
                  </button>
                </div>
                <div className="divide-y divide-zinc-100">
                  <a href="/" className="block p-4 hover:bg-zinc-50">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="text-[13px] font-medium text-blue-600">Q4 Fleet Upgrade</h3>
                      <span className="text-[13px] font-semibold text-zinc-900">$145,000</span>
                    </div>
                    <div className="flex justify-between items-center text-[12px]">
                      <span className="text-zinc-500">Stage: Negotiation/Review</span>
                      <span className="text-zinc-500">Close: Nov 15</span>
                    </div>
                    <div className="w-full h-1 bg-zinc-100 rounded-full mt-2">
                      <div className="w-[80%] h-full bg-blue-500 rounded-full" />
                    </div>
                  </a>
                  <a href="/" className="block p-4 hover:bg-zinc-50">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="text-[13px] font-medium text-blue-600">
                        Annual Maintenance Renewal
                      </h3>
                      <span className="text-[13px] font-semibold text-zinc-900">$82,500</span>
                    </div>
                    <div className="flex justify-between items-center text-[12px]">
                      <span className="text-zinc-500">Stage: Proposal Delivered</span>
                      <span className="text-zinc-500">Close: Dec 01</span>
                    </div>
                    <div className="w-full h-1 bg-zinc-100 rounded-full mt-2">
                      <div className="w-[40%] h-full bg-blue-500 rounded-full" />
                    </div>
                  </a>
                </div>
              </section>

              {/* Recent files — static */}
              <section className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
                <div className="p-5 pb-4 border-b border-zinc-200">
                  <h2 className="text-[15px] font-semibold text-zinc-900">Recent files</h2>
                </div>
                <div className="divide-y divide-zinc-100">
                  <div className="flex items-center gap-3 p-4 hover:bg-zinc-50">
                    <div className="w-8 h-8 rounded bg-red-50 text-red-500 flex items-center justify-center">
                      <i className="ph ph-file-pdf text-[18px]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] font-medium text-zinc-900">
                        Q4_Fleet_Upgrade_Proposal_v2.pdf
                      </p>
                      <p className="text-[11px] text-zinc-500">Oct 26 &middot; 2.4 MB</p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* ------------------------------------------------------------------ */}
      {/* RIGHT SIDEBAR — SPONGE-INJECTED PAYLOAD REGION (fixture-driven)     */}
      {/*                                                                      */}
      {/* All entity/risk/exhaust/task/decision content in this panel resolves  */}
      {/* from seed selectors. Zero hardcoded prospect strings below.           */}
      {/* ------------------------------------------------------------------ */}
      <aside className="w-full lg:w-[320px] xl:w-[340px] flex-shrink-0 bg-white border-l border-zinc-200 h-[100dvh] overflow-y-auto hidden lg:flex flex-col">
        {payload === null ? (
          <NoSpongeContext />
        ) : (
          <>
            {/* Panel header */}
            <div className="p-4 border-b border-zinc-100 sticky top-0 bg-white/95 z-20 flex justify-between items-start">
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-zinc-900 text-white rounded-[6px] flex items-center justify-center font-bold text-[16px]">
                  S
                </div>
                <div>
                  <h2 className="font-semibold text-zinc-900 leading-tight">Sponge</h2>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-[6px] h-[6px] rounded-full bg-emerald-500" />
                    <span className="text-[11px] text-zinc-400 font-medium tracking-wide">
                      OPERATING LAYER
                    </span>
                  </div>
                </div>
              </div>
              <a href="/" className="text-zinc-400 hover:text-zinc-800 p-1">
                <i className="ph ph-arrow-up-right text-[16px]" />
              </a>
            </div>

            <div className="p-4 flex flex-col gap-6">
              {/* Linked entity */}
              <section className="flex flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                  Linked Sponge Entity
                </span>
                <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3">
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-zinc-900 text-[14px]">
                      {payload.entity.name}
                    </h3>
                    <i className="ph ph-arrow-right text-zinc-300" />
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {getDerivedRiskState(payload.entity.id) === "at-risk" ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 text-[9px] font-bold uppercase tracking-wider">
                        <span className="w-1 h-1 rounded-full bg-red-500" />
                        At-Risk
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[9px] font-bold uppercase tracking-wider">
                        <span className="w-1 h-1 rounded-full bg-emerald-500" />
                        On-Track
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-500 font-medium">
                      {payload.entity.trajectory}
                    </span>
                  </div>
                </div>
              </section>

              {/* Latest exhaust */}
              {payload.topExhaust && (
                <section className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                    Latest Exhaust
                  </span>
                  <div className="bg-white border border-zinc-200 rounded-lg p-3 relative overflow-hidden">
                    <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-red-400/80 rounded-l-lg" />
                    <div className="pl-2">
                      <p className="text-[13px] text-zinc-700 font-medium italic leading-relaxed">
                        &ldquo;{payload.topExhaust.summary}&rdquo;
                      </p>
                      <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-zinc-100">
                        <i
                          className={`${sourceIcon(payload.topExhaust.sourceApp, payload.topExhaust.source)} text-[14px]`}
                        />
                        <span className="text-[11px] font-medium text-zinc-500">
                          {capitalise(payload.topExhaust.sourceApp ?? payload.topExhaust.source)}{" "}
                          &middot; {relativeAgo(payload.topExhaust.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Open risks */}
              <section className="flex flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                  Open Risks ({payload.openRisks.length})
                </span>
                {payload.openRisks.length > 0 ? (
                  <div className="flex flex-col gap-1">
                    {payload.openRisks.map((risk) => (
                      <div
                        key={risk.id}
                        className="flex items-start gap-2.5 p-2 -mx-2 hover:bg-zinc-50 rounded-md"
                      >
                        <div className="mt-[5px]">
                          <span
                            className={`block w-2.5 h-2.5 rounded-full ${
                              risk.severity === "critical" || risk.severity === "high"
                                ? "bg-red-500"
                                : "bg-amber-400"
                            }`}
                          />
                        </div>
                        <div className="flex-1">
                          <p className="text-[13px] font-semibold text-zinc-900">{risk.title}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            Severity: {risk.severity} &middot; {relativeAgo(risk.detectedAt)}
                          </p>
                        </div>
                        <i className="ph ph-caret-right text-zinc-300 mt-1" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-zinc-500 px-1">No open risks.</p>
                )}
              </section>

              <hr className="border-zinc-100 mx-1" />

              {/* Open tasks */}
              <section className="flex flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                  Open Tasks ({payload.openTasks.length})
                </span>
                {payload.openTasks.length > 0 ? (
                  <div className="flex flex-col gap-1 -mx-2">
                    {payload.openTasks.slice(0, 3).map((task) => (
                      <label
                        key={task.id}
                        className="flex items-start gap-3 p-2 hover:bg-zinc-50 rounded-md cursor-pointer"
                      >
                        <div className="mt-0.5">
                          <input
                            type="checkbox"
                            readOnly
                            className="w-4 h-4 rounded border-zinc-300"
                          />
                        </div>
                        <div className="flex-1">
                          <p className="text-[13px] font-medium text-zinc-900">{task.title}</p>
                          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-zinc-500">
                            {task.assigneeId && (
                              <span className="w-4 h-4 rounded-full bg-zinc-200 flex items-center justify-center text-[8px] font-bold text-zinc-600">
                                {resolveInitials(task.assigneeId)}
                              </span>
                            )}
                            {task.dueAt ? (
                              <span className="text-amber-600 font-medium">
                                Due{" "}
                                {new Date(task.dueAt).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            ) : (
                              <span>{relativeAgo(task.updatedAt)}</span>
                            )}
                          </div>
                        </div>
                      </label>
                    ))}
                    {payload.openTasks.length > 3 && (
                      <a
                        href="/"
                        className="text-[12px] font-medium text-zinc-500 hover:text-zinc-900 px-2 py-1 mt-1 w-fit"
                      >
                        + {payload.openTasks.length - 3} more tasks
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-[13px] text-zinc-500 px-1">No open tasks.</p>
                )}
              </section>

              <hr className="border-zinc-100 mx-1" />

              {/* Pending decisions */}
              <section className="flex flex-col gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                  Pending Decisions ({payload.pendingDecisions.length})
                </span>
                {payload.pendingDecisions.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {payload.pendingDecisions.map((decision) => (
                      <div
                        key={decision.id}
                        className="border border-zinc-200 rounded-md p-2.5 hover:border-zinc-300 bg-white"
                      >
                        <div className="flex gap-2">
                          <i className="ph ph-scales text-zinc-400 mt-0.5" />
                          <div>
                            <p className="text-[13px] font-medium text-zinc-900 leading-snug">
                              {decision.title}
                            </p>
                            <div className="mt-1.5 inline-flex items-center px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-semibold uppercase tracking-wider rounded border border-amber-200">
                              Deferred
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-zinc-500 px-1">No pending decisions.</p>
                )}
              </section>

              {/* Agent dispatches */}
              {payload.agents.length > 0 && (
                <section className="flex flex-col gap-2 mt-2 mb-8">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1 flex items-center gap-1.5">
                    <i className="ph ph-robot text-[14px]" /> Agent Dispatches (
                    {payload.agents.length})
                  </span>
                  <div className="flex flex-col gap-2">
                    {payload.agents.map((agent) => (
                      <div key={agent.id} className="bg-zinc-900 rounded-md p-3">
                        <div className="flex items-center gap-2 mb-1.5">
                          <i className="ph ph-robot text-zinc-400 text-[14px]" />
                          <span className="font-mono text-[9px] text-zinc-400 tracking-wider uppercase">
                            {agent.role}
                          </span>
                        </div>
                        <p className="text-[13px] text-white font-medium">{agent.name}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </aside>
      {/* ------------------------------------------------------------------ */}
      {/* END SPONGE-INJECTED PAYLOAD REGION                                  */}
      {/* ------------------------------------------------------------------ */}
    </div>
  );
}
