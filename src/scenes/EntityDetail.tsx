/**
 * EntityDetail — scene 2.5 (CLASS A)
 * Build-to: design/entity-detail.html
 *
 * Renders one entity selected by route param (entityId prop here; B-4 router
 * will inject it from the URL). Shows SectionHeader-delimited sections for
 * exhaust / risks / tasks / lineage, OwnerRow, ExhaustSnippet items,
 * all fixture-driven via seed selectors.
 *
 * Bet-1 hard AC: zero hardcoded prospect content.
 * BOARD-V-2: z.infer-derived primitive props.
 * Edge: unknown entityId → not-found state, no crash, link back to Portfolio.
 */
import {
  CountsList,
  ExhaustSnippet,
  OwnerRow,
  SectionHeader,
  SourceTime,
  StatusPill,
  TrajectoryBadge,
} from "@/components";
import { deriveRiskState } from "@/modules/data-schema";
import {
  getDecisionsFor,
  getEntity,
  getExhaustFor,
  getLineageFrom,
  getOpenRisksFor,
  getRisksFor,
  getTasksFor,
} from "@/scenes/__fixtures__/seed";
import { SceneLayout } from "./SceneLayout";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Owner name / role lookup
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

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffH = Math.floor(diffMs / 3_600_000);
  if (diffH < 1) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffH < 24) return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
}

/**
 * FIX 8 (B-6): Title-case each hyphen-delimited segment so hyphenated enum
 * values like "portfolio-company" render as "Portfolio Company" instead of
 * "Portfolio-company".
 */
