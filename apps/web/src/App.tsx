import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { Profile } from "@mechatronics/domain";
import { authApi, profileApi } from "./api/client";
import { AppShell } from "./components/layout/AppShell";
import { DashboardPage } from "./pages/DashboardPage";
import { EngineeringLogPage } from "./pages/EngineeringLogPage";
import { InventoryPage } from "./pages/InventoryPage";
import { LessonWorkspacePage } from "./pages/LessonWorkspacePage";
import { LoginPage } from "./pages/LoginPage";
import { RevisionHubPage } from "./pages/RevisionHubPage";
import { SkillTreePage } from "./pages/SkillTreePage";

export function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const loadSession = async () => {
    try {
      await authApi.me();
      const prof = await profileApi.getProfile();
      setProfile(prof);
    } catch {
      setProfile(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => {
    void loadSession();
  }, []);

  const handleLogin = async (password: string) => {
    await authApi.login(password);
    const prof = await profileApi.getProfile();
    setProfile(prof);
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
              <AppShell
                profile={profile}
                onToggleHardwareMode={handleToggleHardwareMode}
                onLogout={handleLogout}
              />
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
            element={<LessonWorkspacePage onProfileRefresh={refreshProfile} />}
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
        </Route>
        <Route path="*" element={<Navigate to={profile ? "/" : "/login"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
