import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { DreamProjectId } from "@mechatronics/domain";
import {
  AlertCircle,
  Crown,
  GitBranch,
  LayoutGrid,
  Lock,
  Monitor,
  Wrench,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  curriculumApi,
  type CurriculumResponse,
  type EnrichedCurriculumNode,
} from "../api/client";
import { useBenchContext } from "../context/BenchContext";

const QUEST_FILTERS: Array<{ id: "all" | DreamProjectId; label: string }> = [
  { id: "all", label: "All Quest Lines" },
  { id: "pd_power_station", label: "Project A: USB-C PD Power Station" },
  { id: "ai_agent", label: "Project B: Edge-to-Cloud AI Agent" },
  { id: "drone", label: "Project C: ESP32-S3 Quadcopter" },
  { id: "compute_pooler", label: "Project D: Compute Pooler" },
];

const STATUS_STYLES: Record<string, string> = {
  mastered:
    "border-emerald-400/70 bg-emerald-950/40 shadow-[0_0_20px_-6px_rgba(52,211,153,0.45)]",
  virtual_passed: "border-indigo-400/70 bg-indigo-950/35",
  in_progress: "border-amber-400/70 bg-amber-950/30",
  available:
    "border-cyan-400/80 bg-slate-900 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)]",
  locked: "border-slate-800 bg-slate-900/40 opacity-75",
};

