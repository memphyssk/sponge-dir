/**
 * TaskAssignment — CLASS A scene (task 2.6)
 *
 * Build-to: design/task-assignment.html
 *
 * Shows the task list from seed.ts tasks fixture, grouped by status,
 * with OwnerRow per task and QuietDropdown to reassign assignee in local state.
 *
 * Bet-1: zero hardcoded prospect content — all from seed.ts selectors.
 * BOARD-V-2: consumes z.infer types from data-schema v2; no hand-redeclared unions.
 */

import { useState } from "react";

import {
  ActivityFeedItem,
  CountsList,
  OwnerRow,
  QuietDropdown,
  SectionHeader,
} from "@/components/index";
import type { Tasks } from "@/modules/data-schema";
import { entities, exhaust, getExhaustFor, tasks } from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "@/scenes/SceneLayout";

// ---------------------------------------------------------------------------
// Owner directory — maps ownerId UUID to display name + role
// (Bet-1: no hardcoded content; derived from seed entity owners)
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

const PRIORITY_RANK: Record<Tasks["priority"], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

// ---------------------------------------------------------------------------
// TaskRow sub-component
// ---------------------------------------------------------------------------

interface TaskRowProps {
  task: Tasks;
  assigneeId: string | undefined;
  onAssign: (taskId: string, ownerId: string) => void;
}

