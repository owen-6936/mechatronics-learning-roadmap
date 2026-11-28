import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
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
  Menu,
  Monitor,
  PackageCheck,
  RefreshCw,
  Settings,
  ShieldAlert,
  Smartphone,
  Snowflake,
  Sparkles,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import type { AIStatusReport } from "../../api/client";
import { useBenchContext } from "../../context/BenchContext";
import { usePwaInstall } from "../../hooks/usePwaInstall";

interface AppShellProps {
  profile: Profile;
  aiStatus: AIStatusReport | null;
  online: boolean;
  pendingSyncCount: number;
  onSyncNow: () => Promise<void>;
  onOpenTriage: () => void;
  onToggleHardwareMode: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenCopilot?: () => void;
}

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard, end: true },
  { to: "/tree", label: "Skill Tree", shortLabel: "Tree", icon: GitBranch, end: false },
  { to: "/reviews", label: "Revision Hub", shortLabel: "Review", icon: Brain, end: false },
  { to: "/log", label: "Build Log", shortLabel: "Log", icon: BookText, end: false },
  { to: "/inventory", label: "Inventory", shortLabel: "Parts", icon: PackageCheck, end: false },
] as const;

export function AppShell({
  profile,
  aiStatus,
  online,
  pendingSyncCount,
  onSyncNow,
  onOpenTriage,
  onToggleHardwareMode,
  onLogout,
  onOpenCopilot,
}: AppShellProps) {
  const { masterySnapshot, gamification, settings } = profile;
  const isVirtualOnly = settings.hardwareAccessMode === "virtual_only";
  const { context, openCopilot } = useBenchContext();
  const location = useLocation();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showIosInstallTip, setShowIosInstallTip] = useState(false);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileSheetRef = useRef<HTMLElement>(null);
  const { canPromptInstall, isIosSafari, triggerInstall } = usePwaInstall();

  const triggerCopilot = onOpenCopilot ?? (() => openCopilot());

  // Close mobile drawer when navigating to a new route
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Sync mobile native <dialog> top-layer state (guarded for jsdom)
  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;

    if (mobileDrawerOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open || dialog.hasAttribute("open")) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [mobileDrawerOpen]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    const onClose = () => setMobileDrawerOpen(false);
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
      isActive
        ? "bg-gradient-to-r from-cyan-500/20 to-cyan-500/5 text-cyan-200 ring-1 ring-cyan-400/40 shadow-[inset_3px_0_0_0_#22d3ee]"
        : "text-slate-300 hover:bg-slate-900 hover:text-white"
    }`;

  const aiDotColor =
    aiStatus?.activeProvider === "local"
      ? "bg-emerald-400"
      : aiStatus?.activeProvider === "cloud"
        ? "bg-indigo-400"
        : "bg-amber-400";

  const aiLabel =
    aiStatus?.activeProvider === "local"
      ? aiStatus.localModel
        ? `LM Studio · ${aiStatus.localModel}`
        : "LM Studio"
      : aiStatus?.activeProvider === "cloud"
        ? aiStatus.cloudModel
          ? `Cloud · ${aiStatus.cloudModel}`
          : "Cloud AI"
        : "Local Engine";

  const renderSidebarContent = (isDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand Block */}
        <div className="flex items-center justify-between gap-2">
          <NavLink
            to="/"
            onClick={() => isDrawer && setMobileDrawerOpen(false)}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 to-indigo-500/20 text-cyan-300 ring-1 ring-cyan-400/40 shadow-[0_0_20px_-6px_rgba(34,211,238,0.65)]">
              <Cpu className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-white">
                ESP32-S3 Bench
              </div>
              <div className="truncate font-mono text-[10px] text-cyan-300/90">
                {masterySnapshot.currentClass}
              </div>
            </div>
          </NavLink>

          {isDrawer && (
            <button
              type="button"
              autoFocus
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label={isDrawer ? "Mobile drawer navigation" : "Primary"}
          className="space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => isDrawer && setMobileDrawerOpen(false)}
                className={sidebarLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.to === "/reviews" &&
                  masterySnapshot.overdueReviewsCount > 0 && (
                    <span className="rounded-full bg-rose-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-200 tabular-nums">
                      {masterySnapshot.overdueReviewsCount}
                    </span>
                  )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Bench Controls */}
      <div className="space-y-2 border-t border-slate-800/80 pt-4">
        <button
          type="button"
          onClick={() => void onToggleHardwareMode()}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
            isVirtualOnly
              ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
              : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
          }`}
          title="Toggle between Hybrid Bench Mode and No Hardware Today (Virtual Sandbox)"
        >
          <span className="flex min-w-0 items-center gap-2">
            {isVirtualOnly ? (
              <Monitor className="h-4 w-4 shrink-0" />
            ) : (
              <Wrench className="h-4 w-4 shrink-0" />
            )}
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {isVirtualOnly ? "No Hardware Today" : "Hybrid Bench"}
              </span>
              <span className="block truncate text-[10px] opacity-75">
                {isVirtualOnly ? "Virtual Sandbox" : "Physical + Virtual"}
              </span>
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isDrawer) setMobileDrawerOpen(false);
            onOpenTriage();
          }}
          className="flex w-full items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
        >
          <LifeBuoy className="h-4 w-4 shrink-0" />
          <span>Circuit Triage</span>
        </button>

        <NavLink
          to="/settings"
          onClick={() => isDrawer && setMobileDrawerOpen(false)}
          className={({ isActive }) =>
            `flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              isActive
                ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white"
            }`
          }
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Bench Settings</span>
        </NavLink>

        {(canPromptInstall || isIosSafari) && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                if (canPromptInstall) {
                  void triggerInstall();
                } else {
                  setShowIosInstallTip((v) => !v);
                }
              }}
              className="flex w-full items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>Install App</span>
            </button>
            {isIosSafari && showIosInstallTip && (
              <p className="rounded-lg border border-slate-800 bg-slate-900/90 p-2 text-[11px] leading-snug text-slate-300">
                In Safari, tap <strong>Share</strong> and choose{" "}
                <strong>Add to Home Screen</strong>.
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => void onLogout()}
          aria-label="Sign out"
          className="flex w-full items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Lock Bench</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-slate-950 bench-grid-bg text-slate-100 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Desktop Permanent Left Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-dvh lg:flex-col border-r border-slate-800/80 bg-slate-950/95 backdrop-blur-xl">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Modal Slide-Out Navigation Drawer */}
      <dialog
        ref={mobileDialogRef}
        id="mobile-nav-drawer"
        aria-label="Navigation drawer"
        onClick={(e) => {
          if (mobileSheetRef.current && !mobileSheetRef.current.contains(e.target as Node)) {
            setMobileDrawerOpen(false);
          }
        }}
        className="Drawer lg:hidden"
      >
        <div
          ref={mobileSheetRef as React.RefObject<HTMLDivElement>}
          className="Drawer-sheet border-r border-slate-800 bg-slate-950 text-slate-100 shadow-2xl"
        >
          {renderSidebarContent(true)}
        </div>
      </dialog>

      {/* Main Column */}
      <div className="flex min-w-0 min-h-dvh flex-col overflow-x-clip">
        {/* Slim Single-Row Telemetry Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
            {/* Left: Mobile Menu + Contextual Location Breadcrumb */}
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileDrawerOpen}
                aria-controls="mobile-nav-drawer"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700 hover:text-white lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
                <span className="truncate font-semibold text-white">
                  {context.pageTitle}
                </span>
                {context.nodeTitle && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">/</span>
                    <span className="hidden truncate font-medium text-cyan-300 sm:inline">
                      {context.nodeTitle}
                    </span>
                  </>
                )}
                {context.activeTab && (
                  <span className="hidden rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300 md:inline-block">
                    {context.activeTab}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Compact Telemetry Pill + Sync Status + Standout AI Copilot CTA */}
            <div className="flex shrink-0 items-center gap-2">
              <div
                className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                title="Curriculum Mastery Index & Lab Streak"
              >
                <span className="text-[11px] text-slate-400">CMI</span>
                <span className="font-semibold text-cyan-300">
                  {masterySnapshot.cmiScore.toFixed(1)}%
                </span>
                <span className="hidden text-slate-700 sm:inline">|</span>
                <span className="hidden items-center gap-1 sm:inline-flex">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  <span>{gamification.currentStreak}d</span>
                </span>
                <span className="hidden items-center gap-1 text-sky-300 md:inline-flex">
                  <Snowflake className="h-3.5 w-3.5 text-sky-400" />
                  <span>{gamification.streakFreezesAvailable}</span>
                </span>
              </div>

              <div
                className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 font-mono text-[11px] sm:inline-flex"
                title={online ? "Connected to Bench API" : "Offline Mode (IndexedDB Active)"}
              >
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

              {pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onSyncNow()}
                  aria-label={`Sync ${pendingSyncCount} queued offline events`}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1.5 font-mono text-[11px] text-cyan-200 sm:hidden"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{pendingSyncCount}</span>
                </button>
              )}

              {canPromptInstall && (
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  aria-label="Install app"
                  title="Install ESP32-S3 Bench to your device"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 lg:hidden"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span className="hidden min-[400px]:inline">Install</span>
                </button>
              )}

              <button
                type="button"
                onClick={triggerCopilot}
                aria-label="Open Context-Aware AI Copilot"
                title={`AI Copilot (${aiLabel}) — Shortcut: Ctrl+K / Cmd+K`}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/50 bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_-8px_rgba(34,211,238,0.85)] transition hover:border-cyan-300 hover:from-cyan-500/30 hover:to-indigo-500/30"
              >
                <span className={`h-2 w-2 rounded-full ${aiDotColor}`} />
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                <span className="hidden sm:inline">AI Copilot</span>
                <span className="sm:hidden">AI</span>
                <kbd className="hidden rounded border border-slate-700 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 md:inline-block">
                  ⌘K
                </kbd>
              </button>
            </div>
          </div>

          {masterySnapshot.revisionGateLocked && (
            <div className="border-t border-rose-500/30 bg-rose-950/60 px-4 py-1.5 text-xs text-rose-200">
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
            <div className="border-t border-amber-500/30 bg-amber-950/60 px-4 py-1.5 text-xs text-amber-200">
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

        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-5 lg:py-6 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-800/90 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition ${
                  isActive ? "text-cyan-300" : "text-slate-400 hover:text-slate-200"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
              {item.to === "/reviews" &&
                masterySnapshot.overdueReviewsCount > 0 && (
                  <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-rose-400" />
                )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
