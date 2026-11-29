import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  CurriculumNode,
  DifficultyTier,
  TestAttempt,
  UserProgress,
} from "@mechatronics/domain";
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Code2,
  Cpu,
  Flame,
  History,
  Lock,
  MonitorCheck,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Timer,
  Upload,
} from "lucide-react";
import {
  ApiError,
  testsApi,
  type TestOutcomeResponse,
  type TestSessionResponse,
} from "../../api/client";

export type AssessmentTab =
  | "concept"
  | "schematic"
  | "cpp"
  | "virtual_lab"
  | "hil_proof"
  | "feynman";

interface AssessmentHubProps {
  node: CurriculumNode;
  progress: UserProgress | null;
  liveRetrievability: number;
  defaultTier?: DifficultyTier;
  onUpdated: () => Promise<void>;
  onTabChange?: (tab: AssessmentTab) => void;
  requestedTab?: { tab: AssessmentTab; nonce: number } | null;
}

type ConceptAnswersMap = Record<
  string,
  { selectedOptionId?: string; numericValue?: string }
>;

function parseSavedConceptAnswers(raw?: string): ConceptAnswersMap | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const map: ConceptAnswersMap = {};
    for (const item of parsed) {
      if (item && typeof item.questionId === "string") {
        map[item.questionId] = {
          ...(typeof item.selectedOptionId === "string"
            ? { selectedOptionId: item.selectedOptionId }
            : {}),
          ...(typeof item.numericValue === "number"
            ? { numericValue: String(item.numericValue) }
            : {}),
        };
      }
    }
    return map;
  } catch {
    return null;
  }
}