function renderNodeCardContent(node: EnrichedCurriculumNode, status: string) {
  const hasReviewed = (node.progress?.fsrsCard.reps ?? 0) > 0;
  const rustLevel =
    hasReviewed && node.liveRetrievability < 0.7
      ? "critical"
      : hasReviewed && node.liveRetrievability < 0.85
        ? "warn"
        : null;

  return (
    <>
      <div>
        <div className="flex items-center justify-between gap-1.5">
          <span className="font-mono text-[10px] uppercase text-slate-400 tabular-nums">
            P{node.phase}.{node.order} · {node.curriculumWeight}wt
          </span>
          <div className="flex items-center gap-1">
            {node.isBoss && (
              <span
                title="Phase Boss Milestone"
                className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
              >
                <Crown className="h-3 w-3" />
                BOSS
              </span>
            )}
            {status === "locked" && <Lock className="h-3.5 w-3.5 text-slate-500" />}
          </div>
        </div>

        <h2 className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-white">
          {node.title}
        </h2>
      </div>

      <div className="flex items-center justify-between gap-1 pt-2">
        <span
          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
            node.hardwareReadiness.status === "bench_ready"
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-indigo-500/15 text-indigo-300"
          }`}
        >
          {node.hardwareReadiness.status === "bench_ready" ? (
            <>
              <Wrench className="h-2.5 w-2.5" />
              Bench Ready
            </>
          ) : (
            <>
              <Monitor className="h-2.5 w-2.5" />
              Virtual Sandbox
            </>
          )}
        </span>

        {rustLevel ? (
          <span
            title={`FSRS Retrievability ${(node.liveRetrievability * 100).toFixed(0)}%`}
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
              rustLevel === "critical"
                ? "bg-rose-500/20 text-rose-300"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            <AlertCircle className="h-2.5 w-2.5" />
            {(node.liveRetrievability * 100).toFixed(0)}%
          </span>
        ) : (
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            +{node.xpReward} XP
          </span>
        )}
      </div>
    </>
  );
}

export function SkillTreePage() {
  const [data, setData] = useState<CurriculumResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [questFilter, setQuestFilter] = useState<"all" | DreamProjectId>("all");
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<"auto" | "dag" | "list">("auto");
  const [isNarrowViewport, setIsNarrowViewport] = useState(false);
  const [activePhaseJump, setActivePhaseJump] = useState<number>(0);

  const { setContextPatch } = useBenchContext();

  useEffect(() => {
    setContextPatch({ questFilter });
  }, [questFilter, setContextPatch]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(max-width: 767px)");
    setIsNarrowViewport(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }
    return undefined;
  }, []);

  useEffect(() => {
    let active = true;
    curriculumApi
      .getCurriculum()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Build fixed grid coordinates for crisp DAG connector lines in desktop view
  const layout = useMemo(() => {
    if (!data) return null;

    const colWidth = 276;
    const rowHeight = 172;
    const padX = 20;
    const padY = 58;

    const positions = new Map<string, { x: number; y: number }>();
    let maxRows = 0;

    for (const phase of data.phases) {
      const phaseNodes = data.nodes
        .filter((n) => n.phase === phase.phase)
        .sort((a, b) => a.order - b.order);
      maxRows = Math.max(maxRows, phaseNodes.length);
      phaseNodes.forEach((node, idx) => {
        positions.set(node._id, {
          x: padX + phase.phase * colWidth,
          y: padY + idx * rowHeight,
        });
      });
    }

    const cardW = 240;
    const cardH = 144;
    const width = padX * 2 + data.phases.length * colWidth;
    const height = padY + maxRows * rowHeight + 32;

    return { positions, cardW, cardH, width, height, colWidth, padX };
  }, [data]);

  if (loading || !data || !layout) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading 8-phase Skill Tree DAG...
      </div>
    );
  }

  const activeView =
    viewMode === "auto" ? (isNarrowViewport ? "list" : "dag") : viewMode;

  const matchesQuest = (node: EnrichedCurriculumNode) =>
    questFilter === "all" || node.unlocksDreamProjects.includes(questFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-white">
            Interactive Skill Tree (Phases 0–7)
          </h1>
          <p className="text-xs text-slate-400">
            Filter by Dream Project Quest Line or click any node to launch its
            Virtual Sandbox / Physical Bench workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* DAG vs Phase List Switcher */}
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setViewMode("dag")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                activeView === "dag"
                  ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>DAG Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                activeView === "list"
                  ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Phase List</span>
            </button>
          </div>

          {activeView === "dag" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))
                }
                aria-label="Zoom out"
                className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-slate-300 hover:text-white"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-11 text-center font-mono text-xs text-slate-300 tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(1))))
                }
                aria-label="Zoom in"
                className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-slate-300 hover:text-white"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dream Project Quest Line Filter Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        {QUEST_FILTERS.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => setQuestFilter(q.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              questFilter === q.id
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200"
            }`}
          >
            {q.label}
          </button>
        ))}
      </div>

      {activeView === "list" ? (
        /* Responsive Phase List & Card Grid (optimal for mobile / tablet) */
        <div className="space-y-5">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {data.phases.map((phase) => (
              <button
                key={phase.phase}
                type="button"
                onClick={() => setActivePhaseJump(phase.phase)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
                  activePhaseJump === phase.phase
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                }`}
              >
                P{phase.phase}
              </button>
            ))}
          </div>

          {data.phases.map((phase) => {
            const phaseNodes = data.nodes
              .filter((n) => n.phase === phase.phase)
              .sort((a, b) => a.order - b.order);

            return (
              <section
                key={phase.phase}
                className={`rounded-2xl border p-4 space-y-3 ${
                  activePhaseJump === phase.phase
                    ? "border-cyan-500/40 bg-slate-900/85"
                    : "border-slate-800 bg-slate-900/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold text-cyan-400">
                      <span>
                        PHASE {phase.phase} · {phase.targetHoursRange}
                      </span>
                      {phase.isOptionalTrack && (
                        <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-200">
                          Optional Capstone Track
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-semibold text-white">
                      {phase.subtitle}
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {phaseNodes.length} modules
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {phaseNodes.map((node) => {
                    const status = node.progress?.status ?? "locked";
                    const highlighted = matchesQuest(node);
                    return (
                      <Link
                        key={node._id}
                        to={`/node/${node._id}`}
                        className={`flex min-h-32 flex-col justify-between rounded-xl border p-3.5 transition hover:border-cyan-300 ${
                          STATUS_STYLES[status] ?? STATUS_STYLES.locked
                        } ${highlighted ? "" : "opacity-25"} ${
                          node.inFocusedSprint ? "ring-2 ring-amber-400/60" : ""
                        }`}
                      >
                        {renderNodeCardContent(node, status)}
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* Desktop Pan/Scroll SVG + Node Canvas */
        <div className="overflow-auto rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
          <div
            style={{
              width: `${layout.width * zoom}px`,
              height: `${layout.height * zoom}px`,
            }}
            className="relative"
          >
            <div
              style={{
                width: `${layout.width}px`,
                height: `${layout.height}px`,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
              }}
              className="relative"
            >
              {/* Phase Headers */}
              {data.phases.map((phase) => (
                <div
                  key={phase.phase}
                  style={{
                    left: `${layout.padX + phase.phase * layout.colWidth}px`,
                    top: "8px",
                    width: `${layout.cardW}px`,
                  }}
                  className="absolute rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5 font-mono text-[11px] font-semibold text-cyan-400">
                    <span className="truncate">
                      PHASE {phase.phase} · {phase.targetHoursRange}
                    </span>
                    {phase.isOptionalTrack && (
                      <span className="shrink-0 rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[9px] text-violet-200">
                        Optional
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs font-medium text-slate-200">
                    {phase.subtitle}
                  </div>
                </div>
              ))}

              {/* Prerequisite Bezier Edges */}
              <svg
                width={layout.width}
                height={layout.height}
                className="pointer-events-none absolute inset-0"
              >
                {data.nodes.flatMap((node) => {
                  const target = layout.positions.get(node._id);
                  if (!target) return [];
                  const activeEdge = matchesQuest(node);
                  return node.prerequisites.map((prereqId) => {
                    const source = layout.positions.get(prereqId);
                    if (!source) return null;
                    const x1 = source.x + layout.cardW;
                    const y1 = source.y + layout.cardH / 2;
                    const x2 = target.x;
                    const y2 = target.y + layout.cardH / 2;
                    const cx = (x1 + x2) / 2;
                    return (
                      <path
                        key={`${prereqId}->${node._id}`}
                        d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke={activeEdge ? "#22d3ee" : "#334155"}
                        strokeOpacity={activeEdge ? 0.55 : 0.25}
                        strokeWidth={activeEdge ? 2 : 1.5}
                      />
                    );
                  });
                })}
              </svg>

              {/* Node Cards */}
              {data.nodes.map((node) => {
                const pos = layout.positions.get(node._id);
                if (!pos) return null;
                const status = node.progress?.status ?? "locked";
                const highlighted = matchesQuest(node);

                return (
                  <Link
                    key={node._id}
                    to={`/node/${node._id}`}
                    style={{
                      left: `${pos.x}px`,
                      top: `${pos.y}px`,
                      width: `${layout.cardW}px`,
                      height: `${layout.cardH}px`,
                    }}
                    className={`absolute flex flex-col justify-between rounded-xl border p-3 transition hover:-translate-y-0.5 hover:border-cyan-300 ${
                      STATUS_STYLES[status] ?? STATUS_STYLES.locked
                    } ${highlighted ? "" : "opacity-25"} ${
                      node.inFocusedSprint ? "ring-2 ring-amber-400/60" : ""
                    }`}
                  >
                    {renderNodeCardContent(node, status)}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
