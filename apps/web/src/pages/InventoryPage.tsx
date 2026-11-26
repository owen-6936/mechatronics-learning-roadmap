import { useEffect, useState } from "react";
import {
  evaluateNodeHardwareReadiness,
  CURRICULUM_NODES,
  type CatalogPart,
  type InventoryItem,
  type Profile,
} from "@mechatronics/domain";
import {
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { profileApi } from "../api/client";

interface InventoryPageProps {
  profile: Profile;
  onProfileUpdated: (next: Profile) => void;
}

const CATEGORIES: Array<"all" | CatalogPart["category"]> = [
  "all",
  "mcu",
  "power",
  "switching",
  "sensor",
  "actuator",
  "audio",
  "tools",
  "mechanical",
  "linux",
];

export function InventoryPage({
  profile,
  onProfileUpdated,
}: InventoryPageProps) {
  const [inventory, setInventory] = useState<InventoryItem[]>(profile.inventory);
  const [catalog, setCatalog] = useState<CatalogPart[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | CatalogPart["category"]
  >("all");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setInventory(profile.inventory);
  }, [profile.inventory]);

  useEffect(() => {
    let active = true;
    profileApi.getPartsCatalog().then((res) => {
      if (active) setCatalog(res.parts);
    });
    return () => {
      active = false;
    };
  }, []);

  const updateQty = (sku: string, delta: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.sku === sku
          ? { ...item, quantity: Math.max(0, item.quantity + delta) }
          : item
      )
    );
  };

  const removeItem = (sku: string) => {
    setInventory((prev) => prev.filter((item) => item.sku !== sku));
  };

  const addCatalogPart = (part: CatalogPart) => {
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

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice(null);
    try {
      await profileApi.updateInventory(inventory);
      const updated = await profileApi.getProfile();
      onProfileUpdated(updated);
      setSavedNotice("Desk BOM saved & Skill Tree readiness updated.");
    } finally {
      setSaving(false);
    }
  };

  const readinessPreview = CURRICULUM_NODES.map((node) => ({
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <h1 className="text-xl font-bold text-white">
            Hardware Inventory &amp; BOM Matcher
          </h1>
          <p className="text-xs text-slate-400">
            Log components on your desk. Labs automatically switch between{" "}
            <strong className="text-emerald-300">Bench Ready</strong> and{" "}
            <strong className="text-indigo-300">Virtual Sandbox</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 font-mono text-xs text-slate-300">
            Bench Ready:{" "}
            <span className="font-bold text-emerald-400">
              {benchReadyCount}/{CURRICULUM_NODES.length}
            </span>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save BOM"}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Owned Parts */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-white">
            <Package className="h-4 w-4 text-cyan-400" />
            Your Desk Inventory ({inventory.length})
          </h2>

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
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">
                      {item.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {item.sku} · {item.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQty(item.sku, -1)}
                      className="rounded-md border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs text-white">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQty(item.sku, 1)}
                      className="rounded-md border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.sku)}
                      className="ml-1 rounded-md p-1 text-slate-500 hover:text-rose-400"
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
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-6">
          <h2 className="mb-3 text-base font-semibold text-white">
            Curriculum BOM Catalog
          </h2>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium uppercase ${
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
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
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
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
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
                  <div className="mt-1.5 font-mono text-[11px] text-amber-300">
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
