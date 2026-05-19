/**
 * AgentDispatch — CLASS A scene (task 2.7)
 *
 * Build-to: design/agent-dispatch.html
 *
 * Shows available agents from the agents fixture, a dispatch affordance
 * per agent/target, and an activity feed of dispatch results (local state).
 *
 * Bet-1: zero hardcoded prospect content — all from seed.ts selectors.
 * BOARD-V-2: consumes z.infer types from data-schema v2; no hand-redeclared unions.
 */

import { useState } from "react";

import { ActivityFeedItem, CountsList, QuietDropdown, SectionHeader } from "@/components/index";
import type { Agents } from "@/modules/data-schema";
import { agents, entities } from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "@/scenes/SceneLayout";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// getEntityName is exported from seed — re-used here
// (if not exported we inline, but seed exports per-domain selectors)

function entityName(id: string): string {
  return entities.find((e) => e.id === id)?.name ?? "Unknown entity";
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const ROLE_LABEL: Record<Agents["role"], string> = {
  monitor: "Monitor",
  summarizer: "Summarizer",
  "task-router": "Task Router",
  "decision-drafter": "Decision Drafter",
  "risk-detector": "Risk Detector",
  "process-runner": "Process Runner",
};

// ---------------------------------------------------------------------------
// Dispatch log entry type (local state only)
// ---------------------------------------------------------------------------

interface DispatchEntry {
  id: string;
  agentName: string;
  agentRole: Agents["role"];
  targetEntityName: string;
  dispatchedAt: string;
}

// ---------------------------------------------------------------------------
// AgentCard sub-component
// ---------------------------------------------------------------------------

interface AgentCardProps {
  agent: Agents;
  selectedEntityId: string;
  onEntityChange: (entityId: string) => void;
  onDispatch: () => void;
}

function AgentCard({ agent, selectedEntityId, onEntityChange, onDispatch }: AgentCardProps) {
  const watchedOptions = agent.watchedEntityIds.map((id) => ({
    value: id,
    label: entityName(id),
  }));

  const currentEntityName = entityName(selectedEntityId);
  const isActive = agent.status === "active";

  return (
    <div className="bg-ui-surface border border-ui-border rounded-lg p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              {ROLE_LABEL[agent.role]}
            </span>
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-medium uppercase tracking-widest ${
                isActive
                  ? "bg-emerald-50/80 text-emerald-700 ring-1 ring-inset ring-emerald-100"
                  : "bg-zinc-100 text-zinc-500 ring-1 ring-inset ring-zinc-200/60"
              }`}
            >
              {agent.status}
            </span>
          </div>
          <h3 className="text-base font-semibold tracking-tight text-zinc-900">{agent.name}</h3>
        </div>
      </div>

      {/* Description */}
      <p className="text-[13px] leading-relaxed text-zinc-600">{agent.description}</p>

      {/* Last run */}
      {agent.lastRunAt && (
        <p className="text-[11px] text-zinc-400 font-medium">
          Last run: {relativeTime(agent.lastRunAt)}
        </p>
      )}

      {/* Target entity + dispatch */}
      <div className="flex items-center justify-between pt-3 border-t border-ui-border/50 gap-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-[11px] text-zinc-500 font-medium shrink-0">Target:</span>
          {watchedOptions.length > 0 ? (
            <QuietDropdown
              label={currentEntityName}
              options={watchedOptions}
              selectedValues={[selectedEntityId]}
              onSelect={onEntityChange}
            />
          ) : (
            <span className="text-[11px] text-zinc-400 italic">No entities watched</span>
          )}
        </div>

        <button
          type="button"
          onClick={onDispatch}
          disabled={!isActive || watchedOptions.length === 0}
          className="shrink-0 px-4 py-2 bg-zinc-900 text-white text-[12px] font-medium rounded-md hover:bg-zinc-800 active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Dispatch
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main scene
// ---------------------------------------------------------------------------

export default function AgentDispatch() {
  // Selected target entity per agent (key = agent.id, value = entityId)
  const [targetMap, setTargetMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const a of agents) {
      if (a.watchedEntityIds[0]) initial[a.id] = a.watchedEntityIds[0];
    }
    return initial;
  });

  // Activity feed of dispatched agents (local state)
  const [dispatchLog, setDispatchLog] = useState<DispatchEntry[]>([]);

  function handleEntityChange(agentId: string, entityId: string) {
    setTargetMap((prev) => ({ ...prev, [agentId]: entityId }));
  }

  function handleDispatch(agent: Agents) {
    const targetId = targetMap[agent.id] ?? agent.watchedEntityIds[0] ?? "";
    const now = new Date().toISOString();
    setDispatchLog((prev) => [
      {
        id: `${agent.id}-${now}`,
        agentName: agent.name,
        agentRole: agent.role,
        targetEntityName: entityName(targetId),
        dispatchedAt: now,
      },
      ...prev,
    ]);
  }

  // Stats
  const activeCount = agents.filter((a) => a.status === "active").length;
  const counts = [
    { label: "Total agents", value: agents.length },
    { label: "Active", value: activeCount },
    { label: "Dispatched this session", value: dispatchLog.length },
  ];

  if (agents.length === 0) {
    return (
      <SceneLayout title="Agent dispatch">
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400">
          <p className="text-[13px] font-medium">No agents configured.</p>
          <p className="text-[12px] mt-1">Agents are provisioned per playbook and entity type.</p>
        </div>
      </SceneLayout>
    );
  }

  return (
    <SceneLayout title="Agent dispatch">
      <p className="text-[13px] font-medium text-zinc-500 mt-2 mb-8">
        {activeCount} active · {dispatchLog.length} dispatched this session
      </p>

      <div className="flex flex-col lg:flex-row gap-12 xl:gap-16 items-start">
        {/* Main — agent cards */}
        <section className="w-full lg:flex-[0_0_63%] flex flex-col gap-4">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              selectedEntityId={targetMap[agent.id] ?? agent.watchedEntityIds[0] ?? ""}
              onEntityChange={(entityId) => handleEntityChange(agent.id, entityId)}
              onDispatch={() => handleDispatch(agent)}
            />
          ))}
        </section>

        {/* Aside — summary + dispatch feed */}
        <aside className="w-full lg:flex-[0_0_32%] flex flex-col gap-8 sticky top-12 pb-16">
          <div>
            <SectionHeader>Agent summary</SectionHeader>
            <CountsList items={counts} />
          </div>

          {/* Dispatch activity feed */}
          <div>
            <SectionHeader>Dispatch log</SectionHeader>
            {dispatchLog.length === 0 ? (
              <p className="text-[12px] text-zinc-400 italic">
                No dispatches this session. Select a target entity and dispatch an agent to see
                results here.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {dispatchLog.map((entry) => (
                  <ActivityFeedItem
                    key={entry.id}
                    actor={entry.agentName}
                    action={`dispatched against`}
                    destination={entry.targetEntityName}
                    timeAgo="just now"
                    datetime={entry.dispatchedAt}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Agent roster quick-ref */}
          <div>
            <SectionHeader>Roster</SectionHeader>
            <div className="flex flex-col gap-3">
              {agents.map((agent) => (
                <div key={agent.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-[12px] font-medium text-zinc-700">{agent.name}</span>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-semibold uppercase tracking-widest">
                    {ROLE_LABEL[agent.role]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </SceneLayout>
  );
}
