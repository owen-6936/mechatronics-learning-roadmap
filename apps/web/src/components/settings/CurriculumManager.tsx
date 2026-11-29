import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CatalogPartSchema,
  CurriculumNodeSchema,
  PartCategorySchema,
  PhaseDefinitionSchema,
  type CatalogPart,
  type CurriculumNode,
  type DomainKey,
  type DreamProjectId,
  type DrillQuestion,
  type NodeTestSpec,
  type PartCategory,
  type PhaseDefinition,
} from "@mechatronics/domain";
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Layers,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Video,
  Wrench,
} from "lucide-react";
import { ApiError, manageApi } from "../../api/client";

interface CurriculumManagerProps {
  initialView?: "modules" | "catalog";
  onCurriculumMutated?: () => Promise<void>;
}

const DOMAIN_KEYS: Array<{ key: DomainKey; label: string }> = [
  { key: "programming", label: "Programming" },
  { key: "electrical", label: "Electrical" },
  { key: "mechanical", label: "Mechanical" },
  { key: "math", label: "Math" },
  { key: "physics", label: "Physics" },
];

const DREAM_PROJECTS: Array<{ id: DreamProjectId; label: string }> = [
  { id: "pd_power_station", label: "PD Power Station" },
  { id: "ai_agent", label: "AI Agent" },
  { id: "drone", label: "Quadcopter" },
  { id: "compute_pooler", label: "Compute Pooler" },
];

const SIMULATORS: Array<CurriculumNode["resources"]["virtualLab"]["simulator"]> = [
  "wokwi",
  "falstad",
  "freecad",
  "kicad",
  "linux",
];

const TEST_TYPES: Array<NodeTestSpec["type"]> = [
  "concept_drill",
  "schematic_audit",
  "code_debug",
  "virtual_lab",
  "hil_proof",
];

const PART_CATEGORIES: PartCategory[] = [...PartCategorySchema.options];

