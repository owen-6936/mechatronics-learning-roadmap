import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  CURRICULUM_NODES,
  PHASES,
  createInitialFsrsCard,
} from "@mechatronics/domain";
import { CompetencyRadar } from "../src/components/dashboard/CompetencyRadar";
import { LoginPage } from "../src/pages/LoginPage";
import { SkillTreePage } from "../src/pages/SkillTreePage";
import { LessonWorkspacePage } from "../src/pages/LessonWorkspacePage";
import { RevisionHubPage } from "../src/pages/RevisionHubPage";
import { EngineeringLogPage } from "../src/pages/EngineeringLogPage";
import { curriculumApi, logsApi, reviewsApi, testsApi } from "../src/api/client";

describe("Mechatronics Web UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders 5-axis CompetencyRadar with all engineering domains", () => {
    render(
      <CompetencyRadar
        data={[
          { key: "programming", label: "Programming", score: 58.2 },
          { key: "electrical", label: "Electrical", score: 44.0 },
          { key: "mechanical", label: "Mechanical", score: 21.5 },
          { key: "math", label: "Math", score: 49.0 },
          { key: "physics", label: "Physics", score: 38.4 },
        ]}
      />
    );

    expect(
      screen.getByRole("img", { name: /5-Axis Mechatronics Competency Radar/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Programming")).toBeInTheDocument();
    expect(screen.getByText("Electrical")).toBeInTheDocument();
    expect(screen.getByText("Mechanical")).toBeInTheDocument();
    expect(screen.getByText("Math")).toBeInTheDocument();
    expect(screen.getByText("Physics")).toBeInTheDocument();
  });

  it("validates empty submit and calls onLogin on LoginPage", async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockResolvedValue(undefined);
    render(<LoginPage onLogin={onLogin} />);

    await user.click(
      screen.getByRole("button", { name: /Unlock Engineering Bench/i })
    );
    expect(onLogin).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/enter your bench passcode/i);

    await user.type(screen.getByLabelText(/Bench Passcode/i), "my-secret");
    await user.click(
      screen.getByRole("button", { name: /Unlock Engineering Bench/i })
    );
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith("my-secret"));
  });

  it("renders SkillTreePage and filters by Dream Project Quest Line", async () => {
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
          status: n.requiresPhysicalHardware ? "virtual_sandbox" : "bench_ready",
          missingSkus: [],
          ownedSkus: [],
        },
        isForwardBlockedByDebtGate: false,
        inFocusedSprint: false,
      })),
      masterySnapshot: {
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
        <SkillTreePage />
      </MemoryRouter>
    );

    const droneTitle = await screen.findByText(
      /Phase 5 Boss \(Project C\): 1-Axis PID Rig/i
    );
    expect(droneTitle).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Project A: USB-C PD Power Station/i })
    );
    // Drone Boss card does not belong to pd_power_station so its link becomes dimmed (opacity-25)
    expect(droneTitle.closest("a")).toHaveClass("opacity-25");
  });

  it("toggles No Hardware Today and enforces 3-point Pre-Flight Safety Gate on MOSFET node", async () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const mosfetNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;
    const baseProgress = {
      _id: mosfetNode._id,
      status: "available" as const,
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
    };

    vi.spyOn(curriculumApi, "getNodeDetail").mockResolvedValue({
      node: mosfetNode,
      progress: baseProgress,
      liveRetrievability: 0,
      hardwareReadiness: {
        status: "bench_ready",
        missingSkus: [],
        ownedSkus: mosfetNode.requiredSkus,
      },
      prerequisiteStatuses: [],
      revisionGateLocked: false,
    });

    const preflightSpy = vi
      .spyOn(curriculumApi, "completePreFlight")
      .mockResolvedValue({
        progress: { ...baseProgress, preFlightCompleted: true },
      });

    vi.spyOn(testsApi, "getSession").mockResolvedValue({
      nodeId: mosfetNode._id,
      mode: "standard",
      seed: "std-1",
      sessionId: null,
      expiresAt: null,
      locked: false,
      retakeLock: null,
      drillQuestions: [],
      schematicAudit: {
        nodeId: mosfetNode._id,
        title: "Audit",
        instructions: "Pick faults",
        hotspots: [],
      },
      cppChallenge: null,
      virtualLab: mosfetNode.resources.virtualLab,
      feynmanRubric: {
        prompt: mosfetNode.feynmanRubric.prompt,
        passingScore: 75,
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/node/node_p1_mosfet_switching"]}>
        <Routes>
          <Route path="/node/:nodeId" element={<LessonWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    );

    const verifyBtn = await screen.findByRole("button", {
      name: /Confirm All 3 Checks/i,
    });
    expect(verifyBtn).toBeDisabled();

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(3);
    for (const box of checkboxes) {
      await user.click(box);
    }

    expect(verifyBtn).toBeEnabled();
    await user.click(verifyBtn);
    await waitFor(() =>
      expect(preflightSpy).toHaveBeenCalledWith(
        "node_p1_mosfet_switching",
        mosfetNode.preFlightSafetyChecks.map((c) => c.id)
      )
    );

    // Toggle "No Hardware Today" to enter Virtual Sandbox iframe view
    await user.click(
      screen.getByRole("button", { name: /Physical Bench Mode/i })
    );
    expect(
      screen.getByText(/Virtual Sandbox Mode \(WOKWI\)/i)
    ).toBeInTheDocument();
  });

  it("submits Feynman check inside AssessmentHub and renders RevisionHub + EngineeringLog", async () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const dmmNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_multimeter"
    )!;
    const baseProgress = {
      _id: dmmNode._id,
      status: "available" as const,
      masteryScore: 0,
      examDebugScore: 90,
      labHilScore: 70,
      earnedXp: 60,
      virtualLabCompleted: true,
      hardwareLabVerified: false,
      feynmanPassed: false,
      preFlightCompleted: false,
      retakeLock: null,
      fsrsCard: createInitialFsrsCard(now),
      notes: "",
      updatedAt: now.toISOString(),
    };

    vi.spyOn(curriculumApi, "getNodeDetail").mockResolvedValue({
      node: dmmNode,
      progress: baseProgress,
      liveRetrievability: 0.95,
      hardwareReadiness: {
        status: "virtual_sandbox",
        missingSkus: ["digital_multimeter"],
        ownedSkus: [],
      },
      prerequisiteStatuses: [],
      revisionGateLocked: false,
    });
    vi.spyOn(testsApi, "getSession").mockResolvedValue({
      nodeId: dmmNode._id,
      mode: "standard",
      seed: "s1",
      sessionId: null,
      expiresAt: null,
      locked: false,
      retakeLock: null,
      drillQuestions: [],
      schematicAudit: {
        nodeId: dmmNode._id,
        title: "Audit",
        instructions: "Audit",
        hotspots: [],
      },
      cppChallenge: null,
      virtualLab: dmmNode.resources.virtualLab,
      feynmanRubric: {
        prompt: dmmNode.feynmanRubric.prompt,
        passingScore: 75,
      },
    });
    const feynmanSpy = vi.spyOn(testsApi, "submitFeynman").mockResolvedValue({
      score: 90,
      passed: true,
      mistakeTags: [],
      progress: { ...baseProgress, feynmanPassed: true, status: "virtual_passed" },
      unlockedNodeIds: ["node_p0_schematics"],
      snapshot: {
        cmiScore: 4.5,
        currentClass: "Class I: Bench Apprentice",
        probationUntil: null,
        probationTargetClass: null,
        pillars: {
          programming: { score: 0, delta30d: 0 },
          electrical: { score: 6, delta30d: 0 },
          mechanical: { score: 0, delta30d: 0 },
        },
        foundations: {
          math: { score: 4, delta30d: 0 },
          physics: { score: 4, delta30d: 0 },
        },
        overdueReviewsCount: 0,
        lowestCompletedPhaseRetrievability: null,
        revisionGateLocked: false,
        imbalanceAlert: null,
        computedAt: now.toISOString(),
      },
      xpDelta: 45,
      feynman: {
        passed: true,
        score: 90,
        missingConcepts: [],
        followUpQuestion: "Strong first-principles explanation.",
        provider: "deterministic",
      },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/node/node_p0_multimeter"]}>
        <Routes>
          <Route path="/node/:nodeId" element={<LessonWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: /Feynman Check/i }));
    await user.type(
      screen.getByPlaceholderText(/Explain in 2–3 clear sentences/i),
      "Voltage uses high impedance in parallel while current uses a low-ohm shunt in series."
    );
    await user.click(
      screen.getByRole("button", { name: /Submit Feynman Explanation/i })
    );
    await waitFor(() => expect(feynmanSpy).toHaveBeenCalled());
    expect(await screen.findByText(/Passed \(90%\)/i)).toBeInTheDocument();

    // Render RevisionHubPage
    vi.spyOn(reviewsApi, "getQueue").mockResolvedValue({
      dueCards: [
        {
          nodeId: dmmNode._id,
          phase: 0,
          title: dmmNode.title,
          retrievability: 0.72,
          stability: 3.2,
          reps: 2,
          nextReviewAt: now.toISOString(),
          prompt: dmmNode.feynmanRubric.prompt,
          referenceSummary: dmmNode.feynmanRubric.referenceSummary,
          safetyCriticalRules: [],
        },
      ],
      shieldedCount: 0,
      sprintActive: false,
      sprintDomain: null,
      debtGate: {
        overdueReviewsCount: 1,
        revisionGateLocked: false,
        lowestCompletedPhaseRetrievability: null,
      },
    });
    vi.spyOn(reviewsApi, "getWarmup").mockResolvedValue({ items: [] });
    vi.spyOn(reviewsApi, "getMixedSignal").mockResolvedValue({
      durationMinutes: 10,
      items: [],
    });
    const rateSpy = vi.spyOn(reviewsApi, "submitReview").mockResolvedValue({
      snapshot: {} as never,
      fsrsCard: createInitialFsrsCard(now),
    });

    render(
      <MemoryRouter>
        <RevisionHubPage
          onProfileUpdated={vi.fn()}
          refreshProfile={vi.fn().mockResolvedValue(undefined)}
        />
      </MemoryRouter>
    );
    await user.click(
      await screen.findByRole("button", { name: /Reveal Reference Answer/i })
    );
    await user.click(screen.getByRole("button", { name: /3 · Good/i }));
    await waitFor(() => expect(rateSpy).toHaveBeenCalledWith(dmmNode._id, 3));

    // Render EngineeringLogPage
    vi.spyOn(logsApi, "list").mockResolvedValue({
      entries: [
        {
          _id: "log1",
          nodeId: dmmNode._id,
          title: "Initial continuity check",
          entryType: "bench_proof",
          markdown: "Zero bridges on header pins.",
          attachments: [],
          tags: ["phase_0"],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
    });
    render(
      <MemoryRouter>
        <EngineeringLogPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/Initial continuity check/i)).toBeInTheDocument();
  });
});