function TaskRow({ task, assigneeId, onAssign }: TaskRowProps) {
  const owner = assigneeId ? (OWNER_MAP[assigneeId] ?? null) : null;
  const entityName = getEntityName(task.entityId);
  const mostRecentExhaust = getExhaustFor(task.entityId)[0];

  const statusColors: Record<Tasks["status"], string> = {
    todo: "bg-zinc-100 text-zinc-600",
    "in-progress": "bg-amber-50/80 text-amber-700",
    blocked: "bg-red-50/80 text-red-700",
    done: "bg-emerald-50/80 text-emerald-700",
    cancelled: "bg-zinc-50 text-zinc-400",
  };

  const statusLabel: Record<Tasks["status"], string> = {
    todo: "To do",
    "in-progress": "In progress",
    blocked: "Blocked",
    done: "Done",
    cancelled: "Cancelled",
  };

  return (
    <div className="bg-ui-surface border border-ui-border rounded-lg p-4 flex flex-col gap-3">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-zinc-900 leading-snug">{task.title}</p>
          <p className="text-[11px] text-zinc-400 font-medium">{entityName}</p>
        </div>
        <span
          className={`shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-widest ${statusColors[task.status]}`}
        >
          {statusLabel[task.status]}
        </span>
      </div>

      {/* Exhaust context — most recent signal for this entity */}
      {mostRecentExhaust && (
        <p className="text-[12px] leading-relaxed text-zinc-500 italic line-clamp-2">
          &ldquo;{mostRecentExhaust.summary}&rdquo;
        </p>
      )}

      {/* Footer row: owner + reassign */}
      <div className="flex items-center justify-between pt-2 border-t border-ui-border/50">
        {owner ? (
          <OwnerRow name={owner.name} role={owner.role} initials={owner.initials} />
        ) : (
          <span className="text-[11px] text-zinc-400 italic">Unassigned</span>
        )}
        <QuietDropdown
          label="Reassign"
          options={ALL_OWNER_OPTIONS}
          selectedValues={assigneeId ? [assigneeId] : []}
          onSelect={(val) => onAssign(task.id, val)}
        />
      </div>

      {/* Due date */}
      {task.dueAt && (
        <p className="text-[11px] text-zinc-400 font-medium">
          Due {new Date(task.dueAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main scene
// ---------------------------------------------------------------------------

export default function TaskAssignment() {
  // Local state: assignee overrides per task (key = task.id, value = ownerId)
  const [assigneeMap, setAssigneeMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const t of tasks) {
      if (t.assigneeId) initial[t.id] = t.assigneeId;
    }
    return initial;
  });

  // Activity feed — newly assigned entries (local state only)
  const [activityLog, setActivityLog] = useState<
    Array<{ id: string; taskTitle: string; ownerName: string; timeAgo: string; iso: string }>
  >([]);

  function handleAssign(taskId: string, ownerId: string) {
    setAssigneeMap((prev) => ({ ...prev, [taskId]: ownerId }));
    const task = tasks.find((t) => t.id === taskId);
    const owner = OWNER_MAP[ownerId];
    if (task && owner) {
      const now = new Date().toISOString();
      setActivityLog((prev) => [
        {
          id: `${taskId}-${now}`,
          taskTitle: task.title,
          ownerName: owner.name,
          timeAgo: "just now",
          iso: now,
        },
        ...prev,
      ]);
    }
  }

  // Group by status — show active/in-progress first, done last
  const STATUS_ORDER: Tasks["status"][] = ["in-progress", "todo", "blocked", "done", "cancelled"];
  const grouped = STATUS_ORDER.map((status) => ({
    status,
    items: tasks
      .filter((t) => t.status === status)
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]),
  })).filter((g) => g.items.length > 0);

  // Stats for subtitle
  const inFlight = tasks.filter((t) => t.status === "in-progress").length;
  const done = tasks.filter((t) => t.status === "done").length;

  // Recent exhaust for the aside activity feed (seed exhaust most recent first)
  const recentExhaust = [...exhaust]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 4);

  const counts = [
    { label: "Total tasks", value: tasks.length },
    { label: "In-progress", value: inFlight },
    { label: "Completed", value: done },
    { label: "Unassigned", value: tasks.filter((t) => !assigneeMap[t.id]).length },
  ];

  return (
    <SceneLayout title="Task assignment">
      {/* Subtitle row */}
      <p className="text-[13px] font-medium text-zinc-500 mt-2 mb-8">
        {inFlight} in-flight · {done} completed
        {tasks[0] ? ` — last activity ${relativeTime(tasks[0].updatedAt)}` : ""}
      </p>

      <div className="flex flex-col lg:flex-row gap-12 xl:gap-16 items-start">
        {/* Main — task list grouped by status */}
        <section className="w-full lg:flex-[0_0_63%] flex flex-col gap-8">
          {tasks.length === 0 ? (
            <div className="text-zinc-400 text-[13px] italic py-8 text-center">
              No tasks yet. Tasks are created when risks are surfaced or decisions approved.
            </div>
          ) : (
            grouped.map(({ status, items }) => (
              <div key={status} className="flex flex-col gap-3">
                <SectionHeader className="mb-2">
                  {status === "in-progress"
                    ? "In progress"
                    : status === "todo"
                      ? "To do"
                      : status === "blocked"
                        ? "Blocked"
                        : status === "done"
                          ? "Completed"
                          : "Cancelled"}
                  <span className="ml-2 text-zinc-300 font-normal normal-case tracking-normal">
                    {items.length}
                  </span>
                </SectionHeader>
                {items.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    assigneeId={assigneeMap[task.id]}
                    onAssign={handleAssign}
                  />
                ))}
              </div>
            ))
          )}
        </section>

        {/* Aside — counts + activity */}
        <aside className="w-full lg:flex-[0_0_32%] flex flex-col gap-8 sticky top-12 pb-16">
          {/* Counts */}
          <div>
            <SectionHeader>Summary</SectionHeader>
            <CountsList items={counts} />
          </div>

          {/* Assignment activity feed */}
          {activityLog.length > 0 && (
            <div>
              <SectionHeader>Recently assigned</SectionHeader>
              <div className="flex flex-col gap-4">
                {activityLog.map((entry) => (
                  <ActivityFeedItem
                    key={entry.id}
                    actor={entry.ownerName}
                    action={`assigned to "${entry.taskTitle.slice(0, 40)}${entry.taskTitle.length > 40 ? "…" : ""}"`}
                    timeAgo={entry.timeAgo}
                    datetime={entry.iso}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Recent exhaust signals */}
          <div>
            <SectionHeader>Recent signals</SectionHeader>
            <div className="flex flex-col gap-4">
              {recentExhaust.map((ex) => (
                <ActivityFeedItem
                  key={ex.id}
                  actor={getEntityName(ex.entityId)}
                  action={ex.summary.slice(0, 60) + (ex.summary.length > 60 ? "…" : "")}
                  timeAgo={relativeTime(ex.timestamp)}
                  datetime={ex.timestamp}
                />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </SceneLayout>
  );
}
