import { useEffect, useState } from "react";
import type { Profile } from "@mechatronics/domain";
import {
  Brain,
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  ApiError,
  reviewsApi,
  type ReviewQueueResponse,
  type WarmupItem,
} from "../api/client";
import { enqueueSyncEvent } from "../offline/syncManager";
import { useBenchContext } from "../context/BenchContext";

interface RevisionHubPageProps {
  onProfileUpdated: (next: Profile) => void;
  refreshProfile: () => Promise<void>;
}

export function RevisionHubPage({ refreshProfile }: RevisionHubPageProps) {
  const [tab, setTab] = useState<"fsrs" | "warmup" | "mixed">("fsrs");
  const { setContextPatch } = useBenchContext();

  useEffect(() => {
    setContextPatch({ activeTab: tab });
  }, [tab, setContextPatch]);
  const [queue, setQueue] = useState<ReviewQueueResponse | null>(null);
  const [warmup, setWarmup] = useState<WarmupItem[]>([]);
  const [mixed, setMixed] = useState<{
    durationMinutes: number;
    items: WarmupItem[];
  } | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [warmupAnswers, setWarmupAnswers] = useState<Record<string, string>>({});
  const [warmupChecked, setWarmupChecked] = useState<Record<string, boolean>>({});
  const [savingKeys, setSavingKeys] = useState<Record<string, boolean>>({});
  const [savedSyncMap, setSavedSyncMap] = useState<
    Record<string, { xpAwarded: number; offline?: boolean }>
  >({});
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [qRes, wRes, mRes] = await Promise.all([
        reviewsApi.getQueue(),
        reviewsApi.getWarmup(),
        reviewsApi.getMixedSignal(),
      ]);
      setQueue(qRes);
      setWarmup(wRes.items);
      setMixed(mRes);

      const initialAnswers: Record<string, string> = {};
      const initialChecked: Record<string, boolean> = {};
      const initialSaved: Record<string, { xpAwarded: number; offline?: boolean }> = {};
      const hydrateItems = (
        list: WarmupItem[],
        source: "warmup" | "mixed_signal"
      ) => {
        for (const item of list) {
          if (!item.question || !item.savedAnswer) continue;
          const key = `${source}:${item.nodeId}:${item.question.id}`;
          if (item.savedAnswer.selectedOptionId) {
            initialAnswers[key] = item.savedAnswer.selectedOptionId;
          } else if (item.savedAnswer.numericValue !== undefined) {
            initialAnswers[key] = String(item.savedAnswer.numericValue);
          }
          initialChecked[key] = true;
          initialSaved[key] = { xpAwarded: 0 };
        }
      };
      hydrateItems(wRes.items, "warmup");
      hydrateItems(mRes.items, "mixed_signal");

      setWarmupAnswers((prev) => ({ ...initialAnswers, ...prev }));
      setWarmupChecked((prev) => ({ ...initialChecked, ...prev }));
      setSavedSyncMap((prev) => ({ ...initialSaved, ...prev }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);

  const handleRate = async (nodeId: string, rating: 1 | 2 | 3 | 4) => {
    setOfflineNotice(null);
    try {
      await reviewsApi.submitReview(nodeId, rating);
      await refreshProfile();
      await loadAll();
    } catch (err) {
      if (!(err instanceof ApiError)) {
        await enqueueSyncEvent({
          clientEventId: crypto.randomUUID(),
          type: "review_submission",
          nodeId,
          rating,
          occurredAt: new Date().toISOString(),
        });
        setOfflineNotice(
          "Saved FSRS review offline in IndexedDB — will sync when reconnected."
        );
      } else {
        throw err;
      }
    }
  };

  if (loading || !queue) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading FSRS v6 Revision Engine...
      </div>
    );
  }

  const handleCheckDrill = async (
    item: WarmupItem,
    source: "warmup" | "mixed_signal"
  ) => {
    const q = item.question;
    if (!q) return;
    const key = `${source}:${item.nodeId}:${q.id}`;
    const selected = warmupAnswers[key];
    if (selected === undefined || selected.trim() === "") return;

    const isCorrect =
      q.kind === "mcq"
        ? selected === q.expectedOptionId
        : q.expectedNumber !== undefined &&
          Number.isFinite(Number(selected)) &&
          Math.abs(Number(selected) - q.expectedNumber) <= (q.tolerance ?? 0.05);

    setWarmupChecked((prev) => ({ ...prev, [key]: true }));
    if (savedSyncMap[key]) return;

    setSavingKeys((prev) => ({ ...prev, [key]: true }));
    setOfflineNotice(null);
    const seed =
      item.seed ??
      `${source === "warmup" ? "warmup" : "mixed"}-${new Date().toISOString().slice(0, 10)}`;

    try {
      const res = await reviewsApi.submitDrillAttempt({
        nodeId: item.nodeId,
        source,
        seed,
        questionId: q.id,
        correct: isCorrect,
        ...(q.kind === "mcq"
          ? { selectedOptionId: selected }
          : { numericValue: Number(selected) }),
        mistakeTag: q.mistakeTag,
      });
      setSavedSyncMap((prev) => ({
        ...prev,
        [key]: { xpAwarded: res.xpAwarded },
      }));
      await refreshProfile();
    } catch (err) {
      if (!(err instanceof ApiError)) {
        await enqueueSyncEvent({
          clientEventId: crypto.randomUUID(),
          type: "review_submission",
          nodeId: item.nodeId,
          rating: isCorrect ? 3 : 1,
          occurredAt: new Date().toISOString(),
        });
        setSavedSyncMap((prev) => ({
          ...prev,
          [key]: { xpAwarded: 0, offline: true },
        }));
        setOfflineNotice(
          "Saved drill review offline in IndexedDB — will sync when reconnected."
        );
      } else {
        setOfflineNotice(err.message);
      }
    } finally {
      setSavingKeys((prev) => ({ ...prev, [key]: false }));
    }
  };

  const renderDrillList = (
    items: WarmupItem[],
    source: "warmup" | "mixed_signal"
  ) => (
    <div className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-xs text-slate-400">
          Unlock or attempt your first module to populate targeted drills.
        </div>
      ) : (
        items.map((item) => {
          const q = item.question;
          if (!q) return null;
          const key = `${source}:${item.nodeId}:${q.id}`;
          const selected = warmupAnswers[key];
          const checked = warmupChecked[key];
          const saving = Boolean(savingKeys[key]);
          const syncState = savedSyncMap[key];
          const mistakeTags = item.mistakeTags ?? [];
          const isCorrect =
            q.kind === "mcq"
              ? selected === q.expectedOptionId
              : q.expectedNumber !== undefined &&
                selected !== undefined &&
                selected.trim() !== "" &&
                Number.isFinite(Number(selected)) &&
                Math.abs(Number(selected) - q.expectedNumber) <=
                  (q.tolerance ?? 0.05);

          return (
            <div
              key={`${source}-${item.nodeId}-${q.id}`}
              className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-cyan-400">
                  Phase {item.phase} · {item.title}
                </span>
                {mistakeTags.length > 0 && (
                  <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-rose-300">
                    Weakness: {mistakeTags.join(", ")}
                  </span>
                )}
              </div>

              <p className="text-sm font-medium text-white">{q.prompt}</p>

              {q.kind === "mcq" && q.options ? (
                <div className="space-y-1.5">
                  {q.options.map((opt) => (
                    <label
                      key={opt.id}
                      className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                    >
                      <input
                        type="radio"
                        name={key}
                        value={opt.id}
                        disabled={Boolean(syncState)}
                        checked={selected === opt.id}
                        onChange={() =>
                          setWarmupAnswers((prev) => ({
                            ...prev,
                            [key]: opt.id,
                          }))
                        }
                        className="mt-0.5"
                      />
                      <span className="text-slate-200">{opt.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="number"
                  step="any"
                  disabled={Boolean(syncState)}
                  value={selected ?? ""}
                  onChange={(e) =>
                    setWarmupAnswers((prev) => ({
                      ...prev,
                      [key]: e.target.value,
                    }))
                  }
                  placeholder="Calculated value"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-white sm:w-48"
                />
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    saving ||
                    Boolean(syncState) ||
                    selected === undefined ||
                    selected.trim() === ""
                  }
                  onClick={() => void handleCheckDrill(item, source)}
                  className="rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {syncState
                    ? "Saved & Synced"
                    : saving
                      ? "Saving..."
                      : "Check Answer"}
                </button>
                {syncState && (
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {syncState.offline
                      ? "Queued Offline"
                      : syncState.xpAwarded > 0
                        ? `Saved & Synced (+${syncState.xpAwarded} XP · FSRS updated)`
                        : "Saved & Synced"}
                  </span>
                )}
                {checked && (
                  <span
                    className={
                      isCorrect
                        ? "font-semibold text-emerald-400"
                        : "font-semibold text-rose-400"
                    }
                  >
                    {isCorrect ? "Correct!" : "Incorrect — "} {q.explanation}
                  </span>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div>
          <h1 className="text-xl font-bold text-white">
            FSRS v6 Revision Hub &amp; Weakness Warmups
          </h1>
          <p className="text-xs text-slate-400">
            Combat forgetting curves, release the 60/40 Revision Debt Gate, and
            drill past mistakeTags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono">
            Due Cards: <strong className="text-cyan-300">{queue.dueCards.length}</strong>
          </span>
          {queue.sprintActive && queue.shieldedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-cyan-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Decay Shield hid {queue.shieldedCount} non-critical cards
            </span>
          )}
        </div>
      </div>

      {offlineNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {offlineNotice}
        </div>
      )}

      {queue.debtGate.revisionGateLocked && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
          <ShieldAlert className="h-4 w-4 text-rose-400" />
          <span>
            <strong>Revision Debt Gate Active:</strong> Clear overdue FSRS cards
            below to unlock new forward lessons.
          </span>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        <button
          type="button"
          onClick={() => setTab("fsrs")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            tab === "fsrs"
              ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
              : "border-slate-800 bg-slate-900 text-slate-400"
          }`}
        >
          <Brain className="h-4 w-4" />
          FSRS Recall Deck ({queue.dueCards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("warmup")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            tab === "warmup"
              ? "border-amber-400 bg-amber-500/15 text-amber-200"
              : "border-slate-800 bg-slate-900 text-slate-400"
          }`}
        >
          <Flame className="h-4 w-4" />
          5-Min Weakness Warmup ({warmup.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("mixed")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            tab === "mixed"
              ? "border-indigo-400 bg-indigo-500/15 text-indigo-200"
              : "border-slate-800 bg-slate-900 text-slate-400"
          }`}
        >
          <Layers className="h-4 w-4" />
          10-Min Mixed-Signal Sprint
        </button>
      </div>

      {tab === "fsrs" && (
        <div className="space-y-4">
          {queue.dueCards.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60 py-12 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="mt-2 text-sm font-semibold text-white">
                Zero overdue FSRS reviews!
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Try a 5-Min Weakness Warmup or Mixed-Signal Sprint while you’re
                here.
              </p>
            </div>
          ) : (
            queue.dueCards.map((card) => {
              const revealed = Boolean(revealedIds[card.nodeId]);
              return (
                <div
                  key={card.nodeId}
                  className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-cyan-400">
                      Phase {card.phase} · {card.title}
                    </span>
                    <span className="font-mono text-slate-400">
                      Retrievability:{" "}
                      <strong className="text-amber-300">
                        {(card.retrievability * 100).toFixed(0)}%
                      </strong>{" "}
                      · Stability: {card.stability.toFixed(1)}d
                    </span>
                  </div>

                  <p className="text-sm font-medium text-white">{card.prompt}</p>

                  {!revealed ? (
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({
                          ...prev,
                          [card.nodeId]: true,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Reveal Reference Answer
                    </button>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs text-slate-200">
                        {card.referenceSummary}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        <button
                          type="button"
                          onClick={() => void handleRate(card.nodeId, 1)}
                          className="rounded-lg bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 ring-1 ring-rose-500/40 hover:bg-rose-500/30"
                        >
                          1 · Again
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRate(card.nodeId, 2)}
                          className="rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/40 hover:bg-amber-500/30"
                        >
                          2 · Hard
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRate(card.nodeId, 3)}
                          className="rounded-lg bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-500/40 hover:bg-cyan-500/30"
                        >
                          3 · Good
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRate(card.nodeId, 4)}
                          className="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
                        >
                          4 · Easy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "warmup" && renderDrillList(warmup, "warmup")}
      {tab === "mixed" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
            <Zap className="h-4 w-4" />
            <span>
              Interleaved {mixed?.durationMinutes ?? 10}-minute cross-phase
              drill across unlocked phases.
            </span>
          </div>
          {renderDrillList(mixed?.items ?? [], "mixed_signal")}
        </div>
      )}
    </div>
  );
}