function titleCaseType(type: string): string {
  return type
    .split("-")
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
    .join(" ");
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface EntityDetailProps {
  /** Entity ID from route param — resolves to the correct seed entity. */
  entityId: string;
  /** Navigation callback — called when "Back to Portfolio" is clicked. */
  onBack?: () => void;
}

export default function EntityDetail({ entityId, onBack }: EntityDetailProps) {
  // Resolve entity from seed — unknown ID → not-found state
  let entity: ReturnType<typeof getEntity> | null = null;
  try {
    entity = getEntity(entityId);
  } catch {
    entity = null;
  }

  // Not-found state
  if (!entity) {
    return (
      <SceneLayout title="Entity not found">
        <div className="flex flex-col items-center justify-center flex-1 gap-4 py-20">
          <p className="text-[15px] text-zinc-600">
            No entity with ID <code className="text-zinc-900 font-mono text-sm">{entityId}</code>{" "}
            was found in the seed.
          </p>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-[13px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors underline"
            >
              Back to Portfolio
            </button>
          )}
        </div>
      </SceneLayout>
    );
  }

  // Data selectors — all seed-driven
  const openRisks = getOpenRisksFor(entityId);
  const allRisks = getRisksFor(entityId);
  const entityExhaust = getExhaustFor(entityId);
  const hasRecentExhaust = entityExhaust.length > 0;

  // CF-W2-2: explicit hasRecentExhaust signal
  const derivedRiskState = deriveRiskState(entity, openRisks, { hasRecentExhaust });

  const entityTasks = getTasksFor(entityId);
  const entityDecisions = getDecisionsFor(entityId);
  const entityLineage = getLineageFrom(entityId);

  const ownerName = OWNER_NAMES[entity.ownerId] ?? "Unknown";
  const ownerRole = OWNER_ROLES[entity.ownerId];

  const openTaskCount = entityTasks.filter((t) => t.status !== "done").length;
  const openRiskCount = openRisks.length;
  const openDecisionCount = entityDecisions.filter((d) => d.outcome === "deferred").length;

  // CountsList items
  const countItems = [
    { label: "Open tasks", value: openTaskCount },
    { label: "Open risks", value: openRiskCount },
    { label: "Decisions pending", value: openDecisionCount },
    { label: "Exhaust items", value: entityExhaust.length },
    { label: "Lineage edges", value: entityLineage.length },
  ];

  const pageTitle = entity.name;

  return (
    <SceneLayout title={pageTitle}>
      {/* Back link + entity identity header */}
      <div className="mt-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors mb-6"
          >
            ← Portfolio
          </button>
        )}

        {/* Entity identity */}
        <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 flex-wrap">
              <StatusPill status={entity.status} riskState={derivedRiskState} />
              <TrajectoryBadge trajectory={entity.trajectory} />
            </div>
            <p className="text-[13px] text-zinc-500 font-medium">
              {titleCaseType(entity.type)}
              {ownerName ? ` · ${ownerName}` : ""}
              {ownerRole ? ` · ${ownerRole}` : ""}
              {" · "}Created {formatDate(entity.createdAt)}
            </p>
            {entity.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {entity.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-zinc-100 text-zinc-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main layout: 65% content / 35% sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[65fr_35fr] gap-10 md:gap-12 pb-16">
        {/* Left: exhaust + risks + tasks + lineage */}
        <div className="space-y-12">
          {/* Recent exhaust */}
          <section aria-labelledby="exhaust-heading">
            <SectionHeader>
              <span id="exhaust-heading">Recent exhaust</span>
            </SectionHeader>
            {entityExhaust.length === 0 ? (
              <p className="text-[13px] text-zinc-400">(no exhaust items for this entity)</p>
            ) : (
              <div className="flex flex-col gap-3">
                {entityExhaust.map((ex) => (
                  <div
                    key={ex.id}
                    className="bg-ui-surface border border-ui-border rounded-lg p-5 hover:border-zinc-300 transition-colors"
                  >
                    <p className="text-[13px] font-medium text-zinc-800 mb-1">{ex.title}</p>
                    <ExhaustSnippet text={ex.summary} variant="standard" />
                    <div className="flex items-center gap-1.5 mt-4 pt-4 border-t border-zinc-100/80">
                      <SourceTime
                        source={ex.sourceApp ?? undefined}
                        timeAgo={relativeTime(ex.timestamp)}
                      />
                      {ex.sentiment && (
                        <span
                          className={`text-[11px] font-medium ml-2 ${
                            ex.sentiment === "positive"
                              ? "text-emerald-600"
                              : ex.sentiment === "negative"
                                ? "text-red-600"
                                : "text-zinc-400"
                          }`}
                        >
                          {ex.sentiment}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Open risks */}
          <section aria-labelledby="risks-heading">
            <SectionHeader>
              <span id="risks-heading">Open risks</span>
            </SectionHeader>
            {allRisks.length === 0 ? (
              <p className="text-[13px] text-zinc-400">(no risks for this entity)</p>
            ) : (
              <div className="flex flex-col gap-3">
                {allRisks.map((risk) => (
                  <div
                    key={risk.id}
                    className="bg-ui-surface border border-ui-border rounded-lg p-5"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-widest ${
                          risk.severity === "critical" || risk.severity === "high"
                            ? "text-red-700"
                            : risk.severity === "medium"
                              ? "text-amber-700"
                              : "text-zinc-500"
                        }`}
                      >
                        {risk.severity}
                      </span>
                      <span className="text-zinc-300 text-[10px]">&bull;</span>
                      <span
                        className={`text-[11px] font-medium ${
                          risk.status === "open" ? "text-red-700" : "text-zinc-400"
                        }`}
                      >
                        {risk.status}
                      </span>
                    </div>
                    <p className="text-[13px] font-semibold text-zinc-900 mb-1">{risk.title}</p>
                    <p className="text-[13px] text-zinc-600 leading-relaxed">{risk.description}</p>
                    {risk.mitigationNotes && (
                      <p className="text-[12px] text-zinc-500 mt-2 italic">
                        Mitigation: {risk.mitigationNotes}
                      </p>
                    )}
                    <p className="text-[11px] text-zinc-400 mt-2">
                      Detected {formatDate(risk.detectedAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tasks */}
          <section aria-labelledby="tasks-heading">
            <SectionHeader>
              <span id="tasks-heading">Tasks</span>
            </SectionHeader>
            {entityTasks.length === 0 ? (
              <p className="text-[13px] text-zinc-400">(no tasks for this entity)</p>
            ) : (
              <div className="flex flex-col gap-2">
                {entityTasks.map((task) => {
                  const assigneeName = task.assigneeId
                    ? (OWNER_NAMES[task.assigneeId] ?? "Unknown")
                    : undefined;
                  return (
                    <div
                      key={task.id}
                      className="flex items-start gap-3 bg-ui-surface border border-ui-border rounded-lg p-4"
                    >
                      <div
                        className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                          task.status === "done"
                            ? "bg-emerald-400"
                            : task.status === "in-progress"
                              ? "bg-amber-400"
                              : "bg-zinc-300"
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-zinc-900">{task.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[11px] text-zinc-500 font-medium uppercase tracking-wide">
                            {task.priority}
                          </span>
                          {assigneeName && <OwnerRow name={assigneeName} size="micro" />}
                          {task.dueAt && (
                            <span className="text-[11px] text-zinc-400">
                              due {formatDate(task.dueAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Lineage */}
          {entityLineage.length > 0 && (
            <section aria-labelledby="lineage-heading">
              <SectionHeader>
                <span id="lineage-heading">Lineage</span>
              </SectionHeader>
              <div className="flex flex-col gap-2">
                {entityLineage.map((edge) => (
                  <div
                    key={edge.id}
                    className="bg-ui-surface border border-ui-border rounded-lg p-4"
                  >
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-400 mb-1">
                      {edge.relationshipType}
                    </p>
                    <p className="text-[13px] text-zinc-800">{edge.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right sidebar: owner + counts */}
        <aside className="space-y-10">
          <section>
            <SectionHeader>Owner</SectionHeader>
            <div className="bg-ui-surface border border-ui-border rounded-lg p-5 flex items-center gap-4">
              <OwnerRow name={ownerName} role={ownerRole} size="default" />
            </div>
          </section>

          <section>
            <SectionHeader>Counts</SectionHeader>
            <CountsList items={countItems} />
          </section>

          {/* Decisions */}
          {entityDecisions.length > 0 && (
            <section>
              <SectionHeader>Decisions</SectionHeader>
              <div className="flex flex-col gap-3">
                {entityDecisions.map((dec) => {
                  const madByName = OWNER_NAMES[dec.madeBy] ?? "Unknown";
                  return (
                    <div
                      key={dec.id}
                      className="bg-ui-surface border border-ui-border rounded-lg p-4"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-widest ${
                            dec.outcome === "approved"
                              ? "text-emerald-700"
                              : dec.outcome === "deferred"
                                ? "text-amber-700"
                                : "text-zinc-500"
                          }`}
                        >
                          {dec.outcome}
                        </span>
                      </div>
                      <p className="text-[13px] font-medium text-zinc-900">{dec.title}</p>
                      <p className="text-[12px] text-zinc-500 mt-1">{dec.rationale}</p>
                      <p className="text-[11px] text-zinc-400 mt-2">
                        {madByName} · {formatDate(dec.madeAt)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </aside>
      </div>
    </SceneLayout>
  );
}
