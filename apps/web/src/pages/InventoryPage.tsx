import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  PartCategorySchema,
  evaluateNodeHardwareReadiness,
  type CatalogPart,
  type CurriculumNode,
  type InventoryItem,
  type PartCategory,
  type Profile,
} from "@mechatronics/domain";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { ApiError, curriculumApi, profileApi } from "../api/client";

interface InventoryPageProps {
  profile: Profile;
  onProfileUpdated: (next: Profile) => void;
}

const CATEGORIES: Array<"all" | CatalogPart["category"]> = [
  "all",
  ...PartCategorySchema.options,
];

export function InventoryPage({
  profile,
  onProfileUpdated,
}: InventoryPageProps) {
  const [inventory, setInventory] = useState<InventoryItem[]>(profile.inventory);
  const [catalog, setCatalog] = useState<CatalogPart[]>([]);
  const [nodes, setNodes] = useState<CurriculumNode[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | CatalogPart["category"]
  >("all");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick custom desk part form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customSku, setCustomSku] = useState("");
  const [customName, setCustomName] = useState("");
  const [customCat, setCustomCat] = useState<PartCategory>("tools");
  const [customQty, setCustomQty] = useState(1);

  const isDirty = useMemo(
    () => JSON.stringify(inventory) !== JSON.stringify(profile.inventory),
    [inventory, profile.inventory]
  );

  // Sync local draft only when clean so unsaved changes are never clobbered
  useEffect(() => {
    if (!isDirty) {
      setInventory(profile.inventory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.inventory]);

  useEffect(() => {
    let active = true;
    Promise.all([
      profileApi.getPartsCatalog(),
      curriculumApi.getCurriculum(),
    ])
      .then(([catRes, currRes]) => {
        if (!active) return;
        setCatalog(catRes.parts);
        setNodes(currRes.nodes);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : "Failed to load catalog and curriculum readiness from MongoDB."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const updateQty = (sku: string, delta: number) => {
    setSavedNotice(null);
    setInventory((prev) =>
      prev.map((item) =>
        item.sku === sku
          ? { ...item, quantity: Math.max(0, item.quantity + delta) }
          : item
      )
    );
  };

  const removeItem = (sku: string) => {
    setSavedNotice(null);
    setInventory((prev) => prev.filter((item) => item.sku !== sku));
  };

  const addCatalogPart = (part: CatalogPart) => {
    setSavedNotice(null);
    setInventory((prev) => {
      const existing = prev.find((i) => i.sku === part.sku);
      if (existing) {
        return prev.map((i) =>
          i.sku === part.sku ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          sku: part.sku,
          name: part.name,
          category: part.category,
          quantity: 1,
          notes: part.notes,
        },
      ];
    });
  };

  const handleAddCustomPart = (e: FormEvent) => {
    e.preventDefault();
    const sku = customSku.trim();
    const name = customName.trim();
    if (!sku || !name) return;
    setSavedNotice(null);
    setInventory((prev) => {
      const existing = prev.find((i) => i.sku === sku);
      if (existing) {
        return prev.map((i) =>
          i.sku === sku
            ? { ...i, name, category: customCat, quantity: i.quantity + customQty }
            : i
        );
      }
      return [
        ...prev,
        {
          sku,
          name,
          category: customCat,
          quantity: Math.max(1, customQty),
        },
      ];
    });
    setCustomSku("");
    setCustomName("");
    setCustomQty(1);
    setShowCustomForm(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const res = await profileApi.updateInventory(inventory);
      const updatedProfile = res.profile ?? (await profileApi.getProfile());
      setInventory(updatedProfile.inventory);
      onProfileUpdated(updatedProfile);
      setSavedNotice("Desk BOM saved to MongoDB & Skill Tree readiness updated.");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : "Failed to save Desk BOM to MongoDB. Please retry."
      );
    } finally {
      setSaving(false);
    }
  };

  const readinessPreview = nodes.map((node) => ({
    node,
    readiness: evaluateNodeHardwareReadiness(
      node,
      inventory,
      profile.settings.hardwareAccessMode
    ),
  }));
  const benchReadyCount = readinessPreview.filter(
    (r) => r.readiness.status === "bench_ready"
  ).length;

  const filteredCatalog = catalog.filter(
    (p) => categoryFilter === "all" || p.category === categoryFilter
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-white sm:text-xl">
            Hardware Inventory &amp; BOM Matcher
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Log components on your desk. Labs automatically switch between{" "}
            <strong className="text-emerald-300">Bench Ready</strong> and{" "}
            <strong className="text-indigo-300">Virtual Sandbox</strong>.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3">
          {isDirty && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
              <AlertTriangle className="h-3 w-3" />
              Unsaved changes
            </span>
          )}
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300">
            Bench Ready:{" "}
            <span className="font-bold text-emerald-400">
              {benchReadyCount}/{nodes.length}
            </span>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:w-auto ${
              isDirty
                ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                : "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
            } disabled:opacity-60`}
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save BOM"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Owned Parts */}
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Package className="h-4 w-4 text-cyan-400" />
              Your Desk Inventory ({inventory.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Custom Part
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleAddCustomPart}
              className="mb-4 space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={customSku}
                  onChange={(e) => setCustomSku(e.target.value)}
                  placeholder="SKU (e.g. logic_analyzer)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                />
                <select
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value as PartCategory)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                >
                  {PartCategorySchema.options.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Part Name"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white sm:col-span-3"
                />
                <input
                  type="number"
                  min={1}
                  value={customQty}
                  onChange={(e) => setCustomQty(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Add to Desk List (Remember to Save BOM)
              </button>
            </form>
          )}

          {inventory.length === 0 ? (
            <p className="text-xs text-slate-400">
              No parts logged yet. Add components from the curriculum catalog on
              the right.
            </p>
          ) : (
            <div className="space-y-2.5">
              {inventory.map((item) => (
                <div
                  key={item.sku}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 sm:flex-nowrap sm:px-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white">
                      {item.name}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {item.sku} · {item.category}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQty(item.sku, -1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs text-white tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQty(item.sku, 1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.sku)}
                      className="ml-0.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Curriculum Parts Catalog */}
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-6">
          <h2 className="mb-3 text-base font-semibold text-white">
            Curriculum BOM Catalog
          </h2>
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium uppercase ${
                  categoryFilter === cat
                    ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40"
                    : "bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {filteredCatalog.map((part) => (
              <div
                key={part.sku}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 sm:px-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-100">
                    {part.name}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {part.notes}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => addCatalogPart(part)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live BOM Readiness Matrix */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-white">
          Lab Readiness Preview
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {readinessPreview
            .filter((r) => r.node.requiresPhysicalHardware)
            .map(({ node, readiness }) => (
              <div
                key={node._id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-slate-400">
                    Phase {node.phase}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      readiness.status === "bench_ready"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-indigo-500/15 text-indigo-300"
                    }`}
                  >
                    {readiness.status === "bench_ready"
                      ? "Bench Ready"
                      : "Virtual Sandbox"}
                  </span>
                </div>
                <div className="mt-1 font-semibold text-slate-100">
                  {node.title}
                </div>
                {readiness.missingSkus.length > 0 && (
                  <div className="mt-1.5 break-words font-mono text-[11px] text-amber-300">
                    Missing: {readiness.missingSkus.join(", ")}
                  </div>
                )}
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
