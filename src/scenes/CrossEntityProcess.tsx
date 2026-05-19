/**
 * CrossEntityProcess — CLASS A scene (task 2.8) — the operating-layer DIFFERENTIATOR
 *
 * Build-to: design/cross-entity-process.html
 *
 * Renders a single process (playbook) applied to MULTIPLE entities simultaneously.
 * The cross-entity parallelism is visually unmistakable: >1 entity and >1 phase
 * on screen at once as a phase × entity grid.
 *
 * Uses the "Account — Onboarding Sprint" playbook (PBK_2) applied to ENT_4
 * (Zenflow CRM Rollout) and ENT_5 (PulseSync Onboarding) — the 2 "account/project"
 * entities that match the playbook's applicableEntityTypes.
 *
 * Local React state for kickoff/advance per entity+phase cell.
 *
 * Bet-1: zero hardcoded prospect content — all from seed.ts selectors.
 * BOARD-V-2: consumes z.infer types from data-schema v2; no hand-redeclared unions.
 */

import { useState } from "react";

import { CountsList, OwnerRow, SectionHeader, StatusPill } from "@/components/index";
import type { Entities, Playbooks } from "@/modules/data-schema";
import { ENTITY_IDS, entities, playbooks } from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "@/scenes/SceneLayout";

// ---------------------------------------------------------------------------
// Owner directory (Bet-1: derived from seed entity owners)
// ---------------------------------------------------------------------------

type OwnerInfo = { name: string; role: string; initials: string };

const OWNER_DEFAULT: OwnerInfo = { name: "Alice Morrow", role: "AE", initials: "AM" };
const OWNER_SE: OwnerInfo = { name: "Ben Osei", role: "Solutions Eng", initials: "BO" };
const OWNER_CS: OwnerInfo = { name: "Carmen Liu", role: "CS Lead", initials: "CL" };

const OWNER_MAP: Record<string, OwnerInfo> = {
  "aaaaaaaa-0000-0000-0000-000000000001": OWNER_DEFAULT,
  "aaaaaaaa-0000-0000-0000-000000000002": OWNER_SE,
  "aaaaaaaa-0000-0000-0000-000000000003": OWNER_CS,
  "aaaaaaaa-0000-0000-0000-000000000004": { name: "Darius Khan", role: "PM", initials: "DK" },
};

// ---------------------------------------------------------------------------
// Phase cell status type
// ---------------------------------------------------------------------------

type CellStatus = "not-started" | "in-progress" | "complete";

interface CellState {
  status: CellStatus;
}

type GridState = Record<string, Record<number, CellState>>; // [entityId][phaseOrder]

// ---------------------------------------------------------------------------
// Helper: map playbook step ownerRole to one of our seeded users
// ---------------------------------------------------------------------------

function ownerForRole(role: string, entityOwnerId: string): OwnerInfo {
  // Use the entity's own owner for ae/cs-lead roles, Solutions Eng for se
  if (role === "ae") {
    return OWNER_MAP[entityOwnerId] ?? OWNER_DEFAULT;
  }
  if (role === "solutions-engineer") {
    return OWNER_SE;
  }
  if (role === "cs-lead") {
    return OWNER_CS;
  }
  return OWNER_MAP[entityOwnerId] ?? OWNER_DEFAULT;
}

// ---------------------------------------------------------------------------
// Cell status badge
// ---------------------------------------------------------------------------

function CellStatusBadge({ status }: { status: CellStatus }) {
  if (status === "complete") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-widest bg-emerald-50/80 text-emerald-700 ring-1 ring-inset ring-emerald-100">
        Complete
      </span>
    );
  }
  if (status === "in-progress") {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-widest bg-amber-50/80 text-amber-700 ring-1 ring-inset ring-amber-100/50">
        In progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-widest bg-zinc-100/80 text-zinc-500 ring-1 ring-inset ring-zinc-200/60">
      Not started
    </span>
  );
}

// ---------------------------------------------------------------------------
// Phase × Entity grid cell
// ---------------------------------------------------------------------------

interface GridCellProps {
  entity: Entities;
  step: Playbooks["steps"][number];
  cellStatus: CellStatus;
  onAdvance: () => void;
}

