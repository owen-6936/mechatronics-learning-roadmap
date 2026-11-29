import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { DifficultyTier, ResourceTier } from "@mechatronics/domain";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  LifeBuoy,
  Monitor,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Video,
  Wrench,
} from "lucide-react";
import { ApiError, curriculumApi, profileApi, type NodeDetailResponse } from "../api/client";
import {
  AssessmentHub,
  type AssessmentTab,
} from "../components/testing/AssessmentHub";
import { TriageAssistantModal } from "../components/triage/TriageAssistantModal";
import { useBenchContext } from "../context/BenchContext";
import { enqueueSyncEvent } from "../offline/syncManager";

interface LessonWorkspacePageProps {
  onProfileRefresh?: () => Promise<void>;
  defaultDifficultyTier?: DifficultyTier;
}

const RESOURCE_TIER_BADGE: Record<
  ResourceTier,
  { label: string; badgeClass: string }
> = {
  essentials: {
    label: "Essentials",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  extras: {
    label: "Extras",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  },
  expert: {
    label: "Expert",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
};

export function LessonWorkspacePage({
  onProfileRefresh,
  defaultDifficultyTier,
}: LessonWorkspacePageProps = {}) {
  const { nodeId = "" } = useParams<{ nodeId: string }>();
  const [detail, setDetail] = useState<NodeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [noHardwareToday, setNoHardwareToday] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [preFlightSaving, setPreFlightSaving] = useState(false);
  const [triageOpen, setTriageOpen] = useState(false);
  const [resourceTier, setResourceTier] = useState<"all" | ResourceTier>("all");
  const [requestedTab, setRequestedTab] = useState<{
    tab: AssessmentTab;
    nonce: number;
  } | null>(null);
  const { setContextPatch, openCopilot } = useBenchContext();

  const jumpToAssessmentTab = (tab: AssessmentTab) => {
    setRequestedTab({ tab, nonce: Date.now() });
  };

  const reloadNodeAndProfile = async () => {
    const res = await curriculumApi.getNodeDetail(nodeId);
    setDetail(res);
    if (onProfileRefresh) {
      await onProfileRefresh();
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    curriculumApi
      .getNodeDetail(nodeId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setNotes(res.progress?.notes ?? "");
        setNoHardwareToday(res.hardwareReadiness.status === "virtual_sandbox");
        if (res.progress?.preFlightCompleted) {
          setCheckedIds(res.node.preFlightSafetyChecks.map((c) => c.id));
        } else {
          setCheckedIds([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [nodeId]);

  useEffect(() => {
    if (!detail) return;
    setContextPatch({
      nodeId: detail.node._id,
      nodeTitle: detail.node.title,
      hardwareMode: noHardwareToday ? "virtual_only" : "hybrid",
    });
  }, [detail, noHardwareToday, setContextPatch]);

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading Lesson Workspace...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="py-16 text-center text-sm text-rose-300">
        Curriculum node not found.{" "}
        <Link to="/tree" className="underline">
          Back to Skill Tree
        </Link>
      </div>
    );
  }

  const { node, progress, hardwareReadiness, prerequisiteStatuses } = detail;
  const requiredChecks = node.preFlightSafetyChecks;
  const allPreFlightChecked =
    requiredChecks.length > 0 &&
    requiredChecks.every((c) => checkedIds.includes(c.id));

  const handleToggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompletePreFlight = async () => {
    setPreFlightSaving(true);
    try {
      const res = await curriculumApi.completePreFlight(node._id, checkedIds);
      setDetail((prev) => (prev ? { ...prev, progress: res.progress } : prev));
    } catch (err) {
      if (!(err instanceof ApiError)) {
        await enqueueSyncEvent({
          clientEventId: crypto.randomUUID(),
          type: "preflight_complete",
          nodeId: node._id,
          checkedIds,
          occurredAt: new Date().toISOString(),
        });
        setSaveMessage("Pre-flight verification queued offline.");
      } else {
        throw err;
      }
    } finally {
      setPreFlightSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setSaveMessage(null);
    try {
      const res = await curriculumApi.updateNotes(node._id, notes);
      setDetail((prev) => (prev ? { ...prev, progress: res.progress } : prev));
      setSaveMessage("Engineering notes saved.");
    } catch (err) {
      if (!(err instanceof ApiError)) {
        await enqueueSyncEvent({
          clientEventId: crypto.randomUUID(),
          type: "note_update",
          nodeId: node._id,
          notes,
          occurredAt: new Date().toISOString(),
        });
        setSaveMessage("Saved notes offline — will sync when reconnected.");
      } else {
        throw err;
      }
    }
  };

  const handleToggleNoHardware = async () => {
    const nextNoHw = !noHardwareToday;
    setNoHardwareToday(nextNoHw);
    try {
      await profileApi.updateProfile({
        settings: { hardwareAccessMode: nextNoHw ? "virtual_only" : "hybrid" },
      });
      await reloadNodeAndProfile();
    } catch (err) {
      if (err instanceof ApiError) {
        setNoHardwareToday(!nextNoHw);
      }
    }
  };

  const isEmbeddableSim =
    node.resources.virtualLab.simulator === "wokwi" ||
    node.resources.virtualLab.simulator === "falstad";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/tree"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Skill Tree
        </Link>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => openCopilot()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => setTriageOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>Triage</span>
          </button>

          {/* "No Hardware Today" Toggle (persisted to MongoDB) */}
          <button
            type="button"
            onClick={() => void handleToggleNoHardware()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              noHardwareToday
                ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-200"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {noHardwareToday ? (
              <>
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span>No Hardware Today: Virtual ON</span>
              </>
            ) : (
              <>
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                <span>Physical Bench Mode (Switch Virtual)</span>
              </>
            )}
          </button>
        </div>
      </div>

      <TriageAssistantModal
        open={triageOpen}
        onClose={() => setTriageOpen(false)}
        nodeId={node._id}
        nodeTitle={node.title}
      />

      {/* Node Header Card */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-cyan-500/15 px-2.5 py-0.5 font-mono text-cyan-300">
            Phase {node.phase} · {node.estimatedHours}h · Weight {node.curriculumWeight}%
          </span>
          <span
            className={`rounded-md px-2.5 py-0.5 font-medium ${
              hardwareReadiness.status === "bench_ready"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-indigo-500/15 text-indigo-300"
            }`}
          >
            {hardwareReadiness.status === "bench_ready"
              ? "Bench Ready"
              : "Virtual Sandbox"}
          </span>
          <span className="rounded-md bg-slate-800 px-2.5 py-0.5 font-mono text-slate-300">
            Status: {progress?.status ?? "locked"}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
          {node.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          {node.summary}
        </p>

        {prerequisiteStatuses.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">Prerequisites:</span>
            {prerequisiteStatuses.map((pr) => (
              <Link
                key={pr.nodeId}
                to={`/node/${pr.nodeId}`}
                className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-300 hover:border-cyan-400"
              >
                {pr.title} ({pr.status})
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Virtual Sandbox OR Physical Bench + Pre-Flight Safety Gate */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {noHardwareToday || !node.requiresPhysicalHardware ? (
            <section className="rounded-2xl border border-indigo-500/40 bg-slate-900/70 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Monitor className="h-5 w-5 text-indigo-400" />
                  <h2 className="text-base font-semibold text-white">
                    Virtual Sandbox Mode ({node.resources.virtualLab.simulator.toUpperCase()})
                  </h2>
                </div>
                <a
                  href={node.resources.virtualLab.templateUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:underline"
                >
                  Open Fullscreen
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {node.resources.virtualLab.expectedSerialOutput && (
                <div className="mt-3 break-words rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300">
                  Expected Serial Output:{" "}
                  {node.resources.virtualLab.expectedSerialOutput}
                </div>
              )}

              {isEmbeddableSim ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                  <iframe
                    title={`${node.title} Virtual Lab`}
                    src={node.resources.virtualLab.templateUrl}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="h-[280px] w-full border-0 sm:h-[420px]"
                  />
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-300">
                  Launch{" "}
                  <strong className="uppercase">
                    {node.resources.virtualLab.simulator}
                  </strong>{" "}
                  workspace using the documentation/template link above, then
                  attach your deliverable notes below.
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-5 rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-4 sm:p-6">
              <div className="flex items-center gap-2">
                <Wrench className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  Physical Bench Mode &amp; BOM Check
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {node.requiredSkus.map((sku) => {
                  const owned = hardwareReadiness.ownedSkus.includes(sku);
                  return (
                    <span
                      key={sku}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                        owned
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      {sku} {owned ? "✓ owned" : "✗ missing"}
                    </span>
                  );
                })}
              </div>

              {/* Mandatory 3-Point Pre-Flight Safety Gate */}
              {requiredChecks.length > 0 && (
                <div className="rounded-xl border border-amber-500/40 bg-slate-950/90 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                      <ShieldAlert className="h-4 w-4" />
                      <span>Pre-Flight Safety Gate (Mandatory Before Power-On)</span>
                    </div>
                    {progress?.preFlightCompleted && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <ShieldCheck className="h-4 w-4" />
                        Verified
                      </span>
                    )}
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {requiredChecks.map((check) => {
                      const isChecked = checkedIds.includes(check.id);
                      return (
                        <label
                          key={check.id}
                          className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs transition hover:border-slate-700"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleCheck(check.id)}
                            className="mt-0.5 h-4 w-4"
                          />
                          <div>
                            <div className="font-semibold text-slate-100">
                              {check.label}
                            </div>
                            <div className="mt-0.5 text-slate-400">
                              {check.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={!allPreFlightChecked || preFlightSaving}
                    onClick={() => void handleCompletePreFlight()}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {progress?.preFlightCompleted
                      ? "Re-Verify Power-On Safety Gate"
                      : "Confirm All 3 Checks & Unlock Power-On"}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Personal Engineering Notes */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Bench Notes &amp; Pinout Reminders
              </h2>
              <button
                type="button"
                onClick={() => void handleSaveNotes()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Save className="h-3.5 w-3.5" />
                Save Notes
              </button>
            </div>
            <textarea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record GPIO assignments, resistor divider measurements, or thermal observations..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
            />
            {saveMessage && (
              <p className="mt-2 text-xs text-emerald-400">{saveMessage}</p>
            )}
          </section>
        </div>

        {/* Right 5 cols: Resources, JIT C++, Safety Rules, Feynman Rubric */}
        <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-5">
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">
                Curated Learning Resources
              </h2>
              <div
                className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[11px]"
                role="group"
                aria-label="Filter learning resources by tier"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "essentials", label: "Essentials" },
                    { id: "extras", label: "Extras" },
                    { id: "expert", label: "Expert" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setResourceTier(item.id)}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      resourceTier === item.id
                        ? "bg-cyan-500/25 text-cyan-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {node.resources.videos
                .filter(
                  (v) =>
                    resourceTier === "all" ||
                    (v.tier ?? "essentials") === resourceTier
                )
                .map((v) => {
                  const badge =
                    RESOURCE_TIER_BADGE[v.tier ?? "essentials"];
                  return (
                    <a
                      key={v.url}
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 hover:border-cyan-400/50"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Video className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span className="truncate">{v.title}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.badgeClass}`}
                        >
                          {badge.label}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                      </span>
                    </a>
                  );
                })}
              {node.resources.readings
                .filter(
                  (r) =>
                    resourceTier === "all" ||
                    (r.tier ?? "essentials") === resourceTier
                )
                .map((r) => {
                  const badge =
                    RESOURCE_TIER_BADGE[r.tier ?? "essentials"];
                  return (
                    <a
                      key={r.url}
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 hover:border-cyan-400/50"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        <span className="truncate">{r.title}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.badgeClass}`}
                        >
                          {badge.label}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                      </span>
                    </a>
                  );
                })}
            </div>

            {node.quickReferenceTips && node.quickReferenceTips.length > 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs">
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-emerald-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Quick Formula &amp; Syntax Reference</span>
                </div>
                <ul className="list-disc space-y-1 pl-4 text-slate-200">
                  {node.quickReferenceTips.map((tip) => (
                    <li key={tip} className="leading-relaxed">
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {node.justInTimeCppTopics.length > 0 && (
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Cpu className="h-3.5 w-3.5" />
                  Just-in-Time C/C++
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {node.justInTimeCppTopics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <AssessmentHub
            node={node}
            progress={progress}
            liveRetrievability={detail.liveRetrievability}
            defaultTier={defaultDifficultyTier}
            onUpdated={reloadNodeAndProfile}
            onTabChange={(activeTab) => setContextPatch({ activeTab })}
            requestedTab={requestedTab}
          />

          <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
            <h2 className="text-base font-semibold text-white">
              Assessment Specifications &amp; Rubric
            </h2>
            {node.tests.map((test) => {
              const targetTab: AssessmentTab =
                test.type === "schematic_audit"
                  ? "schematic"
                  : test.type === "code_debug"
                    ? "cpp"
                    : test.type === "virtual_lab"
                      ? "virtual_lab"
                      : test.type === "hil_proof" && node.requiresPhysicalHardware
                        ? "hil_proof"
                        : test.type === "hil_proof"
                          ? "virtual_lab"
                          : "concept";
              const threshold = node.isGatekeeper ? 85 : 75;
              const isCompleted =
                targetTab === "hil_proof"
                  ? Boolean(progress?.hardwareLabVerified)
                  : targetTab === "virtual_lab"
                    ? Boolean(progress?.virtualLabCompleted)
                    : (progress?.examDebugScore ?? 0) >= threshold;
              const ctaLabel =
                targetTab === "hil_proof"
                  ? "Upload Bench Proof (HIL) →"
                  : targetTab === "virtual_lab"
                    ? "Open Virtual Lab Verify →"
                    : targetTab === "schematic"
                      ? "Open Schematic Audit →"
                      : targetTab === "cpp"
                        ? "Open C++ Debug Lab →"
                        : "Open Concept Drill →";

              return (
                <div
                  key={test.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase text-amber-300">
                      <span>{test.type.replace("_", " ")}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] normal-case ${
                          isCompleted
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {isCompleted ? "Completed ✓" : "Pending"}
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-white">{test.title}</div>
                    <p className="mt-1 text-slate-400">{test.prompt}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToAssessmentTab(targetTab)}
                    className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    {ctaLabel}
                  </button>
                </div>
              );
            })}

            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-cyan-300">
                  <span>
                    Feynman Prompt (Pass: {node.feynmanRubric.passingScore}%)
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      progress?.feynmanPassed
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {progress?.feynmanPassed ? "Completed ✓" : "Pending"}
                  </span>
                </div>
                <p className="mt-1 text-slate-300">{node.feynmanRubric.prompt}</p>
              </div>
              <button
                type="button"
                onClick={() => jumpToAssessmentTab("feynman")}
                className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                Answer Feynman Check →
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
