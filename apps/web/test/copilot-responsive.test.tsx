import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  CURRICULUM_NODES,
  PHASES,
  createInitialFsrsCard,
  type Profile,
} from "@mechatronics/domain";
import { AppShell } from "../src/components/layout/AppShell";
import { AiCopilotDrawer } from "../src/components/ai/AiCopilotDrawer";
import { BenchProvider } from "../src/context/BenchContext";
import { LessonWorkspacePage } from "../src/pages/LessonWorkspacePage";
import { SkillTreePage } from "../src/pages/SkillTreePage";
import { aiApi, curriculumApi, testsApi } from "../src/api/client";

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
    inventory: [
      {
        sku: "esp32_s3_devkit",
        name: "ESP32-S3 DevKit",
        category: "mcu",
        quantity: 1,
      },
    ],
    gamification: {
      totalXp: 240,
      rank: "Breadboard Novice",
      currentStreak: 4,
      longestStreak: 7,
      streakFreezesAvailable: 2,
      lastActivityDate: "2026-11-26",
      weeklyMilestoneProgress: 2,
      badges: [],
    },
    activeFocusedSprint: null,
    masterySnapshot: {
      cmiScore: 18.4,
      currentClass: "Class I: Bench Apprentice",
      probationUntil: null,
      probationTargetClass: null,
      pillars: {
        programming: { score: 22, delta30d: 4 },
        electrical: { score: 19, delta30d: 3 },
        mechanical: { score: 12, delta30d: 0 },
      },
      foundations: {
        math: { score: 20, delta30d: 2 },
        physics: { score: 17, delta30d: 1 },
      },
      overdueReviewsCount: 2,
      lowestCompletedPhaseRetrievability: 0.88,
      revisionGateLocked: false,
      imbalanceAlert: null,
      computedAt: now,
    },
    updatedAt: now,
  };
}

