import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { Profile } from "@mechatronics/domain";
import {
  aiApi,
  authApi,
  profileApi,
  syncApi,
  type AIStatusReport,
} from "./api/client";
import { AiCopilotDrawer } from "./components/ai/AiCopilotDrawer";
import { AppShell } from "./components/layout/AppShell";
import { TriageAssistantModal } from "./components/triage/TriageAssistantModal";
import { BenchProvider, type TriageTargetOverride } from "./context/BenchContext";
import { flushSyncQueue, getPendingSyncCount } from "./offline/syncManager";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const SkillTreePage = lazy(() =>
  import("./pages/SkillTreePage").then((m) => ({ default: m.SkillTreePage }))
);
const LessonWorkspacePage = lazy(() =>
  import("./pages/LessonWorkspacePage").then((m) => ({
    default: m.LessonWorkspacePage,
  }))
);
const RevisionHubPage = lazy(() =>
  import("./pages/RevisionHubPage").then((m) => ({ default: m.RevisionHubPage }))
);
const EngineeringLogPage = lazy(() =>
  import("./pages/EngineeringLogPage").then((m) => ({
    default: m.EngineeringLogPage,
  }))
);
const InventoryPage = lazy(() =>
  import("./pages/InventoryPage").then((m) => ({ default: m.InventoryPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="py-16 text-center font-mono text-xs text-slate-400">
      Loading bench module...
    </div>
  );
}

export function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [aiStatus, setAiStatus] = useState<AIStatusReport | null>(null);
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [triageOpen, setTriageOpen] = useState(false);
  const [triageTarget, setTriageTarget] = useState<TriageTargetOverride>({});

  const refreshSyncCount = async () => {
    setPendingSyncCount(await getPendingSyncCount());
  };

  const handleSyncNow = async () => {
    try {
      const res = await flushSyncQueue((events) => syncApi.batch(events));
      setPendingSyncCount(res.remainingCount);
      if (res.syncedCount > 0) {
        const prof = await profileApi.getProfile();
        setProfile(prof);
      }
    } catch {
      await refreshSyncCount();
    }
  };

  const loadSession = async () => {
    try {
      await authApi.me();
      const prof = await profileApi.getProfile();
      setProfile(prof);
      aiApi.getStatus().then(setAiStatus).catch(() => {});
      await refreshSyncCount();
    } catch {
      setProfile(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => {
    void loadSession();
    const onOnline = () => {
      setOnline(true);
      void handleSyncNow();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (password: string) => {
    await authApi.login(password);
    const prof = await profileApi.getProfile();
    setProfile(prof);
    aiApi.getStatus().then(setAiStatus).catch(() => {});
    await refreshSyncCount();
  };

  const handleLogout = async () => {
    await authApi.logout();
    setProfile(null);
  };

  const refreshProfile = async () => {
    const prof = await profileApi.getProfile();
    setProfile(prof);
  };

  const handleToggleHardwareMode = async () => {
    if (!profile) return;
    const nextMode =
      profile.settings.hardwareAccessMode === "virtual_only"
        ? "hybrid"
        : "virtual_only";
    const updated = await profileApi.updateProfile({
      settings: { hardwareAccessMode: nextMode },
    });
    setProfile(updated);
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 font-mono text-sm text-cyan-300">
        Initializing ESP32-S3 Engineering Bench...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route
            path="/login"
            element={
              profile ? (
                <Navigate to="/" replace />
              ) : (
                <LoginPage onLogin={handleLogin} />
              )
            }
          />
          <Route
            element={
              profile ? (
                <BenchProvider
                  hardwareMode={profile.settings.hardwareAccessMode}
                  onOpenTriage={(target) => {
                    setTriageTarget(target ?? {});
                    setTriageOpen(true);
                  }}
                >
                  <AppShell
                    profile={profile}
                    aiStatus={aiStatus}
                    online={online}
                    pendingSyncCount={pendingSyncCount}
                    onSyncNow={handleSyncNow}
                    onOpenTriage={() => {
                      setTriageTarget({});
                      setTriageOpen(true);
                    }}
                    onToggleHardwareMode={handleToggleHardwareMode}
                    onLogout={handleLogout}
                  />
                  <AiCopilotDrawer aiStatus={aiStatus} online={online} />
                  <TriageAssistantModal
                    open={triageOpen}
                    onClose={() => setTriageOpen(false)}
                    nodeId={triageTarget.nodeId}
                    nodeTitle={triageTarget.nodeTitle}
                  />
                </BenchProvider>
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route
              path="/"
              element={
                <DashboardPage
                  profile={profile!}
                  onProfileUpdated={setProfile}
                />
              }
            />
            <Route path="/tree" element={<SkillTreePage />} />
            <Route
              path="/node/:nodeId"
              element={
                <LessonWorkspacePage
                  onProfileRefresh={refreshProfile}
                  defaultDifficultyTier={profile?.settings.defaultDifficultyTier}
                />
              }
            />
            <Route
              path="/reviews"
              element={
                <RevisionHubPage
                  onProfileUpdated={setProfile}
                  refreshProfile={refreshProfile}
                />
              }
            />
            <Route path="/log" element={<EngineeringLogPage />} />
            <Route
              path="/inventory"
              element={
                <InventoryPage
                  profile={profile!}
                  onProfileUpdated={setProfile}
                />
              }
            />
            <Route
              path="/settings"
              element={
                <SettingsPage
                  profile={profile!}
                  onProfileUpdated={setProfile}
                  onRefreshProfile={refreshProfile}
                />
              }
            />
          </Route>
          <Route
            path="*"
            element={<Navigate to={profile ? "/" : "/login"} replace />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