export function AssessmentHub({
  node,
  progress,
  liveRetrievability,
  defaultTier,
  onUpdated,
  onTabChange,
  requestedTab,
}: AssessmentHubProps) {
  const [session, setSession] = useState<TestSessionResponse | null>(null);
  const [mode, setMode] = useState<"standard" | "hardcore">("standard");
  const [tier, setTier] = useState<DifficultyTier>(defaultTier ?? "amateur");
  const [tab, setTab] = useState<AssessmentTab>("concept");

  useEffect(() => {
    if (defaultTier) {
      setTier(defaultTier);
    }
  }, [defaultTier]);
  const hubRef = useRef<HTMLElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const onTabChangeRef = useRef(onTabChange);
  onTabChangeRef.current = onTabChange;

  useEffect(() => {
    onTabChangeRef.current?.(tab);
  }, [tab]);

  useEffect(() => {
    if (!requestedTab) return;
    if (requestedTab.tab === "cpp" && !session?.cppChallenge) return;
    if (requestedTab.tab === "hil_proof" && !node.requiresPhysicalHardware) return;
    setTab(requestedTab.tab);
    hubRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [requestedTab, session?.cppChallenge, node.requiresPhysicalHardware]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [outcome, setOutcome] = useState<TestOutcomeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [passedSeed, setPassedSeed] = useState<string | null>(null);

  // Concept drill state
  const [answers, setAnswers] = useState<ConceptAnswersMap>({});
  const [remedialChoice, setRemedialChoice] = useState("");
  const [remedialFeedback, setRemedialFeedback] = useState<string | null>(null);

  // Schematic audit state
  const [selectedHotspots, setSelectedHotspots] = useState<string[]>([]);

  // C++ editor state
  const [cppCode, setCppCode] = useState("");

  // Virtual lab state
  const [serialOutput, setSerialOutput] = useState("");
  const [diagramJson, setDiagramJson] = useState("");
  const [vlabChecklist, setVlabChecklist] = useState(false);
  const [vlabSummary, setVlabSummary] = useState("");

  // HIL proof state
  const [hilSummary, setHilSummary] = useState("");
  const [hilVoltage, setHilVoltage] = useState("");
  const [hilCurrent, setHilCurrent] = useState("");
  const [hilTemp, setHilTemp] = useState("");
  const [hilFiles, setHilFiles] = useState<FileList | null>(null);

  // Feynman state
  const [feynmanText, setFeynmanText] = useState("");
  const [mutatedScenario, setMutatedScenario] = useState<string | null>(null);

  const loadSession = async (
    nextMode: "standard" | "hardcore",
    nextTier: DifficultyTier
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [s, attemptRes] = await Promise.all([
        testsApi.getSession(node._id, nextMode, undefined, nextTier),
        testsApi.getAttempts(node._id).catch(() => ({ attempts: [] })),
      ]);
      setSession(s);
      setAttempts(attemptRes.attempts);

      const passingAttempt = attemptRes.attempts.find(
        (a) =>
          (a.testType === "concept_drill" || a.testType === "hardcore_exam") &&
          a.passed &&
          a.seed === s.seed
      );
      if (passingAttempt) {
        setPassedSeed(s.seed);
        setAnswers(
          parseSavedConceptAnswers(passingAttempt.submittedCodeOrAnswer) ?? {}
        );
      } else {
        setPassedSeed(null);
        setAnswers({});
      }

      setRemedialChoice("");
      setSelectedHotspots([]);
      if (s.cppChallenge) {
        setCppCode(s.cppChallenge.starterCode);
      }
      if (node.tests[0]?.type === "schematic_audit") {
        setTab("schematic");
      } else if (node.tests[0]?.type === "code_debug" && s.cppChallenge) {
        setTab("cpp");
      } else {
        setTab("concept");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOutcome(null);
    setFeynmanText("");
    setMutatedScenario(null);
    setRemedialChoice("");
    setRemedialFeedback(null);
    setPassedSeed(null);
    void loadSession(mode, tier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node._id, mode, tier]);

  useEffect(() => {
    if (outcome) {
      outcomeRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [outcome]);

  const handleMutateScenario = async () => {
    if (!session) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      const previousPrompts = session.drillQuestions.map((q) => q.prompt);
      const [mutatedRes, attemptRes] = await Promise.all([
        testsApi.mutateDrill(node._id, mode, previousPrompts, tier),
        testsApi.getAttempts(node._id).catch(() => ({ attempts })),
      ]);
      setSession({
        ...session,
        mode: mutatedRes.mode,
        tier: mutatedRes.tier ?? tier,
        seed: mutatedRes.seed,
        sessionId: mutatedRes.sessionId,
        expiresAt: mutatedRes.expiresAt,
        drillQuestions: mutatedRes.drillQuestions,
      });
      setAttempts(attemptRes.attempts);
      setAnswers({});
      setOutcome(null);
      setPassedSeed(null);
      setMutatedScenario(
        `${mutatedRes.scenarioPrompt} (${mutatedRes.provider.toUpperCase()})`
      );
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setMutating(false);
    }
  };

  const handleOutcome = async (res: TestOutcomeResponse) => {
    setOutcome(res);
    await onUpdated();
    const [fresh, attemptRes] = await Promise.all([
      testsApi.getSession(node._id, mode, session?.seed, tier),
      testsApi.getAttempts(node._id).catch(() => ({ attempts: [] })),
    ]);
    setSession(fresh);
    setAttempts(attemptRes.attempts);
  };

  const handleApiFailure = (err: unknown) => {
    if (err instanceof ApiError) {
      setErrorMsg(err.message);
    } else {
      setErrorMsg("Submission failed. Please check your connection.");
    }
  };

  const submitConcept = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payloadAnswers = session.drillQuestions.map((q) => {
        const a = answers[q.id];
        return {
          questionId: q.id,
          ...(a?.selectedOptionId ? { selectedOptionId: a.selectedOptionId } : {}),
          ...(a?.numericValue !== undefined &&
          a.numericValue.trim() !== "" &&
          Number.isFinite(Number(a.numericValue))
            ? { numericValue: Number(a.numericValue) }
            : {}),
        };
      });
      const res = await testsApi.submitConcept(node._id, {
        mode,
        tier,
        seed: session.seed,
        ...(session.sessionId ? { sessionId: session.sessionId } : {}),
        answers: payloadAnswers,
      });
      if (res.passed) {
        setPassedSeed(session.seed);
      }
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitSchematic = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await testsApi.submitSchematic(node._id, selectedHotspots);
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitCpp = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await testsApi.submitCpp(node._id, cppCode);
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitVirtualLab = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await testsApi.submitVirtualLab(node._id, {
        serialOutput,
        diagramJson,
        checklistConfirmed: vlabChecklist,
        summary: vlabSummary,
      });
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitHil = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.set("summary", hilSummary);
      if (hilVoltage) fd.set("voltageV", hilVoltage);
      if (hilCurrent) fd.set("currentA", hilCurrent);
      if (hilTemp) fd.set("temperatureC", hilTemp);
      if (hilFiles) {
        Array.from(hilFiles).forEach((f) => fd.append("files", f));
      }
      const res = await testsApi.submitHilProof(node._id, fd);
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const submitFeynman = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await testsApi.submitFeynman(node._id, feynmanText);
      await handleOutcome(res);
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemedialStep = async () => {
    const tag =
      session?.remedialDrill?.tag ??
      session?.retakeLock?.requiredRemedialTags[0] ??
      "safety_remediation";
    const chosenId = session?.remedialDrill
      ? remedialChoice
      : "root_cause_fix";
    if (!chosenId) return;

    setSubmitting(true);
    setErrorMsg(null);
    setRemedialFeedback(null);
    try {
      const res = await testsApi.submitRemedial(node._id, tag, chosenId);
      await onUpdated();
      const fresh = await testsApi.getSession(node._id, mode);
      setSession(fresh);
      setRemedialChoice("");
      if (!res.passed) {
        setRemedialFeedback(
          res.explanation ??
            "Not quite — re-read the engineering root cause before trying again."
        );
      } else {
        setRemedialFeedback(
          res.unlocked
            ? `Remediation verified (${res.explanation ?? "root cause confirmed"}). Retake lock cleared!`
            : `Step passed: ${res.explanation ?? "Root cause verified."}`
        );
      }
    } catch (err) {
      handleApiFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !session) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-xs text-slate-400">
        Loading 5-Tier Testing Engine...
      </section>
    );
  }

  const passingThreshold = node.isGatekeeper ? 85 : 75;
  const examScore = progress?.examDebugScore ?? 0;
  const labScore = progress?.labHilScore ?? 0;
  const fsrsPct = Math.round(liveRetrievability * 100);
  const totalSi = progress?.masteryScore ?? 0;
  const isCurrentScenarioPassed = Boolean(session && passedSeed === session.seed);
  const conceptResultMap = new Map(
    (outcome?.questionResults ?? []).map((r) => [r.questionId, r])
  );

  const tabs: Array<{
    id: AssessmentTab;
    label: string;
    show: boolean;
    done?: boolean;
  }> = [
    {
      id: "concept",
      label: "Concept / Hardcore",
      show: true,
      done: examScore >= passingThreshold,
    },
    { id: "schematic", label: "Schematic Audit", show: true },
    { id: "cpp", label: "C++ Debug", show: Boolean(session.cppChallenge) },
    {
      id: "virtual_lab",
      label: "Virtual Lab Verify",
      show: true,
      done: Boolean(progress?.virtualLabCompleted),
    },
    {
      id: "hil_proof",
      label: "Bench Proof (HIL)",
      show: node.requiresPhysicalHardware,
      done: Boolean(progress?.hardwareLabVerified),
    },
    {
      id: "feynman",
      label: "Feynman Check",
      show: true,
      done: Boolean(progress?.feynmanPassed),
    },
  ];

  return (
    <section
      ref={hubRef}
      id="assessment-hub"
      className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-white">
            <span>5-Tier Skill-Testing &amp; Mastery Engine</span>
            {(progress?.highestTierCleared || session.highestTierCleared) && (
              <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-300">
                Cleared:{" "}
                {progress?.highestTierCleared ?? session.highestTierCleared}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-400">
            Pass Exam/Audit (
            {mode === "hardcore" || tier === "expert"
              ? "85%+"
              : tier === "amateur"
                ? "75%+"
                : node.isGatekeeper
                  ? "85%+"
                  : "75%+"}
            ), Virtual/HIL Lab, and Feynman Check to unlock downstream nodes and
            reach <strong className="text-emerald-300">Mastered</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[11px]"
            role="group"
            aria-label="Assessment difficulty tier"
          >
            {(
              [
                { id: "amateur", label: "Amateur" },
                { id: "pro", label: "Pro +25%" },
                { id: "expert", label: "Expert +50%" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTier(opt.id)}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  tier === opt.id
                    ? opt.id === "expert"
                      ? "bg-amber-500/25 text-amber-200"
                      : opt.id === "pro"
                        ? "bg-cyan-500/25 text-cyan-200"
                        : "bg-emerald-500/25 text-emerald-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {mode === "hardcore" && (
            <span className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-rose-200">
              Hardcore: Extra Edge-Case + 85% Pass
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              setMode((m) => (m === "standard" ? "hardcore" : "standard"))
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              mode === "hardcore"
                ? "border-rose-500/60 bg-rose-500/20 text-rose-200"
                : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>
              {mode === "hardcore" ? "Hardcore Exam ON" : "Standard Mode"}
            </span>
          </button>
        </div>
      </div>

      {/* Live S_i Formula Breakdown */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
          <div className="text-slate-400">Exam / Debug (35%)</div>
          <div className="mt-1 font-mono text-sm font-bold text-cyan-300">
            {examScore}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
          <div className="text-slate-400">Lab / HIL Proof (35%)</div>
          <div className="mt-1 font-mono text-sm font-bold text-indigo-300">
            {labScore}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
          <div className="text-slate-400">Live FSRS (30%)</div>
          <div className="mt-1 font-mono text-sm font-bold text-amber-300">
            {fsrsPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
          <div className="text-slate-400">Node Score (S_i)</div>
          <div className="mt-1 font-mono text-sm font-bold text-emerald-300">
            {totalSi.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Zero-Spam Retake Lock Banner */}
      {session.locked && session.retakeLock && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 p-4 text-xs text-rose-100">
          <div className="flex items-center gap-2 font-semibold text-rose-300">
            <Lock className="h-4 w-4" />
            <span>
              Zero-Spam Retake Lock Active ({session.retakeLock.completedRemedialTags.length}/
              {session.retakeLock.requiredCount} Remedial Drills Done)
            </span>
          </div>
          <p className="mt-1 text-rose-200/80">
            Locked until{" "}
            {new Date(session.retakeLock.lockedUntil).toLocaleString()} due to
            missed tags:{" "}
            <span className="font-mono">
              {session.retakeLock.requiredRemedialTags.join(", ")}
            </span>
            . Complete {session.retakeLock.requiredCount} root-cause remediation
            checks to unlock early:
          </p>

          {session.remedialDrill && (
            <div className="mt-3 space-y-2 rounded-lg border border-rose-500/30 bg-slate-950/70 p-3">
              <div className="font-semibold text-amber-200">
                {session.remedialDrill.prompt}
              </div>
              <div className="space-y-1.5">
                {session.remedialDrill.options.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2 hover:border-amber-400/50"
                  >
                    <input
                      type="radio"
                      name={`remedial_${session.remedialDrill?.tag}`}
                      value={opt.id}
                      checked={remedialChoice === opt.id}
                      onChange={() => setRemedialChoice(opt.id)}
                      className="mt-0.5 accent-amber-400"
                    />
                    <span className="text-slate-200">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {remedialFeedback && (
            <div className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-100">
              {remedialFeedback}
            </div>
          )}

          <button
            type="button"
            disabled={submitting || (Boolean(session.remedialDrill) && !remedialChoice)}
            onClick={() => void handleRemedialStep()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Complete Targeted Remedial Drill (
            {session.retakeLock.completedRemedialTags.length + 1}/
            {session.retakeLock.requiredCount})
          </button>
        </div>
      )}

      {/* Assessment Tier Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800 pb-3 sm:flex-wrap">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === t.id
                  ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50"
                  : "bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              <span>{t.label}</span>
              {t.done && (
                <CheckCircle2
                  aria-label={`${t.label} completed`}
                  className="h-3.5 w-3.5 text-emerald-400"
                />
              )}
            </button>
          ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {outcome && (
        <div
          ref={outcomeRef}
          className={`rounded-xl border p-4 text-xs ${
            outcome.magicSmokeTriggered
              ? "border-rose-500 bg-rose-950/70 text-rose-100"
              : outcome.passed
                ? "border-emerald-500/50 bg-emerald-950/30 text-emerald-100"
                : "border-amber-500/50 bg-amber-950/30 text-amber-100"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              {outcome.magicSmokeTriggered ? (
                <>
                  <Flame className="h-4 w-4 text-rose-400" />
                  MAGIC SMOKE TRIGGERED — 0% Instant Fail
                </>
              ) : outcome.passed ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Passed ({outcome.score}%)
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Needs Remediation ({outcome.score}%)
                </>
              )}
            </span>
            <span className="font-mono">
              XP {outcome.xpDelta >= 0 ? `+${outcome.xpDelta}` : outcome.xpDelta}{" "}
              · CMI {(outcome.snapshot?.cmiScore ?? 0).toFixed(1)}%
            </span>
          </div>

          {outcome.feynman && (
            <div className="mt-2 space-y-1">
              <p>{outcome.feynman.followUpQuestion}</p>
              {(outcome.feynman.missingConcepts ?? []).length > 0 && (
                <p className="font-mono text-[11px] text-amber-300">
                  Missing concepts:{" "}
                  {(outcome.feynman.missingConcepts ?? []).join(", ")}
                </p>
              )}
            </div>
          )}

          {(outcome.mistakeTags ?? []).length > 0 && !outcome.feynman && (
            <p className="mt-1.5 font-mono text-[11px]">
              Mistake tags: {(outcome.mistakeTags ?? []).join(", ")}
            </p>
          )}

          {(outcome.unlockedNodeIds ?? []).length > 0 && (
            <p className="mt-1.5 font-semibold text-cyan-300">
              Unlocked next nodes: {(outcome.unlockedNodeIds ?? []).join(", ")}
            </p>
          )}
        </div>
      )}

      {/* TAB 1: Concept / Hardcore Drill */}
      {tab === "concept" && (
        <form onSubmit={(e) => void submitConcept(e)} className="space-y-4">
          {mutatedScenario && (
            <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-3 text-xs text-indigo-100">
              {mutatedScenario}
            </div>
          )}
          {session.drillQuestions.map((q, idx) => {
            const qResult = conceptResultMap.get(q.id);
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 font-semibold text-slate-100">
                  <span>
                    {idx + 1}. {q.prompt}
                  </span>
                  {qResult && (
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] ${
                        qResult.correct
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {qResult.correct ? "Correct" : "Review"}
                    </span>
                  )}
                </div>
                {q.kind === "mcq" && q.options ? (
                  <div className="space-y-1.5">
                    {q.options.map((opt) => (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-2.5 rounded-lg border p-2.5 ${
                          isCurrentScenarioPassed
                            ? "cursor-default border-slate-800/60 bg-slate-900/40"
                            : "cursor-pointer border-slate-800/80 bg-slate-900/60 hover:border-slate-700"
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={opt.id}
                          disabled={isCurrentScenarioPassed}
                          checked={answers[q.id]?.selectedOptionId === opt.id}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: { selectedOptionId: opt.id },
                            }))
                          }
                          className="mt-0.5"
                        />
                        <span className="text-slate-200">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      disabled={isCurrentScenarioPassed}
                      value={answers[q.id]?.numericValue ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: { numericValue: e.target.value },
                        }))
                      }
                      placeholder="Enter calculated value"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white disabled:opacity-60 sm:w-48"
                    />
                    {q.unit && (
                      <span className="font-mono text-slate-400">{q.unit}</span>
                    )}
                  </div>
                )}
                {qResult && (
                  <p className="rounded-lg border border-slate-800 bg-slate-900/50 px-2.5 py-1.5 text-[11px] text-slate-300">
                    {qResult.explanation}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={submitting || session.locked || isCurrentScenarioPassed}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {submitting
                ? "Grading..."
                : isCurrentScenarioPassed
                  ? "Passed — Mutate Scenario to Practice Again"
                  : "Submit Concept Drill"}
            </button>
            <button
              type="button"
              disabled={mutating || submitting}
              onClick={() => void handleMutateScenario()}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mutating ? "animate-spin" : ""}`} />
              {mutating ? "Mutating..." : "Mutate Scenario"}
            </button>
            {isCurrentScenarioPassed && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                {outcome?.passed
                  ? `Passed (${outcome.score}%) · XP ${outcome.xpDelta >= 0 ? `+${outcome.xpDelta}` : outcome.xpDelta}`
                  : `Scenario Passed (${session.seed})`}
              </span>
            )}
          </div>
        </form>
      )}

      {/* TAB 2: Interactive SVG Schematic Audit */}
      {tab === "schematic" && (
        <div className="space-y-4">
          <div className="text-xs text-slate-300">
            <strong>{session.schematicAudit.title}:</strong>{" "}
            {session.schematicAudit.instructions}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3">
            <svg viewBox="0 0 440 220" className="h-56 w-full min-w-[380px]">
              <rect
                x="12"
                y="12"
                width="416"
                height="196"
                rx="12"
                fill="#020617"
                stroke="#1e293b"
                strokeWidth="2"
              />
              <line x1="60" y1="55" x2="380" y2="55" stroke="#334155" strokeWidth="2" />
              <line x1="60" y1="165" x2="380" y2="165" stroke="#334155" strokeWidth="2" />
              <line x1="220" y1="55" x2="220" y2="165" stroke="#334155" strokeWidth="2" />

              {session.schematicAudit.hotspots.map((hs) => {
                const isSelected = selectedHotspots.includes(hs.id);
                return (
                  <g
                    key={hs.id}
                    onClick={() =>
                      setSelectedHotspots((prev) =>
                        prev.includes(hs.id)
                          ? prev.filter((id) => id !== hs.id)
                          : [...prev, hs.id]
                      )
                    }
                    className="cursor-pointer"
                  >
                    <rect
                      x={hs.x - 84}
                      y={hs.y - 22}
                      width="168"
                      height="44"
                      rx="8"
                      fill={isSelected ? "rgba(244,63,94,0.2)" : "#0f172a"}
                      stroke={isSelected ? "#fb7185" : "#38bdf8"}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x={hs.x}
                      y={hs.y + 4}
                      textAnchor="middle"
                      className="fill-slate-100 text-[10px] font-mono"
                    >
                      {hs.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="space-y-1.5 text-xs">
            {session.schematicAudit.hotspots.map((hs) => (
              <label
                key={hs.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
              >
                <input
                  type="checkbox"
                  checked={selectedHotspots.includes(hs.id)}
                  onChange={() =>
                    setSelectedHotspots((prev) =>
                      prev.includes(hs.id)
                        ? prev.filter((id) => id !== hs.id)
                        : [...prev, hs.id]
                    )
                  }
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-slate-100">{hs.label}:</strong>{" "}
                  <span className="text-slate-400">{hs.description}</span>
                </span>
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={submitting || session.locked}
            onClick={() => void submitSchematic()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {submitting ? "Auditing..." : "Submit Schematic Audit"}
          </button>
        </div>
      )}

      {/* TAB 3: Docker g++ C++ Debug */}
      {tab === "cpp" && session.cppChallenge && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Code2 className="h-4 w-4" />
              <span>{session.cppChallenge.title}</span>
            </div>
            <p className="mt-1 text-slate-300">{session.cppChallenge.prompt}</p>
          </div>

          <textarea
            rows={12}
            value={cppCode}
            onChange={(e) => setCppCode(e.target.value)}
            spellCheck={false}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-200 focus:border-cyan-400 focus:outline-none"
          />

          {outcome?.sandboxResult && (
            <pre className="max-h-40 overflow-auto rounded-xl border border-slate-800 bg-black p-3 font-mono text-[11px] text-slate-300">
              {outcome.sandboxResult.stdout || outcome.sandboxResult.stderr}
            </pre>
          )}

          <button
            type="button"
            disabled={submitting || session.locked}
            onClick={() => void submitCpp()}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Cpu className="h-3.5 w-3.5" />
            {submitting ? "Compiling in Docker g++..." : "Compile & Test in Docker"}
          </button>
        </div>
      )}

      {/* TAB 4: Virtual Lab Verification */}
      {tab === "virtual_lab" && (
        <form onSubmit={(e) => void submitVirtualLab(e)} className="space-y-3 text-xs">
          {session.virtualLab.simulator === "wokwi" ? (
            <>
              <div>
                <label className="mb-1 block font-medium text-slate-200">
                  Wokwi Serial Monitor Output (expected:{" "}
                  <code className="text-emerald-300">
                    {session.virtualLab.expectedSerialOutput ?? "any output"}
                  </code>
                  )
                </label>
                <textarea
                  rows={3}
                  value={serialOutput}
                  onChange={(e) => setSerialOutput(e.target.value)}
                  placeholder="Paste Wokwi Serial Monitor log..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-200">
                  Wokwi diagram.json (optional if checklist checked below)
                </label>
                <textarea
                  rows={4}
                  value={diagramJson}
                  onChange={(e) => setDiagramJson(e.target.value)}
                  placeholder='{"parts": [...], "connections": [...]}'
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-white"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block font-medium text-slate-200">
                Simulator Deliverable Summary ({session.virtualLab.simulator.toUpperCase()})
              </label>
              <textarea
                rows={3}
                value={vlabSummary}
                onChange={(e) => setVlabSummary(e.target.value)}
                placeholder="Summarize what you simulated/measured (min 10 chars)..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white"
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={vlabChecklist}
              onChange={(e) => setVlabChecklist(e.target.checked)}
            />
            <span>I verified the virtual simulation wiring and behavior.</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            <MonitorCheck className="h-3.5 w-3.5" />
            {submitting ? "Verifying..." : "Verify Virtual Lab"}
          </button>
        </form>
      )}

      {/* TAB 5: Bench Proof (HIL) */}
      {tab === "hil_proof" && (
        <form onSubmit={(e) => void submitHil(e)} className="space-y-3 text-xs">
          {node.preFlightSafetyChecks.length > 0 &&
            !progress?.preFlightCompleted && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-200">
                Complete the 3-point Pre-Flight Safety Gate above before
                submitting physical Bench Proof (HIL).
              </div>
            )}

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              step="any"
              value={hilVoltage}
              onChange={(e) => setHilVoltage(e.target.value)}
              placeholder="Rail Voltage (V)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
            />
            <input
              type="number"
              step="any"
              value={hilCurrent}
              onChange={(e) => setHilCurrent(e.target.value)}
              placeholder="Load Current (A)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
            />
            <input
              type="number"
              step="any"
              value={hilTemp}
              onChange={(e) => setHilTemp(e.target.value)}
              placeholder="Peak Temp (°C)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
            />
          </div>

          <textarea
            rows={3}
            value={hilSummary}
            onChange={(e) => setHilSummary(e.target.value)}
            placeholder="Describe multimeter readings, continuity test result, or 60s stress test..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-white"
          />

          <input
            type="file"
            multiple
            accept="image/*,video/mp4,video/webm,.txt,.csv,.json"
            onChange={(e) => setHilFiles(e.target.files)}
            className="block w-full text-xs text-slate-300"
          />

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {submitting ? "Uploading Proof..." : "Submit Bench Proof (HIL)"}
          </button>
        </form>
      )}

      {/* TAB 6: Feynman Mode */}
      {tab === "feynman" && (
        <form onSubmit={(e) => void submitFeynman(e)} className="space-y-3 text-xs">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Brain className="h-4 w-4" />
              <span>
                Feynman Prompt (Pass Threshold: {session.feynmanRubric.passingScore}%)
              </span>
            </div>
            <p className="mt-1 text-slate-200">{session.feynmanRubric.prompt}</p>
          </div>

          <textarea
            rows={4}
            value={feynmanText}
            onChange={(e) => setFeynmanText(e.target.value)}
            placeholder="Explain in 2–3 clear sentences in your own words..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={submitting || feynmanText.trim().length < 10}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Brain className="h-3.5 w-3.5" />
              {submitting
                ? "Grading explanation (AI with fast fallback)..."
                : "Submit Feynman Explanation"}
            </button>
            {(outcome?.feynman?.passed || progress?.feynmanPassed) && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                {outcome?.feynman
                  ? `Verified (${outcome.feynman.score}%)`
                  : "Feynman Verified"}
              </span>
            )}
          </div>
        </form>
      )}

      {/* Saved Scenario & Attempt History (preserved in MongoDB test_attempts) */}
      {attempts.length > 0 && (
        <details className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <summary className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 text-cyan-400" />
              Saved Scenario &amp; Attempt History ({attempts.length})
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Latest: {attempts[0].score}% ({attempts[0].passed ? "Passed" : "Review"})
            </span>
          </summary>
          <div className="mt-3 space-y-2">
            {attempts.slice(0, 8).map((att, idx) => (
              <div
                key={`${att.createdAt}_${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">
                      {att.testType.replace("_", " ")}
                    </span>
                    {att.tier && (
                      <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-cyan-200">
                        {att.tier}
                      </span>
                    )}
                    {att.seed && (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        seed: {att.seed}
                      </span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        att.passed
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {att.score}% · {att.passed ? "Passed" : "Failed"}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-400">
                    Saved answer: {att.submittedCodeOrAnswer}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-500">
                  {new Date(att.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