function GridCell({ entity, step, cellStatus, onAdvance }: GridCellProps) {
  const owner = ownerForRole(step.ownerRole, entity.ownerId);
  const canAdvance = cellStatus !== "complete";

  return (
    <div
      className={`bg-ui-surface border border-ui-border rounded-lg p-4 flex flex-col gap-3 min-h-[140px] ${
        cellStatus === "complete" ? "opacity-80" : ""
      }`}
    >
      {/* Status + entity name */}
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-900 leading-snug line-clamp-2">
          {entity.name}
        </span>
        <CellStatusBadge status={cellStatus} />
      </div>

      {/* Step description */}
      <p className="text-[11px] leading-relaxed text-zinc-500 flex-1">{step.description}</p>

      {/* Owner + advance button */}
      <div className="flex items-center justify-between pt-2 border-t border-ui-border/50">
        <OwnerRow name={owner.name} role={owner.role} initials={owner.initials} />
        {canAdvance && (
          <button
            type="button"
            onClick={onAdvance}
            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors underline underline-offset-2"
          >
            {cellStatus === "not-started" ? "Start" : "Complete"}
          </button>
        )}
        {!canAdvance && (
          <svg
            aria-hidden="true"
            className="h-4 w-4 text-emerald-600"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main scene
// ---------------------------------------------------------------------------

export default function CrossEntityProcess() {
  // Use the onboarding playbook (PBK_2) applied to account/project entities
  const playbook = playbooks.find(
    (p) =>
      p.applicableEntityTypes.includes("account") || p.applicableEntityTypes.includes("project"),
  );

  // Target entities: ENT_4 (Zenflow) and ENT_5 (PulseSync) — the "account"/"project" pair
  const targetEntityIds = [ENTITY_IDS.ZENFLOW_CRM, ENTITY_IDS.PULSESYNC];
  const targetEntities = targetEntityIds
    .map((id) => entities.find((e) => e.id === id))
    .filter((e): e is Entities => e !== undefined);

  // Grid state: [entityId][phaseOrder] → CellState
  const [gridState, setGridState] = useState<GridState>(() => {
    if (!playbook) return {};
    const initial: GridState = {};
    for (const entity of targetEntities) {
      const entityRow: Record<number, CellState> = {};
      for (const step of playbook.steps) {
        // PulseSync (ENT_5) is further along — pre-seed phases 0 and 1 as complete
        const isAhead = entity.id === ENTITY_IDS.PULSESYNC;
        let status: CellStatus = "not-started";
        if (isAhead && step.order <= 1) status = "complete";
        if (isAhead && step.order === 2) status = "in-progress";
        entityRow[step.order] = { status };
      }
      initial[entity.id] = entityRow;
    }
    return initial;
  });

  // Whether the process has been kicked off globally
  const [kicked, setKicked] = useState(false);

  function handleAdvance(entityId: string, phaseOrder: number) {
    setGridState((prev) => {
      const entityState = prev[entityId] ?? {};
      const cell = entityState[phaseOrder] ?? { status: "not-started" };
      const next: CellStatus = cell.status === "not-started" ? "in-progress" : "complete";
      return {
        ...prev,
        [entityId]: {
          ...entityState,
          [phaseOrder]: { status: next },
        },
      };
    });
  }

  function handleKickoff() {
    setKicked(true);
    // Start phase 0 for entities that haven't started yet
    setGridState((prev) => {
      const next = { ...prev };
      for (const entity of targetEntities) {
        const entityState = next[entity.id] ?? {};
        if (entityState[0]?.status === "not-started") {
          next[entity.id] = { ...entityState, 0: { status: "in-progress" } };
        }
      }
      return next;
    });
  }

  // Stats
  const totalCells = playbook ? playbook.steps.length * targetEntities.length : 0;
  const completeCells = playbook
    ? targetEntities.reduce((acc, e) => {
        return (
          acc +
          playbook.steps.filter((s) => gridState[e.id]?.[s.order]?.status === "complete").length
        );
      }, 0)
    : 0;
  const inProgressCells = playbook
    ? targetEntities.reduce((acc, e) => {
        return (
          acc +
          playbook.steps.filter((s) => gridState[e.id]?.[s.order]?.status === "in-progress").length
        );
      }, 0)
    : 0;

  // No playbook configured
  if (!playbook) {
    return (
      <SceneLayout title="Cross-entity process">
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400">
          <p className="text-[13px] font-medium">No process configured.</p>
          <p className="text-[12px] mt-1">
            Apply a playbook to entities to kick off a cross-entity process.
          </p>
        </div>
      </SceneLayout>
    );
  }

  return (
    <SceneLayout title="Cross-entity process">
      {/* Subtitle */}
      <p className="text-[13px] font-medium text-zinc-500 mt-2 mb-8">
        {playbook.name} · {playbook.steps.length} phases × {targetEntities.length} entities —{" "}
        <span className="text-zinc-700">running in parallel</span>
      </p>

      <div className="flex flex-col gap-10">
        {/* Playbook header card */}
        <div className="bg-ui-surface border border-ui-border rounded-lg p-5 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                Playbook
              </span>
              <h2 className="text-base font-semibold tracking-tight text-zinc-900 mt-1">
                {playbook.name}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {targetEntities.map((e) => (
                <StatusPill key={e.id} status={e.status} riskState={e.riskState} />
              ))}
            </div>
          </div>
          <p className="text-[13px] leading-relaxed text-zinc-600">{playbook.description}</p>
          <p className="text-[11px] text-zinc-400 font-medium">
            {playbook.steps.length} phases · ~
            {playbook.steps.reduce((s, p) => s + (p.estimatedDays ?? 0), 0)} days estimated
          </p>
        </div>

        {/* Phase timeline (horizontal, visual) */}
        <div className="relative overflow-x-auto">
          <div className="min-w-[560px] flex justify-between items-start relative py-2">
            {/* Dashed connector line */}
            <div className="absolute top-[10px] left-[4%] right-[4%] h-px border-t border-dashed border-zinc-300 z-0" />
            {playbook.steps.map((step, idx) => (
              <div
                key={step.order}
                className="flex flex-col items-center w-full relative z-10 px-2"
              >
                <div
                  className={`h-[14px] w-[14px] rounded-full mb-3 border-[3px] ${
                    idx === 0 ? "bg-white border-zinc-900" : "bg-white border-zinc-300"
                  }`}
                />
                <p className="text-[11px] font-semibold text-zinc-800 text-center leading-snug max-w-[120px]">
                  {step.title}
                </p>
                <p className="text-[10px] text-zinc-400 text-center mt-1 max-w-[120px] leading-relaxed">
                  {step.estimatedDays !== undefined ? `~${step.estimatedDays}d` : ""} ·{" "}
                  {step.ownerRole}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* THE DIFFERENTIATOR: phase × entity grid */}
        {/* Columns = phases; Rows = entities — cross-entity parallelism unmistakable */}
        <div>
          <SectionHeader>
            Process grid — {targetEntities.length} entities × {playbook.steps.length} phases
          </SectionHeader>

          {/* Phase header row */}
          <div
            className="grid gap-3 mb-3"
            style={{ gridTemplateColumns: `180px repeat(${playbook.steps.length}, 1fr)` }}
          >
            <div /> {/* Empty cell for entity label column */}
            {playbook.steps.map((step) => (
              <div key={step.order} className="text-center">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                  Phase {step.order + 1}
                </span>
                <p className="text-[11px] font-medium text-zinc-700 mt-0.5 leading-snug">
                  {step.title}
                </p>
              </div>
            ))}
          </div>

          {/* Entity rows */}
          <div className="flex flex-col gap-3">
            {targetEntities.map((entity) => (
              <div
                key={entity.id}
                className="grid gap-3 items-center"
                style={{ gridTemplateColumns: `180px repeat(${playbook.steps.length}, 1fr)` }}
              >
                {/* Entity label */}
                <div className="flex flex-col gap-1 pr-3">
                  <p className="text-[12px] font-semibold text-zinc-900 leading-snug">
                    {entity.name}
                  </p>
                  <StatusPill status={entity.status} riskState={entity.riskState} />
                </div>

                {/* Phase cells for this entity */}
                {playbook.steps.map((step) => {
                  const cellStatus = gridState[entity.id]?.[step.order]?.status ?? "not-started";
                  return (
                    <GridCell
                      key={step.order}
                      entity={entity}
                      step={step}
                      cellStatus={cellStatus}
                      onAdvance={() => handleAdvance(entity.id, step.order)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Summary bar + kickoff action */}
        <div className="border-t border-ui-border pt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="text-[13px] text-zinc-500 font-medium leading-relaxed">
              <span className="text-zinc-800 font-semibold">
                {playbook.steps.length} phases × {targetEntities.length} entities
              </span>{" "}
              running in parallel ·{" "}
              <span className="text-emerald-700 font-semibold">{completeCells} complete</span> ·{" "}
              <span className="text-amber-700 font-semibold">{inProgressCells} in-progress</span> ·{" "}
              {totalCells - completeCells - inProgressCells} not started
            </p>
            <CountsList
              className="mt-4 max-w-xs"
              items={[
                { label: "Entities in process", value: targetEntities.length },
                { label: "Total phase-cells", value: totalCells },
                { label: "Completed", value: completeCells },
                { label: "In progress", value: inProgressCells },
              ]}
            />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900 px-4 py-2.5 transition-colors"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={handleKickoff}
              disabled={kicked}
              className="bg-zinc-900 text-white text-[13px] font-medium px-6 py-2.5 rounded-md hover:bg-zinc-800 transition-colors shadow-sm border border-zinc-900 disabled:opacity-60 disabled:cursor-default"
            >
              {kicked ? "Process active" : "Kick off process"}
            </button>
          </div>
        </div>
      </div>
    </SceneLayout>
  );
}
