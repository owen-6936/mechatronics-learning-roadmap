import { useEffect, useState, type FormEvent } from "react";
import type { CurriculumNode, EngineeringLog } from "@mechatronics/domain";
import { BookText, Plus, Trash2 } from "lucide-react";
import { ApiError, curriculumApi, logsApi } from "../api/client";

export function EngineeringLogPage() {
  const [entries, setEntries] = useState<EngineeringLog[]>([]);
  const [nodes, setNodes] = useState<CurriculumNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [nodeId, setNodeId] = useState("node_p0_soldering");
  const [title, setTitle] = useState("");
  const [entryType, setEntryType] =
    useState<EngineeringLog["entryType"]>("firmware_note");
  const [markdown, setMarkdown] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [logsRes, currRes] = await Promise.all([
        logsApi.list(),
        curriculumApi.getCurriculum().catch(() => null),
      ]);
      setEntries(logsRes.entries);
      if (currRes) {
        setNodes(currRes.nodes);
        if (
          currRes.nodes.length > 0 &&
          !currRes.nodes.some((n) => n._id === nodeId)
        ) {
          setNodeId(currRes.nodes[0]._id);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Failed to load build journal from MongoDB."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !markdown.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await logsApi.create({
        nodeId,
        title: title.trim(),
        entryType,
        markdown: markdown.trim(),
        attachments: [],
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setTitle("");
      setMarkdown("");
      setTagsText("");
      const logsRes = await logsApi.list();
      setEntries(logsRes.entries);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to save log entry."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id?: string) => {
    if (!id) return;
    setErrorMsg(null);
    try {
      await logsApi.remove(id);
      setEntries((prev) => prev.filter((e) => e._id !== id));
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to delete log entry."
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <h1 className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
          <BookText className="h-5 w-5 shrink-0 text-cyan-400" />
          Personal Engineering Log &amp; Build Journal
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Timestamped schematics, firmware notes, postmortems, and physical Bench
          Proof (HIL) measurements synced across devices.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs sm:p-6 lg:col-span-5"
        >
          <h2 className="text-sm font-semibold text-white">New Journal Entry</h2>

          <select
            value={nodeId}
            onChange={(e) => setNodeId(e.target.value)}
            className="w-full max-w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          >
            {nodes.length === 0 ? (
              <option value={nodeId}>{nodeId}</option>
            ) : (
              nodes.map((n) => (
                <option key={n._id} value={n._id}>
                  P{n.phase}: {n.title}
                </option>
              ))
            )}
          </select>

          <select
            value={entryType}
            onChange={(e) =>
              setEntryType(e.target.value as EngineeringLog["entryType"])
            }
            className="w-full max-w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
          >
            <option value="firmware_note">Firmware Note</option>
            <option value="schematic_note">Schematic Note</option>
            <option value="bench_proof">Bench Proof</option>
            <option value="postmortem">Magic Smoke / Postmortem</option>
          </select>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Entry title (e.g., 12V MOSFET gate resistor sizing)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          />

          <textarea
            rows={4}
            required
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="Observations, oscilloscope waveforms, or thermal notes..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-white"
          />

          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="Tags (comma-separated: mosfet, phase_1)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
          />

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Logging..." : "Add Log Entry"}
          </button>
        </form>

        <section className="min-w-0 space-y-3 lg:col-span-7">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Loading build journal...
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400 sm:p-8">
              No journal entries yet. Log your first bench observation or upload a
              Bench Proof (HIL) from a module workspace.
            </div>
          ) : (
            entries.map((entry) => (
              <article
                key={entry._id ?? `${entry.nodeId}-${entry.createdAt}`}
                className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="break-words font-mono text-[11px] uppercase text-cyan-400">
                      {entry.entryType.replace("_", " ")} · {entry.nodeId} ·{" "}
                      {new Date(entry.createdAt).toLocaleString()}
                    </div>
                    <h3 className="mt-1 break-words text-sm font-semibold text-white">
                      {entry.title}
                    </h3>
                  </div>
                  {entry._id && (
                    <button
                      type="button"
                      aria-label={`Delete ${entry.title}`}
                      onClick={() => void handleDelete(entry._id)}
                      className="shrink-0 rounded p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="break-words whitespace-pre-wrap text-slate-300">
                  {entry.markdown}
                </p>

                {entry.measurements && (
                  <div className="flex flex-wrap gap-2 font-mono text-[11px] text-emerald-300">
                    {entry.measurements.voltageV !== undefined && (
                      <span>V={entry.measurements.voltageV}V</span>
                    )}
                    {entry.measurements.currentA !== undefined && (
                      <span>I={entry.measurements.currentA}A</span>
                    )}
                    {entry.measurements.temperatureC !== undefined && (
                      <span>T={entry.measurements.temperatureC}°C</span>
                    )}
                  </div>
                )}

                {entry.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {entry.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-400"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