function buildNewNodeTemplate(existingNodes: CurriculumNode[], phase = 0): CurriculumNode {
  const phaseNodes = existingNodes.filter((n) => n.phase === phase);
  const nextOrder =
    phaseNodes.reduce((max, n) => Math.max(max, n.order), 0) + 1;
  const suffix = Date.now().toString(36).slice(-4);
  const id = `node_p${phase}_custom_${suffix}`;
  return {
    _id: id,
    phase,
    order: nextOrder,
    isBoss: false,
    isGatekeeper: false,
    title: "New Custom Study Module",
    summary: "Describe what you will build, simulate, and verify in this lab.",
    estimatedHours: 3,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 2,
    domainWeights: {
      programming: 0.3,
      electrical: 0.3,
      mechanical: 0.1,
      math: 0.15,
      physics: 0.15,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: [],
    unlocksDreamProjects: [],
    xpReward: 150,
    justInTimeCppTopics: [],
    resources: {
      videos: [],
      readings: [],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "",
      },
    },
    tests: [
      {
        id: `${id}_t1`,
        type: "concept_drill",
        title: "Concept & Safety Check",
        prompt: "Verify core principles and circuit assumptions before powering up.",
        rubric: "Explain signal path, power constraints, and expected behavior.",
        mistakeTags: [],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt: "Explain how this module works in your own words to a fellow engineer.",
      referenceSummary: "Key design trade-offs, hardware limits, and verification steps.",
      keyConcepts: ["Signal path", "Safety margin"],
      passingScore: 75,
    },
  };
}

function splitLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitComma(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CurriculumManager({
  initialView = "modules",
  onCurriculumMutated,
}: CurriculumManagerProps) {
  const [loading, setLoading] = useState(true);
  const [phases, setPhases] = useState<PhaseDefinition[]>([]);
  const [nodes, setNodes] = useState<CurriculumNode[]>([]);
  const [parts, setParts] = useState<CatalogPart[]>([]);

  // Module explorer & draft state
  const [phaseFilter, setPhaseFilter] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("");
  const [isCreatingNode, setIsCreatingNode] = useState(false);
  const [draftNode, setDraftNode] = useState<CurriculumNode | null>(null);
  const [confirmDeleteNode, setConfirmDeleteNode] = useState(false);

  // Phases & parts editor state
  const [selectedPhaseNum, setSelectedPhaseNum] = useState<number>(0);
  const [draftPhase, setDraftPhase] = useState<PhaseDefinition | null>(null);
  const [newPart, setNewPart] = useState<CatalogPart>({
    sku: "",
    name: "",
    category: "sensor",
    notes: "",
  });
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);

  // Feedback state
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCurriculumData = async (keepSelection = true) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await manageApi.getAll();
      setPhases(data.phases);
      setNodes(data.nodes);
      setParts(data.parts);

      if (data.nodes.length > 0) {
        const nextId =
          keepSelection &&
          selectedNodeId &&
          data.nodes.some((n) => n._id === selectedNodeId)
            ? selectedNodeId
            : data.nodes[0]._id;
        const found = data.nodes.find((n) => n._id === nextId) ?? data.nodes[0];
        setSelectedNodeId(found._id);
        setDraftNode(structuredClone(found));
        setIsCreatingNode(false);
      }

      if (data.phases.length > 0) {
        const ph =
          data.phases.find((p) => p.phase === selectedPhaseNum) ?? data.phases[0];
        setSelectedPhaseNum(ph.phase);
        setDraftPhase(structuredClone(ph));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Failed to load MongoDB curriculum data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCurriculumData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectNode = (node: CurriculumNode) => {
    setIsCreatingNode(false);
    setConfirmDeleteNode(false);
    setSelectedNodeId(node._id);
    setDraftNode(structuredClone(node));
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const startCreateNode = () => {
    const template = buildNewNodeTemplate(
      nodes,
      phaseFilter === "all" ? 0 : phaseFilter
    );
    setIsCreatingNode(true);
    setConfirmDeleteNode(false);
    setSelectedNodeId(template._id);
    setDraftNode(template);
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      if (phaseFilter !== "all" && n.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n._id.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q)
      );
    });
  }, [nodes, phaseFilter, searchQuery]);

  const weightSum = useMemo(() => {
    if (!draftNode) return 0;
    const w = draftNode.domainWeights;
    return w.programming + w.electrical + w.mechanical + w.math + w.physics;
  }, [draftNode]);

  const normalizeWeights = () => {
    if (!draftNode) return;
    const w = { ...draftNode.domainWeights };
    const total = w.programming + w.electrical + w.mechanical + w.math + w.physics;
    if (total <= 0) {
      setDraftNode({
        ...draftNode,
        domainWeights: {
          programming: 0.2,
          electrical: 0.2,
          mechanical: 0.2,
          math: 0.2,
          physics: 0.2,
        },
      });
      return;
    }

    const keys: DomainKey[] = [
      "programming",
      "electrical",
      "mechanical",
      "math",
      "physics",
    ];
    const normalized = { ...w };
    let running = 0;
    let maxKey: DomainKey = "programming";
    for (const k of keys) {
      normalized[k] = Math.round((w[k] / total) * 1000) / 1000;
      running += normalized[k];
      if (normalized[k] >= normalized[maxKey]) {
        maxKey = k;
      }
    }
    normalized[maxKey] = Math.round((normalized[maxKey] + (1 - running)) * 1000) / 1000;
    setDraftNode({ ...draftNode, domainWeights: normalized });
  };

  const handleSaveNode = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftNode) return;
    setSuccessMsg(null);
    setErrorMsg(null);

    // Clean optional empty strings on virtualLab & video duration
    const sanitized: CurriculumNode = {
      ...draftNode,
      resources: {
        videos: draftNode.resources.videos.map((v) => ({
          title: v.title.trim(),
          url: v.url.trim(),
          ...(v.durationMin && v.durationMin > 0
            ? { durationMin: Number(v.durationMin) }
            : {}),
        })),
        readings: draftNode.resources.readings.map((r) => ({
          title: r.title.trim(),
          url: r.url.trim(),
        })),
        virtualLab: {
          simulator: draftNode.resources.virtualLab.simulator,
          templateUrl: draftNode.resources.virtualLab.templateUrl.trim(),
          ...(draftNode.resources.virtualLab.expectedSerialOutput?.trim()
            ? {
                expectedSerialOutput:
                  draftNode.resources.virtualLab.expectedSerialOutput.trim(),
              }
            : {}),
          ...(draftNode.resources.virtualLab.requiredParts?.length
            ? { requiredParts: draftNode.resources.virtualLab.requiredParts }
            : {}),
          ...(draftNode.resources.virtualLab.requiredConnections?.length
            ? {
                requiredConnections:
                  draftNode.resources.virtualLab.requiredConnections,
              }
            : {}),
        },
      },
    };

    const validation = CurriculumNodeSchema.safeParse(sanitized);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setErrorMsg(
        `Validation error (${firstIssue.path.join(".") || "module"}): ${firstIssue.message}`
      );
      return;
    }

    setSaving(true);
    try {
      if (isCreatingNode) {
        const res = await manageApi.createNode(validation.data);
        setNodes((prev) =>
          [...prev, res.node].sort((a, b) => a.phase - b.phase || a.order - b.order)
        );
        setDraftNode(structuredClone(res.node));
        setSelectedNodeId(res.node._id);
        setIsCreatingNode(false);
        setSuccessMsg(`Created module "${res.node.title}" in MongoDB.`);
      } else {
        const res = await manageApi.updateNode(validation.data._id, validation.data);
        setNodes((prev) =>
          prev
            .map((n) => (n._id === res.node._id ? res.node : n))
            .sort((a, b) => a.phase - b.phase || a.order - b.order)
        );
        setDraftNode(structuredClone(res.node));
        setSuccessMsg(`Saved "${res.node.title}" & resources to MongoDB.`);
      }
      if (onCurriculumMutated) await onCurriculumMutated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to save study module."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNode = async () => {
    if (!draftNode || isCreatingNode) return;
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      await manageApi.deleteNode(draftNode._id);
      const remaining = nodes.filter((n) => n._id !== draftNode._id);
      setNodes(remaining);
      setConfirmDeleteNode(false);
      if (remaining.length > 0) {
        setSelectedNodeId(remaining[0]._id);
        setDraftNode(structuredClone(remaining[0]));
      } else {
        setSelectedNodeId("");
        setDraftNode(null);
      }
      setSuccessMsg(`Deleted module "${draftNode.title}" from MongoDB.`);
      if (onCurriculumMutated) await onCurriculumMutated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to delete module."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSavePhase = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftPhase) return;
    setSuccessMsg(null);
    setErrorMsg(null);
    const validation = PhaseDefinitionSchema.safeParse(draftPhase);
    if (!validation.success) {
      const issue = validation.error.issues[0];
      setErrorMsg(`Phase error (${issue.path.join(".")}): ${issue.message}`);
      return;
    }

    setSaving(true);
    try {
      const res = await manageApi.updatePhase(
        validation.data.phase,
        validation.data
      );
      setPhases((prev) =>
        prev.map((p) => (p.phase === res.phase.phase ? res.phase : p))
      );
      setDraftPhase(structuredClone(res.phase));
      setSuccessMsg(`Saved Phase ${res.phase.phase}: ${res.phase.title}`);
      if (onCurriculumMutated) await onCurriculumMutated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to update phase."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpsertPart = async (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    const validation = CatalogPartSchema.safeParse({
      ...newPart,
      sku: newPart.sku.trim(),
      name: newPart.name.trim(),
      notes: newPart.notes.trim(),
    });
    if (!validation.success) {
      const issue = validation.error.issues[0];
      setErrorMsg(`Part error (${issue.path.join(".")}): ${issue.message}`);
      return;
    }

    setSaving(true);
    try {
      const res = await manageApi.upsertPart(validation.data.sku, validation.data);
      setParts((prev) => {
        const exists = prev.some((p) => p.sku === res.part.sku);
        const next = exists
          ? prev.map((p) => (p.sku === res.part.sku ? res.part : p))
          : [...prev, res.part];
        return next.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
      });
      setNewPart({ sku: "", name: "", category: "sensor", notes: "" });
      setSuccessMsg(`Saved catalog part "${res.part.sku}" to MongoDB.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to save catalog part."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePart = async (sku: string) => {
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      await manageApi.deletePart(sku);
      setParts((prev) => prev.filter((p) => p.sku !== sku));
      setSuccessMsg(`Removed catalog part "${sku}".`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to delete catalog part."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      const res = await manageApi.resetDefaults();
      setPhases(res.phases);
      setNodes(res.nodes);
      setParts(res.parts);
      if (res.nodes.length > 0) {
        const found =
          res.nodes.find((n) => n._id === selectedNodeId) ?? res.nodes[0];
        setSelectedNodeId(found._id);
        setDraftNode(structuredClone(found));
      }
      if (res.phases.length > 0) {
        const ph =
          res.phases.find((p) => p.phase === selectedPhaseNum) ?? res.phases[0];
        setDraftPhase(structuredClone(ph));
      }
      setConfirmResetDefaults(false);
      setSuccessMsg(
        `Restored default ${res.nodes.length} curriculum modules, ${res.phases.length} phases, and ${res.parts.length} parts (user progress & notes preserved).`
      );
      if (onCurriculumMutated) await onCurriculumMutated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : "Failed to restore defaults."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center font-mono text-xs text-slate-400">
        Loading MongoDB curriculum &amp; resources...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {initialView === "modules" && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Module Selector List */}
          <aside className="min-w-0 space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Layers className="h-4 w-4 text-cyan-400" />
                <span>Modules ({nodes.length})</span>
              </h2>
              <button
                type="button"
                onClick={startCreateNode}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Module</span>
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter modules or _id..."
                aria-label="Filter modules"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 sm:flex-wrap">
              <button
                type="button"
                onClick={() => setPhaseFilter("all")}
                className={`shrink-0 rounded-md px-2 py-1 font-mono text-[11px] ${
                  phaseFilter === "all"
                    ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40"
                    : "bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                All
              </button>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPhaseFilter(p)}
                  className={`shrink-0 rounded-md px-2 py-1 font-mono text-[11px] ${
                    phaseFilter === p
                      ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40"
                      : "bg-slate-950 text-slate-400 hover:text-white"
                  }`}
                >
                  P{p}
                </button>
              ))}
            </div>

            <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1 lg:max-h-[680px]">
              {filteredNodes.map((n) => {
                const selected = !isCreatingNode && selectedNodeId === n._id;
                return (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => selectNode(n)}
                    className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                      selected
                        ? "border-cyan-400/70 bg-cyan-500/15 text-white"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                      <span>
                        P{n.phase}.{n.order} · {n._id}
                      </span>
                      <span className="shrink-0 text-cyan-300">
                        {n.resources.videos.length}V / {n.resources.readings.length}R
                      </span>
                    </div>
                    <div className="mt-1 truncate font-semibold text-white">
                      {n.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Structured Module & Resource Editor */}
          <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-8">
            {!draftNode ? (
              <p className="py-12 text-center text-xs text-slate-400">
                Select a study module or create a new one.
              </p>
            ) : (
              <form onSubmit={(e) => void handleSaveNode(e)} className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] uppercase text-cyan-400">
                      {isCreatingNode ? "Creating New Module" : `Editing ${draftNode._id}`}
                    </div>
                    <h2 className="mt-0.5 truncate text-base font-bold text-white">
                      {draftNode.title || "Untitled Module"}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isCreatingNode && (
                      confirmDeleteNode ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleDeleteNode()}
                            className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNode(false)}
                            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteNode(true)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )
                    )}

                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {saving
                          ? "Saving..."
                          : isCreatingNode
                            ? "Create Module"
                            : "Save Module"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Core Fields */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {isCreatingNode && (
                    <label className="block space-y-1 text-xs sm:col-span-2">
                      <span className="font-medium text-slate-300">
                        Module ID (regex: node_p0_... through node_p7_...)
                      </span>
                      <input
                        type="text"
                        required
                        value={draftNode._id}
                        onChange={(e) =>
                          setDraftNode({ ...draftNode, _id: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                  )}

                  <label className="block space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-slate-300">Module Title</span>
                    <input
                      type="text"
                      required
                      value={draftNode.title}
                      onChange={(e) =>
                        setDraftNode({ ...draftNode, title: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs sm:col-span-2">
                    <span className="font-medium text-slate-300">Summary</span>
                    <textarea
                      rows={3}
                      required
                      value={draftNode.summary}
                      onChange={(e) =>
                        setDraftNode({ ...draftNode, summary: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-slate-300">Phase (0–7)</span>
                    <input
                      type="number"
                      min={0}
                      max={7}
                      value={draftNode.phase}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          phase: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-slate-300">Order in Phase</span>
                    <input
                      type="number"
                      min={1}
                      value={draftNode.order}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          order: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-slate-300">Estimated Hours</span>
                    <input
                      type="number"
                      min={0.5}
                      step="any"
                      value={draftNode.estimatedHours}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          estimatedHours: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-slate-300">
                      Curriculum Weight (%) &amp; XP
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0.5}
                        step="any"
                        aria-label="Curriculum Weight"
                        value={draftNode.curriculumWeight}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            curriculumWeight: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                      />
                      <input
                        type="number"
                        min={10}
                        step={10}
                        aria-label="XP Reward"
                        value={draftNode.xpReward}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            xpReward: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                  </label>
                </div>

                {/* Flags & Dream Projects */}
                <div className="flex flex-wrap gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={draftNode.requiresPhysicalHardware}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          requiresPhysicalHardware: e.target.checked,
                        })
                      }
                    />
                    <span>Requires Physical Hardware</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={draftNode.isGatekeeper}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          isGatekeeper: e.target.checked,
                        })
                      }
                    />
                    <span>Gatekeeper (85%+)</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={draftNode.isBoss}
                      onChange={(e) =>
                        setDraftNode({ ...draftNode, isBoss: e.target.checked })
                      }
                    />
                    <span>Phase Boss</span>
                  </label>
                </div>

                <div className="space-y-2 text-xs">
                  <span className="font-medium text-slate-300">
                    Unlocks Dream Projects
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DREAM_PROJECTS.map((proj) => {
                      const active = draftNode.unlocksDreamProjects.includes(proj.id);
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() =>
                            setDraftNode({
                              ...draftNode,
                              unlocksDreamProjects: active
                                ? draftNode.unlocksDreamProjects.filter(
                                    (p) => p !== proj.id
                                  )
                                : [...draftNode.unlocksDreamProjects, proj.id],
                            })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                            active
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                              : "border-slate-800 bg-slate-950 text-slate-400"
                          }`}
                        >
                          {proj.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5-Domain Weights */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      5-Domain Weights{" "}
                      <span
                        className={`ml-1 font-mono ${
                          Math.abs(weightSum - 1) <= 1e-4
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        (Sum: {weightSum.toFixed(2)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={normalizeWeights}
                      className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      Normalize to 1.0
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {DOMAIN_KEYS.map((d) => (
                      <label key={d.key} className="block space-y-1">
                        <span className="text-[11px] text-slate-400">
                          {d.label}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={1}
                          step="0.05"
                          value={draftNode.domainWeights[d.key]}
                          onChange={(e) =>
                            setDraftNode({
                              ...draftNode,
                              domainWeights: {
                                ...draftNode.domainWeights,
                                [d.key]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Videos & Readings Resources */}
                <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 font-semibold text-white">
                      <Video className="h-4 w-4 text-rose-400" />
                      <span>Video Resources ({draftNode.resources.videos.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNode({
                          ...draftNode,
                          resources: {
                            ...draftNode.resources,
                            videos: [
                              ...draftNode.resources.videos,
                              {
                                title: "New Video",
                                url: "https://www.youtube.com/",
                                tier: "essentials",
                              },
                            ],
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400"
                    >
                      <Plus className="h-3 w-3" />
                      Add Video
                    </button>
                  </div>

                  {draftNode.resources.videos.map((vid, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        aria-label={`Video ${idx + 1} title`}
                        value={vid.title}
                        onChange={(e) => {
                          const next = [...draftNode.resources.videos];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, videos: next },
                          });
                        }}
                        placeholder="Video title"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-5"
                      />
                      <input
                        type="url"
                        required
                        aria-label={`Video ${idx + 1} URL`}
                        value={vid.url}
                        onChange={(e) => {
                          const next = [...draftNode.resources.videos];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, videos: next },
                          });
                        }}
                        placeholder="https://..."
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white sm:col-span-4"
                      />
                      <select
                        aria-label={`Video ${idx + 1} tier`}
                        value={vid.tier ?? "essentials"}
                        onChange={(e) => {
                          const next = [...draftNode.resources.videos];
                          next[idx] = {
                            ...next[idx],
                            tier: e.target.value as "essentials" | "extras" | "expert",
                          };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, videos: next },
                          });
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white sm:col-span-2"
                      >
                        <option value="essentials">Essentials</option>
                        <option value="extras">Extras</option>
                        <option value="expert">Expert</option>
                      </select>
                      <div className="flex items-center gap-1.5 sm:col-span-1">
                        <input
                          type="number"
                          min={1}
                          aria-label={`Video ${idx + 1} duration`}
                          value={vid.durationMin ?? ""}
                          onChange={(e) => {
                            const next = [...draftNode.resources.videos];
                            next[idx] = {
                              ...next[idx],
                              durationMin: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            };
                            setDraftNode({
                              ...draftNode,
                              resources: { ...draftNode.resources, videos: next },
                            });
                          }}
                          placeholder="Min"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-white"
                        />
                        <button
                          type="button"
                          aria-label={`Remove video ${idx + 1}`}
                          onClick={() =>
                            setDraftNode({
                              ...draftNode,
                              resources: {
                                ...draftNode.resources,
                                videos: draftNode.resources.videos.filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <h3 className="flex items-center gap-1.5 font-semibold text-white">
                      <BookOpen className="h-4 w-4 text-cyan-400" />
                      <span>
                        Reading &amp; Datasheet Links ({draftNode.resources.readings.length})
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNode({
                          ...draftNode,
                          resources: {
                            ...draftNode.resources,
                            readings: [
                              ...draftNode.resources.readings,
                              {
                                title: "New Reference",
                                url: "https://docs.espressif.com/",
                                tier: "essentials",
                              },
                            ],
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400"
                    >
                      <Plus className="h-3 w-3" />
                      Add Reading
                    </button>
                  </div>

                  {draftNode.resources.readings.map((rd, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        aria-label={`Reading ${idx + 1} title`}
                        value={rd.title}
                        onChange={(e) => {
                          const next = [...draftNode.resources.readings];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, readings: next },
                          });
                        }}
                        placeholder="Reading title"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-5"
                      />
                      <input
                        type="url"
                        required
                        aria-label={`Reading ${idx + 1} URL`}
                        value={rd.url}
                        onChange={(e) => {
                          const next = [...draftNode.resources.readings];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, readings: next },
                          });
                        }}
                        placeholder="https://..."
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white sm:col-span-4"
                      />
                      <select
                        aria-label={`Reading ${idx + 1} tier`}
                        value={rd.tier ?? "essentials"}
                        onChange={(e) => {
                          const next = [...draftNode.resources.readings];
                          next[idx] = {
                            ...next[idx],
                            tier: e.target.value as "essentials" | "extras" | "expert",
                          };
                          setDraftNode({
                            ...draftNode,
                            resources: { ...draftNode.resources, readings: next },
                          });
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white sm:col-span-2"
                      >
                        <option value="essentials">Essentials</option>
                        <option value="extras">Extras</option>
                        <option value="expert">Expert</option>
                      </select>
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          aria-label={`Remove reading ${idx + 1}`}
                          onClick={() =>
                            setDraftNode({
                              ...draftNode,
                              resources: {
                                ...draftNode.resources,
                                readings: draftNode.resources.readings.filter(
                                  (_, i) => i !== idx
                                ),
                              },
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Virtual Lab */}
                <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs sm:grid-cols-2">
                  <div className="flex items-center gap-1.5 font-semibold text-white sm:col-span-2">
                    <Cpu className="h-4 w-4 text-indigo-400" />
                    <span>Virtual Lab Template</span>
                  </div>
                  <label className="space-y-1">
                    <span className="text-slate-400">Simulator</span>
                    <select
                      value={draftNode.resources.virtualLab.simulator}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          resources: {
                            ...draftNode.resources,
                            virtualLab: {
                              ...draftNode.resources.virtualLab,
                              simulator: e.target.value as typeof SIMULATORS[number],
                            },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    >
                      {SIMULATORS.map((sim) => (
                        <option key={sim} value={sim}>
                          {sim.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Expected Serial Output</span>
                    <input
                      type="text"
                      value={draftNode.resources.virtualLab.expectedSerialOutput ?? ""}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          resources: {
                            ...draftNode.resources,
                            virtualLab: {
                              ...draftNode.resources.virtualLab,
                              expectedSerialOutput: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-slate-400">Template URL</span>
                    <input
                      type="url"
                      required
                      value={draftNode.resources.virtualLab.templateUrl}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          resources: {
                            ...draftNode.resources,
                            virtualLab: {
                              ...draftNode.resources.virtualLab,
                              templateUrl: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                </div>

                {/* SKUs, Topics, Prerequisites, Safety Rules */}
                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-medium text-slate-300">
                      Required SKUs (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={draftNode.requiredSkus.join(", ")}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          requiredSkus: splitComma(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-slate-300">
                      Prerequisites (node IDs, comma-separated)
                    </span>
                    <input
                      type="text"
                      value={draftNode.prerequisites.join(", ")}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          prerequisites: splitComma(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-slate-300">
                      Just-in-Time C++ Topics (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={draftNode.justInTimeCppTopics.join(", ")}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          justInTimeCppTopics: splitComma(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-slate-300">
                      Safety Critical Rules (one per line)
                    </span>
                    <textarea
                      rows={2}
                      value={draftNode.safetyCriticalRules.join("\n")}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          safetyCriticalRules: splitLines(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white"
                    />
                  </label>
                </div>

                {/* Pre-Flight Safety Checks */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 font-semibold text-white">
                      <ShieldCheck className="h-4 w-4 text-amber-400" />
                      <span>
                        Pre-Flight Safety Checks ({draftNode.preFlightSafetyChecks.length})
                      </span>
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNode({
                          ...draftNode,
                          preFlightSafetyChecks: [
                            ...draftNode.preFlightSafetyChecks,
                            {
                              id: `pf_${Date.now().toString(36).slice(-4)}`,
                              label: "Verify rail polarity",
                              description: "Measure continuity and voltage before connecting load.",
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-amber-300"
                    >
                      <Plus className="h-3 w-3" />
                      Add Check
                    </button>
                  </div>
                  {draftNode.preFlightSafetyChecks.map((chk, idx) => (
                    <div
                      key={chk.id + idx}
                      className="grid gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        required
                        value={chk.label}
                        onChange={(e) => {
                          const next = [...draftNode.preFlightSafetyChecks];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setDraftNode({ ...draftNode, preFlightSafetyChecks: next });
                        }}
                        placeholder="Check label"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-4"
                      />
                      <input
                        type="text"
                        required
                        value={chk.description}
                        onChange={(e) => {
                          const next = [...draftNode.preFlightSafetyChecks];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setDraftNode({ ...draftNode, preFlightSafetyChecks: next });
                        }}
                        placeholder="Verification steps"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-7"
                      />
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftNode({
                              ...draftNode,
                              preFlightSafetyChecks:
                                draftNode.preFlightSafetyChecks.filter(
                                  (_, i) => i !== idx
                                ),
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Feynman Rubric & Tests */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                  <h3 className="font-semibold text-white">
                    Feynman Rubric &amp; Assessment Specs
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-slate-400">Feynman Prompt</span>
                      <input
                        type="text"
                        required
                        value={draftNode.feynmanRubric.prompt}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            feynmanRubric: {
                              ...draftNode.feynmanRubric,
                              prompt: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-slate-400">Reference Summary</span>
                      <textarea
                        rows={2}
                        required
                        value={draftNode.feynmanRubric.referenceSummary}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            feynmanRubric: {
                              ...draftNode.feynmanRubric,
                              referenceSummary: e.target.value,
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">
                        Key Concepts (comma-separated, min 2)
                      </span>
                      <input
                        type="text"
                        required
                        value={draftNode.feynmanRubric.keyConcepts.join(", ")}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            feynmanRubric: {
                              ...draftNode.feynmanRubric,
                              keyConcepts: splitComma(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">Passing Score (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={draftNode.feynmanRubric.passingScore}
                        onChange={(e) =>
                          setDraftNode({
                            ...draftNode,
                            feynmanRubric: {
                              ...draftNode.feynmanRubric,
                              passingScore: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-white"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="font-medium text-slate-300">
                      Test Specifications ({draftNode.tests.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftNode({
                          ...draftNode,
                          tests: [
                            ...draftNode.tests,
                            {
                              id: `${draftNode._id}_t${draftNode.tests.length + 1}`,
                              type: "concept_drill",
                              title: "Additional Verification Check",
                              prompt: "Verify behavior under edge conditions.",
                              rubric: "Accurate calculation or diagnostic trace.",
                              mistakeTags: [],
                              safetyCriticalRules: [],
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300"
                    >
                      <Plus className="h-3 w-3" />
                      Add Test Spec
                    </button>
                  </div>

                  {draftNode.tests.map((test, idx) => (
                    <div
                      key={test.id + idx}
                      className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5"
                    >
                      <div className="grid gap-2 sm:grid-cols-12">
                        <select
                          value={test.type}
                          onChange={(e) => {
                            const next = [...draftNode.tests];
                            next[idx] = {
                              ...next[idx],
                              type: e.target.value as NodeTestSpec["type"],
                            };
                            setDraftNode({ ...draftNode, tests: next });
                          }}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white sm:col-span-4"
                        >
                          {TEST_TYPES.map((tt) => (
                            <option key={tt} value={tt}>
                              {tt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={test.title}
                          onChange={(e) => {
                            const next = [...draftNode.tests];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setDraftNode({ ...draftNode, tests: next });
                          }}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-7"
                        />
                        {draftNode.tests.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftNode({
                                ...draftNode,
                                tests: draftNode.tests.filter((_, i) => i !== idx),
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 sm:col-span-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        value={test.prompt}
                        onChange={(e) => {
                          const next = [...draftNode.tests];
                          next[idx] = { ...next[idx], prompt: e.target.value };
                          setDraftNode({ ...draftNode, tests: next });
                        }}
                        placeholder="Prompt"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                      />
                    </div>
                  ))}

                  {/* Optional Custom DrillBank Override stored in MongoDB */}
                  <details className="rounded-lg border border-slate-800 bg-slate-900/40 p-3">
                    <summary className="cursor-pointer font-semibold text-cyan-300">
                      Custom Concept Drill Questions Override (
                      {draftNode.drillBank?.length ?? 0})
                    </summary>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Leave empty to use built-in curriculum drills, or add custom
                      MCQs here to override what appears in 5-Tier Testing.
                    </p>
                    <div className="mt-2.5 space-y-2.5">
                      {(draftNode.drillBank ?? []).map((dq, dIdx) => (
                        <div
                          key={`${dq.id}_${dIdx}`}
                          className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-slate-400">
                              {dq.id} · {dq.kind}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = (draftNode.drillBank ?? []).filter(
                                  (_, i) => i !== dIdx
                                );
                                setDraftNode({
                                  ...draftNode,
                                  drillBank: next.length > 0 ? next : undefined,
                                });
                              }}
                              className="text-rose-400 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={dq.prompt}
                            onChange={(e) => {
                              const next = [...(draftNode.drillBank ?? [])];
                              next[dIdx] = { ...next[dIdx], prompt: e.target.value };
                              setDraftNode({ ...draftNode, drillBank: next });
                            }}
                            placeholder="Question prompt"
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                          />
                          <div className="grid gap-1.5 sm:grid-cols-3">
                            {(dq.options ?? []).map((opt, oIdx) => (
                              <input
                                key={opt.id}
                                type="text"
                                value={opt.label}
                                onChange={(e) => {
                                  const next = [...(draftNode.drillBank ?? [])];
                                  const nextOpts = [...(next[dIdx].options ?? [])];
                                  nextOpts[oIdx] = {
                                    ...nextOpts[oIdx],
                                    label: e.target.value,
                                  };
                                  next[dIdx] = {
                                    ...next[dIdx],
                                    options: nextOpts,
                                  };
                                  setDraftNode({ ...draftNode, drillBank: next });
                                }}
                                placeholder={`Option ${opt.id}`}
                                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                              />
                            ))}
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <select
                              value={dq.expectedOptionId ?? "a"}
                              onChange={(e) => {
                                const next = [...(draftNode.drillBank ?? [])];
                                next[dIdx] = {
                                  ...next[dIdx],
                                  expectedOptionId: e.target.value,
                                };
                                setDraftNode({ ...draftNode, drillBank: next });
                              }}
                              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-white"
                            >
                              {(dq.options ?? []).map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Correct: {opt.id}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={dq.mistakeTag}
                              onChange={(e) => {
                                const next = [...(draftNode.drillBank ?? [])];
                                next[dIdx] = {
                                  ...next[dIdx],
                                  mistakeTag: e.target.value,
                                };
                                setDraftNode({ ...draftNode, drillBank: next });
                              }}
                              placeholder="mistake_tag"
                              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-amber-200"
                            />
                            <input
                              type="text"
                              value={dq.explanation}
                              onChange={(e) => {
                                const next = [...(draftNode.drillBank ?? [])];
                                next[dIdx] = {
                                  ...next[dIdx],
                                  explanation: e.target.value,
                                };
                                setDraftNode({ ...draftNode, drillBank: next });
                              }}
                              placeholder="Explanation"
                              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300"
                            />
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          const existing = draftNode.drillBank ?? [];
                          const customQ: DrillQuestion = {
                            id: `${draftNode._id}_custom_${existing.length + 1}`,
                            kind: "mcq",
                            prompt: "Custom bench verification question?",
                            options: [
                              { id: "a", label: "Correct engineering answer" },
                              { id: "b", label: "Distractor 1" },
                              { id: "c", label: "Distractor 2" },
                            ],
                            expectedOptionId: "a",
                            mistakeTag: `${draftNode._id}_concept_gap`,
                            explanation: "Verified custom explanation stored in MongoDB.",
                          };
                          setDraftNode({
                            ...draftNode,
                            drillBank: [...existing, customQ],
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                      >
                        <Plus className="h-3 w-3" />
                        Add Custom MCQ Drill
                      </button>
                    </div>
                  </details>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {initialView === "catalog" && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Phase Definitions Editor */}
            <section className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Wrench className="h-4 w-4 text-cyan-400" />
                  <span>Phases 0–7 Metadata ({phases.length})</span>
                </h2>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
                {phases.map((p) => (
                  <button
                    key={p.phase}
                    type="button"
                    onClick={() => {
                      setSelectedPhaseNum(p.phase);
                      setDraftPhase(structuredClone(p));
                    }}
                    className={`shrink-0 rounded-lg px-3 py-1.5 font-mono text-xs ${
                      selectedPhaseNum === p.phase
                        ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50"
                        : "bg-slate-950 text-slate-400 hover:text-white"
                    }`}
                  >
                    Phase {p.phase}
                  </button>
                ))}
              </div>

              {draftPhase && (
                <form onSubmit={(e) => void handleSavePhase(e)} className="space-y-3 text-xs">
                  <label className="block space-y-1">
                    <span className="text-slate-300">Phase Title</span>
                    <input
                      type="text"
                      required
                      value={draftPhase.title}
                      onChange={(e) =>
                        setDraftPhase({ ...draftPhase, title: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Subtitle</span>
                    <input
                      type="text"
                      required
                      value={draftPhase.subtitle}
                      onChange={(e) =>
                        setDraftPhase({ ...draftPhase, subtitle: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Phase Goal</span>
                    <textarea
                      rows={2}
                      required
                      value={draftPhase.goal}
                      onChange={(e) =>
                        setDraftPhase({ ...draftPhase, goal: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-slate-300">Target Hours</span>
                      <input
                        type="text"
                        required
                        value={draftPhase.targetHoursRange}
                        onChange={(e) =>
                          setDraftPhase({
                            ...draftPhase,
                            targetHoursRange: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-slate-300">Hardware Mode Label</span>
                      <input
                        type="text"
                        required
                        value={draftPhase.hardwareModeLabel}
                        onChange={(e) =>
                          setDraftPhase({
                            ...draftPhase,
                            hardwareModeLabel: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-slate-300">Unlocks Summary</span>
                    <input
                      type="text"
                      required
                      value={draftPhase.unlocksSummary}
                      onChange={(e) =>
                        setDraftPhase({
                          ...draftPhase,
                          unlocksSummary: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(draftPhase.isOptionalTrack)}
                      onChange={(e) =>
                        setDraftPhase({
                          ...draftPhase,
                          isOptionalTrack: e.target.checked,
                        })
                      }
                      className="rounded border-slate-600 accent-violet-400"
                    />
                    <span>
                      Optional Capstone Track (shows Optional badge in Skill Tree)
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Phase {draftPhase.phase}</span>
                  </button>
                </form>
              )}
            </section>

            {/* Parts Catalog CRUD */}
            <section className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Package className="h-4 w-4 text-cyan-400" />
                <span>Parts Catalog in MongoDB ({parts.length})</span>
              </h2>

              <form
                onSubmit={(e) => void handleUpsertPart(e)}
                className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs"
              >
                <div className="font-semibold text-slate-200">
                  Add or Update Catalog Part
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={newPart.sku}
                    onChange={(e) => setNewPart({ ...newPart, sku: e.target.value })}
                    placeholder="SKU (e.g. bldc_driver_20a)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                  />
                  <select
                    value={newPart.category}
                    onChange={(e) =>
                      setNewPart({
                        ...newPart,
                        category: e.target.value as PartCategory,
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                  >
                    {PART_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={newPart.name}
                  onChange={(e) => setNewPart({ ...newPart, name: e.target.value })}
                  placeholder="Part Name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
                <input
                  type="text"
                  value={newPart.notes}
                  onChange={(e) => setNewPart({ ...newPart, notes: e.target.value })}
                  placeholder="Lab usage notes"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Catalog Part</span>
                </button>
              </form>

              <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {parts.map((part) => (
                  <div
                    key={part.sku}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs sm:flex-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => setNewPart({ ...part })}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-semibold text-white">
                        {part.name}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-400">
                        {part.sku} · {part.category}
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setNewPart({ ...part })}
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-400"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${part.sku}`}
                        onClick={() => void handleDeletePart(part.sku)}
                        className="rounded-md p-1.5 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Restore Default Curriculum Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs">
            <div className="min-w-0">
              <div className="font-semibold text-amber-200">
                Restore Seeded Defaults (Non-Destructive to Progress)
              </div>
              <p className="mt-0.5 text-slate-400">
                Re-syncs the built-in 34 study modules, 8 phases, and 24 parts
                without erasing your XP, notes, inventory, or FSRS reviews.
              </p>
            </div>
            {confirmResetDefaults ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleResetDefaults()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 font-semibold text-slate-950 hover:bg-amber-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Confirm Restore Defaults</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetDefaults(false)}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetDefaults(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore Default Curriculum (Keep Progress)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
