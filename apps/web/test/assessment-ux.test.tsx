import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { CURRICULUM_NODES, createInitialFsrsCard } from "@mechatronics/domain";
import { LessonWorkspacePage } from "../src/pages/LessonWorkspacePage";
import { aiApi, curriculumApi, testsApi } from "../src/api/client";

describe("AssessmentHub UX, Scenario Mutation History & Interactive Rubric", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("disables submit after passing, preserves history on Mutate Scenario, and switches tabs from Rubric CTAs", async () => {
    const now = new Date("2026-11-28T12:00:00Z");
    const solderingNode = structuredClone(
      CURRICULUM_NODES.find((n) => n._id === "node_p0_soldering")!
    );

    const baseProgress = {
      _id: solderingNode._id,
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

    const storedAttempts: Array<{
      nodeId: string;
      testType: "concept_drill";
      mode: "standard";
      seed?: string;
      score: number;
      passed: boolean;
      magicSmokeTriggered: boolean;
      hintsUsed: number;
      mistakeTags: string[];
      submittedCodeOrAnswer: string;
      createdAt: string;
    }> = [];

    vi.spyOn(curriculumApi, "getNodeDetail").mockResolvedValue({
      node: solderingNode,
      progress: baseProgress,
      liveRetrievability: 0,
      hardwareReadiness: {
        status: "bench_ready",
        missingSkus: [],
        ownedSkus: solderingNode.requiredSkus,
      },
      prerequisiteStatuses: [],
      revisionGateLocked: false,
    });

    const getSessionSpy = vi
      .spyOn(testsApi, "getSession")
      .mockImplementation(async (_id, _mode = "standard", seed = "standard-v1") => ({
        nodeId: solderingNode._id,
        mode: "standard",
        seed,
        sessionId: null,
        expiresAt: null,
        locked: false,
        retakeLock: null,
        remedialDrill: null,
        drillQuestions: [
          {
            id: "q_solder_1",
            kind: "mcq",
            prompt: `Scenario (${seed}): Why does 12AWG solder ball up without flux?`,
            options: [
              { id: "a", label: "Insufficient thermal mass & oxide film" },
              { id: "b", label: "Need 480C for nickel plating" },
            ],
            mistakeTag: "thermal_mass_insufficient",
            explanation: "Flux removes oxides and a chisel tip transfers heat fast.",
          },
        ],
        schematicAudit: {
          nodeId: solderingNode._id,
          title: "Solder Joint Audit",
          instructions: "Inspect joint.",
          hotspots: [],
        },
        cppChallenge: null,
        virtualLab: solderingNode.resources.virtualLab,
        feynmanRubric: {
          prompt: solderingNode.feynmanRubric.prompt,
          passingScore: 75,
        },
      }));

    vi.spyOn(testsApi, "getAttempts").mockImplementation(async () => ({
      attempts: [...storedAttempts],
    }));

    vi.spyOn(testsApi, "submitConcept").mockImplementation(async (_id, payload) => {
      const attempt = {
        nodeId: solderingNode._id,
        testType: "concept_drill" as const,
        mode: "standard" as const,
        seed: payload.seed,
        score: 100,
        passed: true,
        magicSmokeTriggered: false,
        hintsUsed: 0,
        mistakeTags: [],
        submittedCodeOrAnswer: JSON.stringify(payload.answers),
        createdAt: new Date("2026-11-28T12:05:00Z").toISOString(),
      };
      storedAttempts.unshift(attempt);
      return {
        score: 100,
        passed: true,
        magicSmokeTriggered: false,
        mistakeTags: [],
        questionResults: [
          {
            questionId: "q_solder_1",
            correct: true,
            explanation: "Flux removes oxides and a chisel tip transfers heat fast.",
          },
        ],
        progress: { ...baseProgress, examDebugScore: 100, earnedXp: 60 },
        unlockedNodeIds: [],
        snapshot: {
          cmiScore: 1.3,
          currentClass: "Class I: Bench Apprentice",
          probationUntil: null,
          probationTargetClass: null,
          pillars: {
            programming: { score: 0, delta30d: 0 },
            electrical: { score: 1, delta30d: 0 },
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
        xpDelta: 60,
      };
    });

    vi.spyOn(aiApi, "mutateProblem").mockResolvedValue({
      scenarioPrompt: "Bench Variant: XT90 battery pack lug soldering stress test.",
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/node/node_p0_soldering"]}>
        <Routes>
          <Route path="/node/:nodeId" element={<LessonWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    );

    const optA = await screen.findByLabelText(/Insufficient thermal mass & oxide film/i);
    await user.click(optA);
    await user.click(screen.getByRole("button", { name: /Submit Concept Drill/i }));

    const lockedBtn = await screen.findByRole("button", {
      name: /Passed — Mutate Scenario to Practice Again/i,
    });
    expect(lockedBtn).toBeDisabled();
    expect(
      screen.getByText(/Flux removes oxides and a chisel tip transfers heat fast\./i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Saved Scenario & Attempt History \(1\)/i)
    ).toBeInTheDocument();

    // Mutate Scenario loads a new seed, re-enables Submit, and preserves saved attempt #1
    await user.click(screen.getByRole("button", { name: /^Mutate Scenario$/i }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Submit Concept Drill/i })
      ).toBeEnabled()
    );
    expect(getSessionSpy).toHaveBeenLastCalledWith(
      "node_p0_soldering",
      "standard",
      expect.stringMatching(/^mut-/)
    );
    expect(
      screen.getByText(/Saved Scenario & Attempt History \(1\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Bench Variant: XT90 battery pack lug/i)
    ).toBeInTheDocument();

    // Interactive Rubric CTAs jump to Feynman and Bench Proof (HIL) tabs
    await user.click(
      screen.getByRole("button", { name: /Answer Feynman Check →/i })
    );
    expect(
      await screen.findByRole("button", { name: /Submit Feynman Explanation/i })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Upload Bench Proof \(HIL\) →/i })
    );
    expect(
      await screen.findByRole("button", { name: /Submit Bench Proof \(HIL\)/i })
    ).toBeInTheDocument();
  });
});
