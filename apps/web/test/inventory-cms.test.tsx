import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  CURRICULUM_NODES,
  PHASES,
  STARTER_PARTS_CATALOG,
  type Profile,
} from "@mechatronics/domain";
import {
  ApiError,
  curriculumApi,
  manageApi,
  profileApi,
} from "../src/api/client";
import { BenchProvider } from "../src/context/BenchContext";
import { InventoryPage } from "../src/pages/InventoryPage";
import { SettingsPage } from "../src/pages/SettingsPage";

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
    inventory: [
      {
        sku: "esp32_s3_n8r8",
        name: "ESP32-S3 Dev Board (N8R8)",
        category: "mcu",
        quantity: 1,
      },
    ],
    gamification: {
      totalXp: 250,
      rank: "Breadboard Novice",
      currentStreak: 3,
      longestStreak: 5,
      streakFreezesAvailable: 1,
      lastActivityDate: "2026-11-28",
      weeklyMilestoneProgress: 1,
      badges: [],
    },
    activeFocusedSprint: null,
    masterySnapshot: {
      cmiScore: 10.5,
      currentClass: "Class I: Bench Apprentice",
      probationUntil: null,
      probationTargetClass: null,
      pillars: {
        programming: { score: 12, delta30d: 1 },
        electrical: { score: 10, delta30d: 1 },
        mechanical: { score: 8, delta30d: 0 },
      },
      foundations: {
        math: { score: 9, delta30d: 0 },
        physics: { score: 11, delta30d: 0 },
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

describe("Milestone 8: Inventory Persistence & Curriculum CMS UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows unsaved changes on Inventory edit, saves BOM to profile, and surfaces errors visibly", async () => {
    const initial = makeProfile();
    const updatedProfile: Profile = {
      ...initial,
      inventory: [
        { ...initial.inventory[0], quantity: 2 },
      ],
    };

    vi.spyOn(profileApi, "getPartsCatalog").mockResolvedValue({
      parts: STARTER_PARTS_CATALOG,
    });
    vi.spyOn(curriculumApi, "getCurriculum").mockResolvedValue({
      phases: PHASES,
      nodes: CURRICULUM_NODES.map((n) => ({
        ...n,
        progress: null,
        liveRetrievability: 0,
        hardwareReadiness: {
          status: "virtual_sandbox",
          ownedSkus: ["esp32_s3_n8r8"],
          missingSkus: [],
          reason: "test",
        },
        isForwardBlockedByDebtGate: false,
        inFocusedSprint: false,
      })),
      masterySnapshot: initial.masterySnapshot,
      sprintQueue: {
        sprintActive: false,
        sprintDomain: null,
        targetedNodeIds: [],
        criticalReviewNodeIds: [],
        shieldedReviewNodeIds: [],
      },
    });

    const updateInvSpy = vi
      .spyOn(profileApi, "updateInventory")
      .mockRejectedValueOnce(new ApiError(500, "MongoDB write rejected"))
      .mockResolvedValueOnce({
        inventory: updatedProfile.inventory,
        readinessSummary: [],
        profile: updatedProfile,
      });

    const onProfileUpdated = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <InventoryPage
          profile={initial}
          onProfileUpdated={onProfileUpdated}
        />
      </MemoryRouter>
    );

    await screen.findByText(/ESP32-S3 Dev Board \(N8R8\)/i);
    await user.click(
      screen.getByRole("button", { name: /Increase ESP32-S3 Dev Board \(N8R8\)/i })
    );

    expect(screen.getByText(/Unsaved changes/i)).toBeInTheDocument();

    // First save rejects -> visible alert banner!
    await user.click(screen.getByRole("button", { name: /Save BOM/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /MongoDB write rejected/i
    );

    // Second save succeeds -> calls onProfileUpdated with canonical profile
    await user.click(screen.getByRole("button", { name: /Save BOM/i }));
    await waitFor(() =>
      expect(onProfileUpdated).toHaveBeenCalledWith(updatedProfile)
    );
    expect(updateInvSpy).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByText(/Desk BOM saved to MongoDB/i)
    ).toBeInTheDocument();
  });

  it("edits a study module title and adds a video resource in Settings -> Curriculum CMS", async () => {
    const initial = makeProfile();
    const firstNode = structuredClone(CURRICULUM_NODES[0]);
    vi.spyOn(manageApi, "getAll").mockResolvedValue({
      phases: PHASES,
      nodes: [firstNode],
      parts: STARTER_PARTS_CATALOG.slice(0, 3),
    });

    const updateNodeSpy = vi
      .spyOn(manageApi, "updateNode")
      .mockImplementation(async (_id, node) => ({
        node,
        masterySnapshot: initial.masterySnapshot,
      }));

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BenchProvider>
          <SettingsPage profile={initial} onProfileUpdated={vi.fn()} />
        </BenchProvider>
      </MemoryRouter>
    );

    await user.click(
      screen.getByRole("tab", { name: /Study Modules & Resources/i })
    );

    const titleInput = await screen.findByLabelText(/Module Title/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Ohm's Law Mastered Edition");

    await user.click(screen.getByRole("button", { name: /Add Video/i }));
    await user.click(screen.getByRole("button", { name: /Save Module/i }));

    await waitFor(() => expect(updateNodeSpy).toHaveBeenCalledTimes(1));
    const savedPayload = updateNodeSpy.mock.calls[0][1];
    expect(savedPayload.title).toBe("Ohm's Law Mastered Edition");
    expect(savedPayload.resources.videos.length).toBe(
      firstNode.resources.videos.length + 1
    );
    expect(
      await screen.findByText(/Saved "Ohm's Law Mastered Edition" & resources to MongoDB\./i)
    ).toBeInTheDocument();
  });
});
