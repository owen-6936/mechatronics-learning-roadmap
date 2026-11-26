import { useState, type FormEvent } from "react";
import type { SocraticTriageResponse } from "@mechatronics/domain";
import { AlertCircle, CheckCircle2, Cpu, Send, Wrench } from "lucide-react";
import { aiApi } from "../../api/client";
import { ModalDialog } from "../ui/ModalDialog";

interface TriageAssistantModalProps {
  open: boolean;
  onClose: () => void;
  nodeId?: string;
  nodeTitle?: string;
}

export function TriageAssistantModal({
  open,
  onClose,
  nodeId,
  nodeTitle,
}: TriageAssistantModalProps) {
  const [checks, setChecks] = useState({
    commonGround: false,
    railVoltage: false,
    continuity: false,
    serialMonitor: false,
  });
  const [symptom, setSymptom] = useState("");
  const [history, setHistory] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);
  const [latestResponse, setLatestResponse] =
    useState<SocraticTriageResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggle = (key: keyof typeof checks) => {
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!symptom.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await aiApi.triage({
        ...(nodeId ? { nodeId } : {}),
        symptom: symptom.trim(),
        completedChecks: checks,
        history,
      });
      setLatestResponse(res);
      setHistory((prev) => [
        ...prev,
        { role: "user", content: symptom.trim() },
        { role: "assistant", content: res.nextQuestion },
      ]);
    } catch {
      setErrorMsg("Unable to reach triage endpoint.");
    } finally {
      setBusy(false);
    }
  };

  const layerColor: Record<SocraticTriageResponse["suspectedLayer"], string> = {
    power: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    ground: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    signal: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
    firmware: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Root-Cause Triage${nodeTitle ? `: ${nodeTitle}` : ""}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-xs">
        <p className="text-slate-400">
          Follow hardware-first triage (
          <strong className="text-slate-200">
            Ground → Power → Continuity → Serial
          </strong>
          ). Check off what you have already verified with your multimeter:
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <input
              type="checkbox"
              checked={checks.commonGround}
              onChange={() => toggle("commonGround")}
            />
            <span>1. Common Ground Check</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <input
              type="checkbox"
              checked={checks.railVoltage}
              onChange={() => toggle("railVoltage")}
            />
            <span>2. Rail Voltage Check (3.3V / 12V)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <input
              type="checkbox"
              checked={checks.continuity}
              onChange={() => toggle("continuity")}
            />
            <span>3. Continuity Check (Unpowered)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <input
              type="checkbox"
              checked={checks.serialMonitor}
              onChange={() => toggle("serialMonitor")}
            />
            <span>4. Serial Monitor Check</span>
          </label>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <textarea
            rows={3}
            required
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            placeholder="Describe what happens (e.g. fan doesn't spin or ESP32-S3 brownout resets at 80% PWM)..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy || !symptom.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {busy ? "Diagnosing..." : "Ask Socratic Coach"}
          </button>
        </form>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">
            <AlertCircle className="h-4 w-4" />
            <span>{errorMsg}</span>
          </div>
        )}

        {latestResponse && (
          <div className="space-y-2.5 rounded-xl border border-slate-700 bg-slate-950 p-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase ${
                  layerColor[latestResponse.suspectedLayer]
                }`}
              >
                <Wrench className="h-3 w-3" />
                Suspected Layer: {latestResponse.suspectedLayer}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <Cpu className="h-3 w-3" />
                {latestResponse.provider ?? "deterministic"}
              </span>
            </div>

            <p className="text-sm font-medium text-white">
              {latestResponse.nextQuestion}
            </p>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong>Probe / Action:</strong> {latestResponse.suggestedCheck}
              </span>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
