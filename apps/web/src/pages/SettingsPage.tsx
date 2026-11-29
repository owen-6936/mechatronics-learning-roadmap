import { useState, type ChangeEvent, type FormEvent } from "react";
import type {
  BenchBackup,
  DifficultyTier,
  DreamProjectId,
  HardwareAccessMode,
  HintAggressiveness,
  PreferredFramework,
  Profile,
} from "@mechatronics/domain";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Package,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Upload,
} from "lucide-react";
import { ApiError, profileApi } from "../api/client";
import { CurriculumManager } from "../components/settings/CurriculumManager";
import { useBenchContext } from "../context/BenchContext";

interface SettingsPageProps {
  profile: Profile;
  onProfileUpdated: (next: Profile) => void;
  onRefreshProfile?: () => Promise<void>;
}

type SettingsTab = "profile" | "modules" | "catalog";

const DREAM_PROJECTS: Array<{ id: DreamProjectId; label: string; scope: string }> = [
  { id: "pd_power_station", label: "Project A: 100W USB-C PD Power Station", scope: "Phases 1–3, 6" },
  { id: "ai_agent", label: "Project B: Edge-to-Cloud AI Agent", scope: "Phases 2, 4" },
  { id: "drone", label: "Project C: ESP32-S3 Quadcopter", scope: "Phases 1–6" },
  { id: "compute_pooler", label: "Project D: Compute Pooler Cluster", scope: "Phase 7" },
];

