import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Profile } from "@mechatronics/domain";
import { AppShell } from "../src/components/layout/AppShell";
import { BenchProvider } from "../src/context/BenchContext";

function makeProfile(): Profile {
  const now = new Date("2026-11-28T09:00:00Z").toISOString();
  return {
    _id: "solo_profile",
    displayName: "Owen",
    targetDreamProjects: ["pd_power_station", "drone"],
    settings: {
      preferredFramework: "esp-idf",
      hardwareAccessMode: "hybrid",
      dailyGoalMinutes: 60,
      studyWindow: { start: "12:00", end: "16:00", timezone: "Africa/Lagos" },
      hintAggressiveness: "guided",
    },
    inventory: [],
    gamification: {
      totalXp: 100,
      rank: "Breadboard Novice",
      currentStreak: 1,
      longestStreak: 1,
      streakFreezesAvailable: 1,
      lastActivityDate: "2026-11-28",
      weeklyMilestoneProgress: 1,
      badges: [],
    },
    activeFocusedSprint: null,
    masterySnapshot: {
      cmiScore: 5.0,
      currentClass: "Class I: Bench Apprentice",
      probationUntil: null,
      probationTargetClass: null,
      pillars: {
        programming: { score: 5, delta30d: 0 },
        electrical: { score: 5, delta30d: 0 },
        mechanical: { score: 5, delta30d: 0 },
      },
      foundations: {
        math: { score: 5, delta30d: 0 },
        physics: { score: 5, delta30d: 0 },
      },
      overdueReviewsCount: 0,
      lowestCompletedPhaseRetrievability: null,
      revisionGateLocked: false,
      imbalanceAlert: null,
      computedAt: now,
    },
    updatedAt: now,
  };
}

describe("Installable Standalone PWA Setup & Install Button", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("includes required PWA icons in public/ for standalone installability", () => {
    const publicDir = path.resolve(import.meta.dirname, "../public");
    for (const iconFile of [
      "favicon.svg",
      "apple-touch-icon.png",
      "pwa-192x192.png",
      "pwa-512x512.png",
      "pwa-maskable-512x512.png",
    ]) {
      const fullPath = path.join(publicDir, iconFile);
      expect(fs.existsSync(fullPath), `Missing PWA asset ${iconFile}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(200);
    }
  });

  it("surfaces the Install App action when beforeinstallprompt fires and invokes prompt()", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <BenchProvider>
          <Routes>
            <Route
              element={
                <AppShell
                  profile={makeProfile()}
                  aiStatus={null}
                  online={true}
                  pendingSyncCount={0}
                  onSyncNow={vi.fn().mockResolvedValue(undefined)}
                  onOpenTriage={vi.fn()}
                  onToggleHardwareMode={vi.fn().mockResolvedValue(undefined)}
                  onLogout={vi.fn().mockResolvedValue(undefined)}
                />
              }
            >
              <Route path="/" element={<div>Dashboard</div>} />
            </Route>
          </Routes>
        </BenchProvider>
      </MemoryRouter>
    );

    const promptSpy = vi.fn().mockResolvedValue(undefined);
    const installEvent = Object.assign(new Event("beforeinstallprompt"), {
      preventDefault: vi.fn(),
      prompt: promptSpy,
      userChoice: Promise.resolve({ outcome: "accepted" as const, platform: "web" }),
    });

    await act(async () => {
      window.dispatchEvent(installEvent);
    });

    const installButtons = await screen.findAllByRole("button", {
      name: /Install App/i,
    });
    expect(installButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(installButtons[0]);

    expect(promptSpy).toHaveBeenCalledTimes(1);
  });
});
