import { NavLink, Outlet } from "react-router-dom";
import type { Profile } from "@mechatronics/domain";
import {
  AlertTriangle,
  BookText,
  Brain,
  Cpu,
  Flame,
  GitBranch,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Monitor,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  Snowflake,
  Wifi,
  WifiOff,
  Wrench,
} from "lucide-react";
import type { AIStatusReport } from "../../api/client";

interface AppShellProps {
  profile: Profile;
  aiStatus: AIStatusReport | null;
  online: boolean;
  pendingSyncCount: number;
  onSyncNow: () => Promise<void>;
  onOpenTriage: () => void;
  onToggleHardwareMode: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function AppShell({
  profile,
  aiStatus,
  online,
  pendingSyncCount,
  onSyncNow,
  onOpenTriage,
  onToggleHardwareMode,
  onLogout,
}: AppShellProps) {
  const { masterySnapshot, gamification, settings } = profile;
  const isVirtualOnly = settings.hardwareAccessMode === "virtual_only";

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/40"
        : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
    }`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-400/30">
                <Cpu className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-tight text-white">
                  ESP32-S3 Mechatronics
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  {masterySnapshot.currentClass}
                </div>
              </div>
            </NavLink>

            <nav aria-label="Primary" className="flex items-center gap-1.5">
              <NavLink to="/" end className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </NavLink>
              <NavLink to="/tree" className={navLinkClass}>
                <GitBranch className="h-4 w-4" />
                <span>Skill Tree</span>
              </NavLink>
              <NavLink to="/reviews" className={navLinkClass}>
                <Brain className="h-4 w-4" />
                <span>Revision Hub</span>
                {masterySnapshot.overdueReviewsCount > 0 && (
                  <span className="rounded-full bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                    {masterySnapshot.overdueReviewsCount}
                  </span>
                )}
              </NavLink>
              <NavLink to="/log" className={navLinkClass}>
                <BookText className="h-4 w-4" />
                <span>Build Log</span>
              </NavLink>
              <NavLink to="/inventory" className={navLinkClass}>
                <PackageCheck className="h-4 w-4" />
                <span>Inventory</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs"
              title="Curriculum Mastery Index"
            >
              <span className="text-slate-400">CMI</span>
              <span className="font-semibold text-cyan-300">
                {masterySnapshot.cmiScore.toFixed(1)}%
              </span>
            </div>

            <div
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs"
              title="Daily Lab Streak & Freezes"
            >
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <span>{gamification.currentStreak}d</span>
              <span className="text-slate-600">|</span>
              <Snowflake className="h-3.5 w-3.5 text-sky-400" />
              <span>{gamification.streakFreezesAvailable}</span>
            </div>

            <button
              type="button"
              onClick={() => void onToggleHardwareMode()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                isVirtualOnly
                  ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
              title="Toggle between Hybrid Bench Mode and No Hardware Today (Virtual Sandbox)"
            >
              {isVirtualOnly ? (
                <>
                  <Monitor className="h-3.5 w-3.5" />
                  <span>No Hardware Today</span>
                </>
              ) : (
                <>
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Hybrid Bench</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenTriage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>Circuit Triage</span>
            </button>

            <div
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-300"
              title="AI Provider Status"
            >
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span>
                AI:{" "}
                {aiStatus?.activeProvider === "local"
                  ? "LM Studio"
                  : aiStatus?.activeProvider === "cloud"
                    ? "Cloud"
                    : "Deterministic"}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]">
              {online ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-rose-400" />
              )}
              <span className={online ? "text-emerald-300" : "text-rose-300"}>
                {online ? "Online" : "Offline"}
              </span>
              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onSyncNow()}
                  className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/30"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Sync {pendingSyncCount}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void onLogout()}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>

        {masterySnapshot.revisionGateLocked && (
          <div className="border-t border-rose-500/30 bg-rose-950/60 px-4 py-2 text-xs text-rose-200">
            <div className="mx-auto flex max-w-7xl items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong>Revision Debt Gate Locked (60/40 Rule):</strong>{" "}
                {masterySnapshot.overdueReviewsCount} overdue items. Clear
                overdue FSRS reviews before unlocking new forward lessons.
              </span>
            </div>
          </div>
        )}

        {masterySnapshot.probationUntil && (
          <div className="border-t border-amber-500/30 bg-amber-950/60 px-4 py-2 text-xs text-amber-200">
            <div className="mx-auto flex max-w-7xl items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <strong>Rank Probation Active:</strong> Recover CMI for{" "}
                {masterySnapshot.probationTargetClass} before{" "}
                {new Date(masterySnapshot.probationUntil).toLocaleDateString()}.
              </span>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