describe("Milestone 5: Responsive Shell & Context-Aware AI Copilot", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders redesigned shell + opens Context-Aware AI Copilot synced to active Lesson node & tab", async () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const mosfetNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;

    vi.spyOn(curriculumApi, "getNodeDetail").mockResolvedValue({
      node: mosfetNode,
      progress: {
        _id: mosfetNode._id,
        status: "available",
        masteryScore: 0,
        examDebugScore: 0,
        labHilScore: 0,
        earnedXp: 0,
        virtualLabCompleted: false,
        hardwareLabVerified: false,
        feynmanPassed: false,
        preFlightCompleted: false,
        retakeLock: null,
        fsrsCard: createInitialFsrsCard(now),
        notes: "",
        updatedAt: now.toISOString(),
      },
      liveRetrievability: 0.9,
      hardwareReadiness: {
        status: "virtual_sandbox",
        missingSkus: ["irlz44n_mosfet"],
        ownedSkus: ["esp32_s3_devkit"],
      },
      prerequisiteStatuses: [],
      revisionGateLocked: false,
    });

    vi.spyOn(testsApi, "getSession").mockResolvedValue({
      nodeId: mosfetNode._id,
      mode: "standard",
      seed: "m5-seed",
      sessionId: null,
      expiresAt: null,
      locked: false,
      retakeLock: null,
      drillQuestions: [],
      schematicAudit: {
        nodeId: mosfetNode._id,
        title: "MOSFET Schematic Audit",
        instructions: "Find the missing clamp/pulldown.",
        hotspots: [],
      },
      cppChallenge: null,
      virtualLab: mosfetNode.resources.virtualLab,
      feynmanRubric: {
        prompt: mosfetNode.feynmanRubric.prompt,
        passingScore: 75,
      },
    });

    const chatSpy = vi.spyOn(aiApi, "chat").mockResolvedValue({
      reply:
        "Start by checking whether a flyback diode clamps inductive spikes across the MOSFET drain.",
      contextSummary:
        "Phase 1 · High-Current MOSFET Switching · schematic tab",
      suggestedPrompts: ["Check my missing BOM parts for this lab"],
      provider: "local",
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/node/node_p1_mosfet_switching"]}>
        <BenchProvider hardwareMode="hybrid">
          <Routes>
            <Route
              element={
                <>
                  <AppShell
                    profile={makeProfile()}
                    aiStatus={{
                      configuredProvider: "local",
                      activeProvider: "local",
                      localReachable: true,
                      localModel: "nvidia/nemotron-3-nano-4b",
                      cloudConfigured: false,
                    }}
                    online={true}
                    pendingSyncCount={0}
                    onSyncNow={vi.fn()}
                    onOpenTriage={vi.fn()}
                    onToggleHardwareMode={vi.fn()}
                    onLogout={vi.fn()}
                  />
                  <AiCopilotDrawer
                    aiStatus={{
                      configuredProvider: "local",
                      activeProvider: "local",
                      localReachable: true,
                      localModel: "nvidia/nemotron-3-nano-4b",
                      cloudConfigured: false,
                    }}
                    online={true}
                  />
                </>
              }
            >
              <Route path="/node/:nodeId" element={<LessonWorkspacePage />} />
            </Route>
          </Routes>
        </BenchProvider>
      </MemoryRouter>
    );

    // Wait for lesson node to load & hydrate header + nav landmarks
    expect(
      await screen.findByRole("heading", { name: mosfetNode.title })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Primary" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" })
    ).toBeInTheDocument();

    // Open Context-Aware AI Copilot from header CTA
    await user.click(
      screen.getByRole("button", { name: /Open Context-Aware AI Copilot/i })
    );

    const banner = await screen.findByTestId("copilot-context-banner");
    expect(banner.textContent).toMatch(/High-Current MOSFET/i);
    expect(banner.textContent).toMatch(/schematic tab/i);

    // Click location-tailored starter prompt and confirm context metadata is sent
    await user.click(
      screen.getByRole("button", {
        name: /Audit this circuit with a Socratic hint/i,
      })
    );

    await waitFor(() =>
      expect(chatSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Audit this circuit with a Socratic hint",
          context: expect.objectContaining({
            section: "lesson",
            nodeId: "node_p1_mosfet_switching",
            activeTab: "schematic",
          }),
        })
      )
    );

    expect(
      await screen.findByText(/flyback diode clamps inductive spikes/i)
    ).toBeInTheDocument();
  });

  it("supports switching SkillTreePage between DAG Canvas and responsive Phase List view", async () => {
    const now = new Date("2026-11-26T12:00:00Z");
    vi.spyOn(curriculumApi, "getCurriculum").mockResolvedValue({
      phases: PHASES,
      nodes: CURRICULUM_NODES.map((n) => ({
        ...n,
        progress: {
          _id: n._id,
          status: n.phase === 0 ? "available" : "locked",
          masteryScore: 0,
          examDebugScore: 0,
          labHilScore: 0,
          earnedXp: 0,
          virtualLabCompleted: false,
          hardwareLabVerified: false,
          feynmanPassed: false,
          preFlightCompleted: false,
          retakeLock: null,
          fsrsCard: createInitialFsrsCard(now),
          notes: "",
          updatedAt: now.toISOString(),
        },
        liveRetrievability: 0,
        hardwareReadiness: {
          status: "virtual_sandbox",
          missingSkus: [],
          ownedSkus: [],
        },
        isForwardBlockedByDebtGate: false,
        inFocusedSprint: false,
      })),
      masterySnapshot: makeProfile().masterySnapshot,
      sprintQueue: {
        sprintActive: false,
        sprintDomain: null,
        targetedNodeIds: [],
        criticalReviewNodeIds: [],
        shieldedReviewNodeIds: [],
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <BenchProvider>
          <SkillTreePage />
        </BenchProvider>
      </MemoryRouter>
    );

    await screen.findByRole("button", { name: /Phase List/i });
    await user.click(screen.getByRole("button", { name: /Phase List/i }));

    // Phase jump chips & structured phase sections render in responsive list view
    expect(screen.getByRole("button", { name: "P0" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "P7" })).toBeInTheDocument();
    expect(
      screen.getByText(/Phase 5 Boss \(Project C\): 1-Axis PID Rig/i)
    ).toBeInTheDocument();
  });
});
