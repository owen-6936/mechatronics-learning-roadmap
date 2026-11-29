import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { createInitialFsrsCard } from "@mechatronics/domain";
import { BenchProvider } from "../src/context/BenchContext";
import { RevisionHubPage } from "../src/pages/RevisionHubPage";
import { reviewsApi } from "../src/api/client";

describe("RevisionHubPage Mixed-Signal Crash Fix & Drill Persistence", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders 10-Min Mixed-Signal Sprint safely without mistakeTags and persists/syncs answers via Check Answer", async () => {
    const now = new Date("2026-11-29T10:00:00Z");
    const refreshProfile = vi.fn().mockResolvedValue(undefined);
    const onProfileUpdated = vi.fn();

    vi.spyOn(reviewsApi, "getQueue").mockResolvedValue({
      dueCards: [],
      shieldedCount: 0,
      sprintActive: false,
      sprintDomain: null,
      debtGate: {
        overdueReviewsCount: 0,
        revisionGateLocked: false,
        lowestCompletedPhaseRetrievability: null,
      },
    });

    vi.spyOn(reviewsApi, "getWarmup").mockResolvedValue({
      items: [],
    });

    vi.spyOn(reviewsApi, "getMixedSignal").mockResolvedValue({
      durationMinutes: 10,
      items: [
        {
          nodeId: "node_p0_soldering",
          phase: 0,
          title: "Soldering Mastery & Joint Inspection",
          // Deliberately omit mistakeTags to verify runtime crash immunity
          seed: "mixed-2026-11-29",
          question: {
            id: "q_ama_p0_solder_1",
            kind: "mcq",
            prompt: "What does a healthy through-hole solder joint look like?",
            options: [
              { id: "a", label: "Smooth, shiny, and slightly concave fillet" },
              { id: "b", label: "Dull, chalky ball on top of the pad" },
            ],
            expectedOptionId: "a",
            mistakeTag: "cold_solder_joint",
            explanation: "Proper wetting creates a smooth shiny concave fillet.",
          },
        },
      ],
    });

    const submitSpy = vi.spyOn(reviewsApi, "submitDrillAttempt").mockResolvedValue({
      saved: true,
      deduplicated: false,
      xpAwarded: 15,
      fsrsCard: createInitialFsrsCard(now),
      snapshot: {
        cmiScore: 1,
        currentClass: "Class I: Bench Apprentice",
        probationUntil: null,
        probationTargetClass: null,
        pillars: {
          programming: { score: 0, delta30d: 0 },
          electrical: { score: 0, delta30d: 0 },
          mechanical: { score: 0, delta30d: 0 },
        },
        foundations: {
          math: { score: 0, delta30d: 0 },
          physics: { score: 0, delta30d: 0 },
        },
        overdueReviewsCount: 0,
        lowestCompletedPhaseRetrievability: null,
        revisionGateLocked: false,
        imbalanceAlert: null,
        computedAt: now.toISOString(),
      },
      gamification: {
        totalXp: 15,
        rank: "Breadboard Novice",
        currentStreak: 1,
        longestStreak: 1,
        lastActivityDate: "2026-11-29",
        streakFreezesAvailable: 1,
        weeklyMilestoneProgress: 1,
        badges: [],
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BenchProvider>
          <RevisionHubPage
            onProfileUpdated={onProfileUpdated}
            refreshProfile={refreshProfile}
          />
        </BenchProvider>
      </MemoryRouter>
    );

    const mixedTab = await screen.findByRole("button", {
      name: /10-Min Mixed-Signal Sprint/i,
    });
    await user.click(mixedTab);

    expect(
      await screen.findByText(/What does a healthy through-hole solder joint look like\?/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByLabelText(/Smooth, shiny, and slightly concave fillet/i)
    );
    await user.click(screen.getByRole("button", { name: /Check Answer/i }));

    await waitFor(() =>
      expect(submitSpy).toHaveBeenCalledWith({
        nodeId: "node_p0_soldering",
        source: "mixed_signal",
        seed: "mixed-2026-11-29",
        questionId: "q_ama_p0_solder_1",
        correct: true,
        selectedOptionId: "a",
        mistakeTag: "cold_solder_joint",
      })
    );
    expect(refreshProfile).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/Saved & Synced \(\+15 XP · FSRS updated\)/i)
    ).toBeInTheDocument();
  });
});
