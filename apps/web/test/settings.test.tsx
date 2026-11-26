import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Profile } from "@mechatronics/domain";
import { BenchProvider } from "../src/context/BenchContext";
import { SettingsPage } from "../src/pages/SettingsPage";
import { profileApi } from "../src/api/client";

function makeProfile(): Profile {
  const now = new Date("2026-11-26T12:00:00Z").toISOString();
  return {
    _id: "solo_profile",
    displayName: "Owen",
    targetDreamProjects: ["pd_power_station", "drone"],
    settings: {
      preferredFramework: "esp-idf",
      hardwareAccessMode: "hybrid",
      dailyGoalMinutes: 60,
      studyWindow: { start: "19:00", end: "22:00", timezone: "UTC" },
      hintAggressiveness: "socratic",
    },
    inventory: [],
    gamification: {
      totalXp: 100,
      rank: "Breadboard Novice",
      currentStreak: 2,
      longestStreak: 4,
      streakFreezesAvailable: 1,
      lastActivityDate: "2026-11-26",
      weeklyMilestoneProgress: 1,
      badges: [],
    },
    activeFocusedSprint: null,
    masterySnapshot: {
      cmiScore: 5.5,
      currentClass: "Class I: Bench Apprentice",
      probationUntil: null,
      probationTargetClass: null,
      pillars: {
        programming: { score: 8, delta30d: 1 },
        electrical: { score: 6, delta30d: 1 },
        mechanical: { score: 3, delta30d: 0 },
      },
      foundations: {
        math: { score: 5, delta30d: 0 },
        physics: { score: 4, delta30d: 0 },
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

describe("Milestone 6: SettingsPage & JSON Backup Portability", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("saves updated bench preferences and triggers JSON backup export", async () => {
    const initial = makeProfile();
    const updated: Profile = {
      ...initial,
      displayName: "Owen Lab",
      settings: {
        ...initial.settings,
        dailyGoalMinutes: 90,
        preferredFramework: "platformio-arduino",
      },
    };

    const updateSpy = vi
      .spyOn(profileApi, "updateProfile")
      .mockResolvedValue(updated);
    const exportSpy = vi.spyOn(profileApi, "exportBackup").mockResolvedValue({
      schemaVersion: 1,
      exportedAt: initial.updatedAt,
      profile: updated,
      userProgress: [],
      engineeringLogs: [],
      reviewLogs: [],
    });
    const onProfileUpdated = vi.fn();

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BenchProvider>
          <SettingsPage profile={initial} onProfileUpdated={onProfileUpdated} />
        </BenchProvider>
      </MemoryRouter>
    );

    const nameInput = screen.getByLabelText(/Display Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Owen Lab");

    const goalInput = screen.getByLabelText(/Daily Goal \(minutes\)/i);
    await user.clear(goalInput);
    await user.type(goalInput, "90");

    await user.selectOptions(
      screen.getByLabelText(/Preferred ESP32-S3 Framework/i),
      "platformio-arduino"
    );

    await user.click(screen.getByRole("button", { name: /Save Settings/i }));

    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          displayName: "Owen Lab",
          settings: expect.objectContaining({
            dailyGoalMinutes: 90,
            preferredFramework: "platformio-arduino",
          }),
        })
      )
    );
    expect(onProfileUpdated).toHaveBeenCalledWith(updated);
    expect(await screen.findByText(/Settings saved\./i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Download JSON Backup/i })
    );
    await waitFor(() => expect(exportSpy).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/Exported 0 progress records and 0 build logs/i)
    ).toBeInTheDocument();
  });
});