export function SettingsPage({
  profile,
  onProfileUpdated,
  onRefreshProfile,
}: SettingsPageProps) {
  const { openCopilot } = useBenchContext();
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [preferredFramework, setPreferredFramework] =
    useState<PreferredFramework>(profile.settings.preferredFramework);
  const [hardwareAccessMode, setHardwareAccessMode] =
    useState<HardwareAccessMode>(profile.settings.hardwareAccessMode);
  const [hintAggressiveness, setHintAggressiveness] =
    useState<HintAggressiveness>(profile.settings.hintAggressiveness);
  const [defaultDifficultyTier, setDefaultDifficultyTier] =
    useState<DifficultyTier>(
      profile.settings.defaultDifficultyTier ?? "amateur"
    );
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    profile.settings.dailyGoalMinutes
  );
  const [studyStart, setStudyStart] = useState(profile.settings.studyWindow.start);
  const [studyEnd, setStudyEnd] = useState(profile.settings.studyWindow.end);
  const [studyTimezone, setStudyTimezone] = useState(
    profile.settings.studyWindow.timezone
  );
  const [targetDreamProjects, setTargetDreamProjects] = useState<DreamProjectId[]>(
    profile.targetDreamProjects
  );

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetClearNotes, setResetClearNotes] = useState(false);
  const [resetClearLogs, setResetClearLogs] = useState(false);
  const [resetInventory, setResetInventory] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const toggleProject = (id: DreamProjectId) => {
    setTargetDreamProjects((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((p) => p !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    setErrorMessage(null);
    try {
      const updated = await profileApi.updateProfile({
        displayName: displayName.trim() || profile.displayName,
        targetDreamProjects,
        settings: {
          preferredFramework,
          hardwareAccessMode,
          hintAggressiveness,
          defaultDifficultyTier,
          dailyGoalMinutes: Number(dailyGoalMinutes),
          studyWindow: {
            start: studyStart,
            end: studyEnd,
            timezone: studyTimezone.trim() || "UTC",
          },
        },
      });
      onProfileUpdated(updated);
      setSaveMessage("Settings saved.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Failed to save bench settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setBackupBusy(true);
    setBackupMessage(null);
    setErrorMessage(null);
    try {
      const backup = await profileApi.exportBackup();
      const jsonStr = JSON.stringify(backup, null, 2);

      if (
        typeof URL.createObjectURL === "function" &&
        typeof document !== "undefined"
      ) {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `mechatronics-bench-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      setBackupMessage(
        `Exported ${backup.userProgress.length} progress records and ${backup.engineeringLogs.length} build logs.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Failed to export backup."
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupBusy(true);
    setBackupMessage(null);
    setErrorMessage(null);
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as BenchBackup;
      const res = await profileApi.importBackup(parsed);
      onProfileUpdated(res.profile);
      setDisplayName(res.profile.displayName);
      setPreferredFramework(res.profile.settings.preferredFramework);
      setHardwareAccessMode(res.profile.settings.hardwareAccessMode);
      setHintAggressiveness(res.profile.settings.hintAggressiveness);
      setDefaultDifficultyTier(
        res.profile.settings.defaultDifficultyTier ?? "amateur"
      );
      setDailyGoalMinutes(res.profile.settings.dailyGoalMinutes);
      setStudyStart(res.profile.settings.studyWindow.start);
      setStudyEnd(res.profile.settings.studyWindow.end);
      setStudyTimezone(res.profile.settings.studyWindow.timezone);
      setTargetDreamProjects(res.profile.targetDreamProjects);
      setBackupMessage(
        `Restored ${res.imported.progressCount} progress records and ${res.imported.logsCount} build logs.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "Invalid JSON backup file. Please export a fresh snapshot and retry."
      );
    } finally {
      setBackupBusy(false);
      e.target.value = "";
    }
  };

  const handleConfirmResetProgress = async () => {
    setResetBusy(true);
    setResetMessage(null);
    setErrorMessage(null);
    try {
      const res = await profileApi.resetProgress({
        clearNotes: resetClearNotes,
        clearBuildLogs: resetClearLogs,
        resetInventory,
      });
      onProfileUpdated(res.profile);
      await onRefreshProfile?.();
      setResetConfirmOpen(false);
      setResetClearNotes(false);
      setResetClearLogs(false);
      setResetInventory(false);
      setResetMessage(
        `Learning progress reset across ${res.nodesReset} modules.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "Failed to reset learning progress."
      );
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30">
            <Settings className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-white sm:text-lg">
              Bench Configuration &amp; Curriculum CMS
            </h1>
            <p className="text-xs text-slate-400">
              Tune study cadence, backups, and edit every MongoDB study module,
              resource link, phase, or hardware part.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            openCopilot(
              "Help me choose between ESP-IDF and PlatformIO-Arduino for my dream projects."
            )
          }
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 sm:w-auto"
        >
          <Sparkles className="h-4 w-4" />
          <span>Ask AI about settings</span>
        </button>
      </div>

      {/* Studio Tab Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "profile"}
          onClick={() => setActiveTab("profile")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "profile"
              ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
              : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Bench Profile &amp; Backups</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "modules"}
          onClick={() => setActiveTab("modules")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "modules"
              ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
              : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Study Modules &amp; Resources</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "catalog"}
          onClick={() => setActiveTab("catalog")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "catalog"
              ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
              : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>Phases &amp; Parts Catalog</span>
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {activeTab === "modules" && (
        <CurriculumManager
          key="cms-modules"
          initialView="modules"
          onCurriculumMutated={onRefreshProfile}
        />
      )}

      {activeTab === "catalog" && (
        <CurriculumManager
          key="cms-catalog"
          initialView="catalog"
          onCurriculumMutated={onRefreshProfile}
        />
      )}

      {activeTab === "profile" && (
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left: Bench Settings Form */}
        <form
          onSubmit={(e) => void handleSaveSettings(e)}
          className="min-w-0 space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 lg:col-span-7"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Profile &amp; Study Cadence
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                Daily Goal (minutes)
              </span>
              <input
                type="number"
                min={15}
                max={240}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                Preferred ESP32-S3 Framework
              </span>
              <select
                value={preferredFramework}
                onChange={(e) =>
                  setPreferredFramework(e.target.value as PreferredFramework)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="esp-idf">ESP-IDF (FreeRTOS / Production)</option>
                <option value="platformio-arduino">PlatformIO + Arduino</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                Hardware Access Mode
              </span>
              <select
                value={hardwareAccessMode}
                onChange={(e) =>
                  setHardwareAccessMode(e.target.value as HardwareAccessMode)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="hybrid">Hybrid Bench (Physical + Virtual)</option>
                <option value="virtual_only">
                  No Hardware Today (Virtual Sandbox)
                </option>
                <option value="bench_full">Full Physical Bench Ready</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                AI Hint Aggressiveness
              </span>
              <select
                value={hintAggressiveness}
                onChange={(e) =>
                  setHintAggressiveness(e.target.value as HintAggressiveness)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="socratic">Socratic (Questions First)</option>
                <option value="guided">Guided (Step-by-Step Hints)</option>
                <option value="minimal">Minimal (Exam Strict)</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                Default Assessment Difficulty Tier
              </span>
              <select
                aria-label="Default Assessment Difficulty Tier"
                value={defaultDifficultyTier}
                onChange={(e) =>
                  setDefaultDifficultyTier(e.target.value as DifficultyTier)
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="amateur">Amateur — Essentials &amp; Guided</option>
                <option value="pro">Pro — Bench Builder (+25% XP)</option>
                <option value="expert">Expert — Senior / Edge Cases (+50% XP)</option>
              </select>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Timezone</span>
              <input
                type="text"
                value={studyTimezone}
                onChange={(e) => setStudyTimezone(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Study Window Start</span>
              <input
                type="time"
                value={studyStart}
                onChange={(e) => setStudyStart(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Study Window End</span>
              <input
                type="time"
                value={studyEnd}
                onChange={(e) => setStudyEnd(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-300">
              Active Dream Project Quests
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {DREAM_PROJECTS.map((proj) => {
                const selected = targetDreamProjects.includes(proj.id);
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => toggleProject(proj.id)}
                    className={`rounded-xl border p-3 text-left text-xs transition ${
                      selected
                        ? "border-cyan-400/70 bg-cyan-500/15 text-white"
                        : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="font-semibold">{proj.label}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {proj.scope}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            {saveMessage ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {saveMessage}
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                Changes recompute CMI &amp; hardware readiness immediately.
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Saving..." : "Save Settings"}</span>
            </button>
          </div>
        </form>

        {/* Right: JSON Backup & Danger Zone */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              JSON Bench Backup &amp; Restore
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              Export a single portable JSON snapshot containing your profile,
              BOM inventory, all curriculum module &amp; resource edits, node
              progress, personal notes, FSRS cards, and Build Log entries.
            </p>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void handleExportBackup()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>Download JSON Backup</span>
              </button>

              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-500">
                <Upload className="h-4 w-4 text-emerald-400" />
                <span>Restore from JSON Backup</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportBackup(e)}
                  disabled={backupBusy}
                  className="visually-hidden"
                />
              </label>
            </div>

            {backupMessage && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                {backupMessage}
              </div>
            )}
          </section>

          <section className="space-y-3 rounded-2xl border border-rose-500/40 bg-rose-950/20 p-4 sm:p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-rose-300">
              <AlertTriangle className="h-4 w-4" />
              <span>Danger Zone: Reset My Learning Progress</span>
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              Restart your curriculum progress from 0 XP &amp; initial Skill Tree
              nodes. Curriculum edits stay intact, and notes/logs are preserved
              unless you check them below.
            </p>

            {resetMessage && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                {resetMessage}
              </div>
            )}

            {!resetConfirmOpen ? (
              <button
                type="button"
                onClick={() => {
                  setResetConfirmOpen(true);
                  setResetMessage(null);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset Learning Progress...</span>
              </button>
            ) : (
              <div className="space-y-3 rounded-xl border border-rose-500/50 bg-slate-950/80 p-3.5 text-xs">
                <div className="font-semibold text-rose-200">
                  Confirm full progress reset?
                </div>
                <div className="space-y-2 text-slate-300">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={resetClearNotes}
                      onChange={(e) => setResetClearNotes(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-900"
                    />
                    <span>Also clear personal module notes</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={resetClearLogs}
                      onChange={(e) => setResetClearLogs(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-900"
                    />
                    <span>Also delete Engineering Build Logs</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={resetInventory}
                      onChange={(e) => setResetInventory(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-900"
                    />
                    <span>Also reset BOM Inventory to starter kit</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={() => void handleConfirmResetProgress()}
                    className="flex-1 rounded-lg bg-rose-600 px-3 py-2 font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                  >
                    {resetBusy ? "Resetting..." : "Confirm Reset Progress"}
                  </button>
                  <button
                    type="button"
                    disabled={resetBusy}
                    onClick={() => setResetConfirmOpen(false)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
      )}
    </div>
  );
}
