import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import type { CopilotContext } from "@mechatronics/domain";
import {
  ArrowRight,
  Cpu,
  LifeBuoy,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { aiApi, type AIStatusReport } from "../../api/client";
import { useBenchContext } from "../../context/BenchContext";

interface CopilotTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  contextSummary?: string;
  suggestedPrompts?: string[];
  suggestedRoute?: string;
  provider?: "local" | "cloud" | "deterministic";
}

export function getStarterPrompts(context: CopilotContext): string[] {
  if (context.section === "lesson") {
    if (context.activeTab === "schematic") {
      return [
        "Audit this circuit with a Socratic hint",
        "What safety rules apply before power-on?",
        "Which BOM parts am I missing here?",
      ];
    }
    if (context.activeTab === "cpp") {
      return [
        "Walk me through the C++ bug pattern",
        "Explain the volatile / ISR rules here",
        "Summarize the JIT C++ topics for this lab",
      ];
    }
    if (context.activeTab === "feynman") {
      return [
        "Help me structure my Feynman explanation",
        "What key concepts must I cover?",
        "Quiz me with one follow-up question",
      ];
    }
    return [
      "Explain this module from first principles",
      "What safety rules apply before power-on?",
      "Check my missing BOM parts for this lab",
    ];
  }

  if (context.section === "skill_tree") {
    return [
      "Which node should I tackle next?",
      "Explain this Dream Project quest path",
      "What can I finish in Virtual Sandbox today?",
    ];
  }

  if (context.section === "revision") {
    return [
      "Drill my top mistake tags",
      "How do I clear the 60/40 Debt Gate?",
      "Tips for rating FSRS cards accurately",
    ];
  }

  if (context.section === "inventory") {
    return [
      "Which Phase 0–1 parts unlock the most labs?",
      "What can I build with my current inventory?",
      "Explain Virtual (70%) vs HIL (100%) scoring",
    ];
  }

  if (context.section === "log") {
    return [
      "What measurements make a strong bench proof?",
      "How should I tag a circuit postmortem?",
      "Summarize my recent mistake patterns",
    ];
  }

  if (context.section === "settings") {
    return [
      "ESP-IDF vs PlatformIO-Arduino?",
      "How does Hint Aggressiveness work?",
      "How do JSON bench backups work?",
    ];
  }

  return [
    "Build my 30-minute study plan today",
    "How do I close my lagging pillar?",
    "What are my top mistake tags to fix?",
  ];
}

function formatContextBanner(context: CopilotContext): string {
  const parts = [context.pageTitle];
  if (context.nodeTitle) parts.push(context.nodeTitle);
  if (context.activeTab) parts.push(`${context.activeTab} tab`);
  if (context.section === "skill_tree" && context.questFilter) {
    parts.push(`quest: ${context.questFilter}`);
  }
  return parts.join(" · ");
}

interface AiCopilotDrawerProps {
  aiStatus: AIStatusReport | null;
  online: boolean;
}

