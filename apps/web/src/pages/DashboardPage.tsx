import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CLASS_TIERS,
  type DomainKey,
  type GrowthTimelinePoint,
  type Profile,
} from "@mechatronics/domain";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Flame,
  Play,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  curriculumApi,
  profileApi,
  type CurriculumResponse,
} from "../api/client";
import { CompetencyRadar } from "../components/dashboard/CompetencyRadar";
import { GrowthTimelineChart } from "../components/dashboard/GrowthTimelineChart";
import { HardwareBadgesShelf } from "../components/dashboard/HardwareBadgesShelf";
import { ModalDialog } from "../components/ui/ModalDialog";
import { useBenchContext } from "../context/BenchContext";

interface DashboardPageProps {
  profile: Profile;
  onProfileUpdated: (next: Profile) => void;
}

const DOMAIN_META: Array<{
  key: DomainKey;
  label: string;
  group: "pillar" | "foundation";
}> = [
  { key: "programming", label: "Programming", group: "pillar" },
  { key: "electrical", label: "Electrical", group: "pillar" },
  { key: "mechanical", label: "Mechanical", group: "pillar" },
  { key: "math", label: "Math", group: "foundation" },
  { key: "physics", label: "Physics", group: "foundation" },
];

export function DashboardPage({
  profile,
  onProfileUpdated,
}: DashboardPageProps) {
  const [curriculum, setCurriculum] = useState<CurriculumResponse | null>(null);
  const [timelinePoints, setTimelinePoints] = useState<GrowthTimelinePoint[]>(
    () => [
      {
        timestamp: profile.masterySnapshot.computedAt,
        cmi: profile.masterySnapshot.cmiScore,
        programming: profile.masterySnapshot.pillars.programming.score,
        electrical: profile.masterySnapshot.pillars.electrical.score,
        mechanical: profile.masterySnapshot.pillars.mechanical.score,
        math: profile.masterySnapshot.foundations.math.score,
        physics: profile.masterySnapshot.foundations.physics.score,
      },
    ]
  );
  const [loading, setLoading] = useState(true);
  const [sprintModalOpen, setSprintModalOpen] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<DomainKey>(
    profile.masterySnapshot.imbalanceAlert?.laggingDomain ?? "mechanical"
  );
  const [sprintBusy, setSprintBusy] = useState(false);
  const { openCopilot } = useBenchContext();

  useEffect(() => {
    let active = true;
    Promise.all([
      curriculumApi.getCurriculum(),
      profileApi.getTimeline().catch(() => null),
    ])
      .then(([currRes, timeRes]) => {
        if (!active) return;
        setCurriculum(currRes);
        if (timeRes && timeRes.points.length > 0) {
          setTimelinePoints(timeRes.points);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const snap = profile.masterySnapshot;
  const radarData = DOMAIN_META.map((d) => {
    const stat =
      d.group === "pillar"
        ? snap.pillars[d.key as "programming" | "electrical" | "mechanical"]
        : snap.foundations[d.key as "math" | "physics"];
    return { key: d.key, label: d.label, score: stat.score };
  });

  const cmiRadius = 54;
  const cmiCirc = 2 * Math.PI * cmiRadius;
  const cmiOffset = cmiCirc * (1 - Math.min(100, Math.max(0, snap.cmiScore)) / 100);

  const activeNodes = (curriculum?.nodes ?? []).filter(
    (n) => n.progress?.status === "available" || n.progress?.status === "in_progress"
  );

  const handleStartSprint = async () => {
    setSprintBusy(true);
    try {
      await profileApi.startSprint(selectedDomain, 7);
      const updated = await profileApi.getProfile();
      onProfileUpdated(updated);
      setSprintModalOpen(false);
    } finally {
      setSprintBusy(false);
    }
  };

  const handleCancelSprint = async () => {
    setSprintBusy(true);
    try {
      await profileApi.cancelSprint();
      const updated = await profileApi.getProfile();
      onProfileUpdated(updated);
    } finally {
      setSprintBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Row: CMI Ring + Competency Radar + Study & Sprint Status */}
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* CMI & Class Ladder */}
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Curriculum Mastery Index
            </h2>
            <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-mono text-xs text-cyan-300">
              {profile.gamification.rank}
            </span>
          </div>

          <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
                <circle
                  cx="64"
                  cy="64"
                  r={cmiRadius}
                  fill="none"
                  stroke="rgb(30 41 59)"
                  strokeWidth="10"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={cmiRadius}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={cmiCirc}
                  strokeDashoffset={cmiOffset}
                />
              </svg>
              <div className="absolute text-center">
                <div className="font-mono text-2xl font-bold text-white">
                  {snap.cmiScore.toFixed(1)}%
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Live CMI
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="text-sm font-semibold text-white">
                {snap.currentClass}
              </div>
              <div className="font-mono text-xs text-slate-400">
                {profile.gamification.totalXp} XP earned
              </div>
              <div className="text-xs text-slate-400">
                Overdue FSRS:{" "}
                <span className="font-mono text-slate-200">
                  {snap.overdueReviewsCount}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-1.5">
            {CLASS_TIERS.map((tier) => {
              const isCurrent = tier.className === snap.currentClass;
              return (
                <div
                  key={tier.className}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1 text-xs ${
                    isCurrent
                      ? "bg-cyan-500/15 font-semibold text-cyan-200 ring-1 ring-cyan-400/30"
                      : "text-slate-400"
                  }`}
                >
                  <span className="truncate">{tier.className}</span>
                  <span className="font-mono text-[11px]">
                    {tier.minCmi}%+
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5-Axis Competency Radar & Pillar Bars */}
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Multi-Pillar Competency Radar
            </h2>
            <span className="text-xs text-slate-400">3 Pillars + 2 Foundations</span>
          </div>

          <div className="mt-2 grid items-center gap-4 sm:grid-cols-2">
            <CompetencyRadar data={radarData} />
            <div className="space-y-3">
              {DOMAIN_META.map((d) => {
                const stat =
                  d.group === "pillar"
                    ? snap.pillars[
                        d.key as "programming" | "electrical" | "mechanical"
                      ]
                    : snap.foundations[d.key as "math" | "physics"];
                return (
                  <div key={d.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        {d.label}
                      </span>
                      <span className="font-mono text-slate-300">
                        {stat.score.toFixed(1)}%{" "}
                        {stat.delta30d !== 0 && (
                          <span
                            className={
                              stat.delta30d > 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }
                          >
                            ({stat.delta30d > 0 ? "+" : ""}
                            {stat.delta30d.toFixed(1)})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          d.group === "pillar" ? "bg-cyan-400" : "bg-indigo-400"
                        }`}
                        style={{ width: `${Math.min(100, stat.score)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Focused Sprint & Study Window */}
        <section className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-3">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Sprint &amp; Cadence
              </h2>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
              <div className="text-slate-400">Daily Study Window</div>
              <div className="mt-1 font-mono text-sm font-semibold text-white">
                {profile.settings.studyWindow.start}–
                {profile.settings.studyWindow.end}{" "}
                <span className="text-slate-400">
                  ({profile.settings.studyWindow.timezone})
                </span>
              </div>
              <div className="mt-1 text-slate-400">
                Goal: {profile.settings.dailyGoalMinutes} min/day · Framework:{" "}
                <span className="font-mono text-cyan-300">
                  {profile.settings.preferredFramework}
                </span>
              </div>
            </div>

            {snap.imbalanceAlert && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Pillar Imbalance ({snap.imbalanceAlert.gapPoints} pts)</span>
                </div>
                <p className="mt-1 text-amber-200/90">
                  <strong>{snap.imbalanceAlert.laggingDomain}</strong> trails{" "}
                  <strong>{snap.imbalanceAlert.leadingDomain}</strong>. Launch a
                  7-day Focused Sprint to close the gap.
                </p>
              </div>
            )}

            {profile.activeFocusedSprint ? (
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
                  <Zap className="h-4 w-4" />
                  <span>
                    Active {profile.activeFocusedSprint.domain} Sprint
                  </span>
                </div>
                <p className="mt-1 text-slate-300">
                  Decay Shield active through{" "}
                  {new Date(profile.activeFocusedSprint.endsAt).toLocaleDateString()}.
                </p>
                <button
                  type="button"
                  disabled={sprintBusy}
                  onClick={() => void handleCancelSprint()}
                  className="mt-2.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  End Sprint Early
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSprintModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-300 ring-1 ring-cyan-400/40 transition hover:bg-cyan-500/25"
              >
                <Sparkles className="h-4 w-4" />
                <span>Start 7-Day Focused Sprint</span>
              </button>
            )}
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() =>
                openCopilot(
                  "Build a focused 30-minute study plan based on my CMI, lagging pillar, and overdue reviews."
                )
              }
              className="flex w-full items-center justify-between rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Ask AI to plan today&apos;s session
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <Link
              to="/tree"
              className="inline-flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
            >
              <span>Open Full Skill Tree DAG</span>
              <ArrowRight className="h-4 w-4 text-cyan-400" />
            </Link>
          </div>
        </section>
      </div>

      {/* Growth Timeline & Hardware Badges Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <GrowthTimelineChart points={timelinePoints} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <HardwareBadgesShelf earnedBadges={profile.gamification.badges} />
        </div>
      </div>

      {/* Active Queue / Next Up Nodes */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Active Bench Queue
            </h2>
            <p className="text-xs text-slate-400">
              Available and in-progress modules ready for Virtual Sandbox or Physical Bench verification.
            </p>
          </div>
          {snap.revisionGateLocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-medium text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Debt Gate Active
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-400">
            Loading curriculum queue...
          </div>
        ) : activeNodes.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            No unlocked nodes right now. Inspect the Skill Tree to review phases.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeNodes.slice(0, 6).map((node) => (
              <Link
                key={node._id}
                to={`/node/${node._id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-cyan-400/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-cyan-400">
                      Phase {node.phase} · {node.estimatedHours}h
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        node.hardwareReadiness.status === "bench_ready"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-indigo-500/15 text-indigo-300"
                      }`}
                    >
                      {node.hardwareReadiness.status === "bench_ready"
                        ? "Bench Ready"
                        : "Virtual Sandbox"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-white group-hover:text-cyan-300">
                    {node.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                    {node.summary}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    +{node.xpReward} XP
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-cyan-300">
                    <Play className="h-3.5 w-3.5" />
                    Enter Lab
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <ModalDialog
        open={sprintModalOpen}
        onClose={() => setSprintModalOpen(false)}
        title="Launch 7-Day Focused Sprint"
      >
        <div className="space-y-4 text-sm text-slate-300">
          <p className="text-xs text-slate-400">
            Narrows your active Skill Tree recommendations to modules heavy in
            the chosen pillar and enables the Decay Shield on other pillars for
            7 days.
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DOMAIN_META.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setSelectedDomain(d.key)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition ${
                  selectedDomain === d.key
                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSprintModalOpen(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sprintBusy}
              onClick={() => void handleStartSprint()}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
            >
              {sprintBusy ? "Activating..." : "Activate 7-Day Sprint"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