export function AiCopilotDrawer({ aiStatus, online }: AiCopilotDrawerProps) {
  const {
    context,
    copilotOpen,
    closeCopilot,
    pendingPrompt,
    consumePendingPrompt,
    openTriage,
  } = useBenchContext();
  const navigate = useNavigate();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<CopilotTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const starterPrompts = useMemo(() => getStarterPrompts(context), [context]);
  const contextBanner = useMemo(() => formatContextBanner(context), [context]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      const userTurn: CopilotTurn = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "user",
        content: trimmed,
      };

      const historyPayload = messages
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userTurn]);
      setDraft("");
      setSending(true);

      try {
        const res = await aiApi.chat({
          message: trimmed,
          context,
          history: historyPayload,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role: "assistant",
            content: res.reply,
            contextSummary: res.contextSummary,
            suggestedPrompts: res.suggestedPrompts,
            suggestedRoute: res.suggestedRoute,
            provider: res.provider,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content:
              "Bench API unreachable right now. Reconnect to reach LM Studio or deterministic coaching, or use Circuit Triage checklists locally.",
            contextSummary: contextBanner,
            provider: "deterministic",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [context, contextBanner, messages, sending]
  );

  // Open / close native top-layer <dialog> cleanly (guarded for jsdom)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (copilotOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      const queued = consumePendingPrompt();
      if (queued) {
        void sendMessage(queued);
      }
    } else if (dialog.open || dialog.hasAttribute("open")) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [copilotOpen, consumePendingPrompt, sendMessage]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => closeCopilot();
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, [closeCopilot]);

  useEffect(() => {
    if (copilotOpen && typeof scrollEndRef.current?.scrollIntoView === "function") {
      scrollEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, copilotOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(draft);
  };

  const providerBadge =
    aiStatus?.activeProvider === "local"
      ? {
          label: aiStatus.localModel
            ? `LM Studio · ${aiStatus.localModel}`
            : "LM Studio",
          cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        }
      : aiStatus?.activeProvider === "cloud"
        ? {
            label: aiStatus.cloudModel ? `Cloud · ${aiStatus.cloudModel}` : "Cloud AI",
            cls: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
          }
        : {
            label: "Deterministic Engine",
            cls: "border-amber-500/40 bg-amber-500/15 text-amber-200",
          };

  return (
    <dialog
      ref={dialogRef}
      aria-label="AI Bench Copilot"
      onClick={(e) => {
        if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
          closeCopilot();
        }
      }}
      className="CopilotDrawer"
    >
      <aside ref={sheetRef} className="CopilotDrawer-sheet border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/25 to-indigo-500/25 text-cyan-300 ring-1 ring-cyan-400/40">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">
                Bench AI Copilot
              </h2>
              <span
                className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${providerBadge.cls}`}
              >
                <Cpu className="h-2.5 w-2.5" />
                <span className="truncate">{providerBadge.label}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            autoFocus
            onClick={closeCopilot}
            aria-label="Close AI Copilot"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Context Banner */}
        <div className="border-b border-slate-800/80 bg-slate-900/80 px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-[11px] text-slate-300">
              <span className="mr-1.5 font-mono uppercase tracking-wider text-cyan-400">
                Live Context:
              </span>
              <span className="font-medium text-white" data-testid="copilot-context-banner">
                {contextBanner}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {!online && (
                <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                  <WifiOff className="h-2.5 w-2.5" />
                  Offline
                </span>
              )}
              {context.hardwareMode === "virtual_only" && (
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                  Virtual Only
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Transcript & Context Quick Prompts */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">
                  Aware of your exact bench state
                </p>
                <p className="mt-1 text-slate-400">
                  Ask anything about <span className="text-cyan-300">{context.nodeTitle ?? context.pageTitle}</span>.
                  I inspect your live CMI, active lab tab, safety rules, missing BOM SKUs, and recent mistake tags automatically.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Suggested for {context.nodeTitle ? context.activeTab ?? "this lab" : context.pageTitle}
                </div>
                <div className="flex flex-col gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2.5 text-left text-xs text-slate-200 transition hover:border-cyan-400/50 hover:bg-slate-900"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-3 text-xs leading-relaxed ${
                  msg.role === "user"
                    ? "ml-6 border-cyan-500/40 bg-cyan-950/35 text-cyan-50"
                    : "mr-4 border-slate-800 bg-slate-900/80 text-slate-200"
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {msg.role === "assistant" && (
                  <div className="mt-2.5 space-y-2 border-t border-slate-800/80 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                      <span className="truncate">{msg.contextSummary}</span>
                      {msg.provider && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                          {msg.provider}
                        </span>
                      )}
                    </div>

                    {msg.suggestedRoute && (
                      <button
                        type="button"
                        onClick={() => {
                          navigate(msg.suggestedRoute!);
                          closeCopilot();
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <span>Jump to {msg.suggestedRoute}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}

                    {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.suggestedPrompts.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => void sendMessage(p)}
                            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 font-mono text-xs text-cyan-300">
              Analyzing {context.nodeTitle ?? context.pageTitle}...
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Utility + Composer Footer */}
        <div className="border-t border-slate-800 bg-slate-950 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                closeCopilot();
                openTriage({
                  nodeId: context.nodeId,
                  nodeTitle: context.nodeTitle,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>4-Step Circuit Triage</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Ask about ${context.nodeTitle ?? context.pageTitle}...`}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message to AI Copilot"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500 text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </aside>
    </dialog>
  );
}
