import { describe, expect, it } from "vitest";
import {
  CURRICULUM_NODES,
  applyFsrsReview,
  computeLabHilScore,
  computeMasterySnapshot,
  computeNodeScore,
  createInitialFsrsCard,
  evaluateClassAndProbation,
  resolveClassForCmi,
  resolveRankForXp,
  type Profile,
  type UserProgress,
} from "../src/index.js";

function makeBaseProfile(): Pick<Profile, "masterySnapshot"> {
  return {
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
      computedAt: "2026-11-26T12:00:00Z",
    },
  };
}

describe("Mastery CMI, 70/100 Lab/HIL, Class Probation & 5-Pillar Engine", () => {
  it("computes 70/100 virtual vs HIL lab score on hardware-required nodes and 100 on virtual-only", () => {
    const hwNode = CURRICULUM_NODES.find((n) => n.requiresPhysicalHardware)!;
    const swNode = CURRICULUM_NODES.find((n) => !n.requiresPhysicalHardware)!;

    expect(
      computeLabHilScore(hwNode, {
        virtualLabCompleted: true,
        hardwareLabVerified: false,
      })
    ).toBe(70);

    expect(
      computeLabHilScore(hwNode, {
        virtualLabCompleted: true,
        hardwareLabVerified: true,
      })
    ).toBe(100);

    expect(
      computeLabHilScore(swNode, {
        virtualLabCompleted: true,
        hardwareLabVerified: false,
      })
    ).toBe(100);
  });

  it("applies S_i = 0.35*Exam + 0.35*Lab + 0.30*FSRS accurately", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const node = CURRICULUM_NODES.find((n) => n._id === "node_p0_schematics")!;
    const card = applyFsrsReview(createInitialFsrsCard(now), 4, now).nextCard;

    const progress: UserProgress = {
      _id: node._id,
      status: "mastered",
      masteryScore: 0,
      examDebugScore: 90,
      labHilScore: 100,
      earnedXp: 175,
      virtualLabCompleted: true,
      hardwareLabVerified: false,
      feynmanPassed: true,
      preFlightCompleted: false,
      retakeLock: null,
      fsrsCard: card,
      notes: "",
      updatedAt: now.toISOString(),
    };

    const score = computeNodeScore(node, progress, now);
    expect(score.examDebugScore).toBe(90);
    expect(score.labHilScore).toBe(100);
    expect(score.liveFsrsRetention).toBeCloseTo(100, 0);
    expect(score.masteryScore).toBeCloseTo(96.5, 0);
  });

  it("handles Class I-VI boundaries and 7-day Probation -> recovery or demotion", () => {
    expect(resolveClassForCmi(1).className).toBe("Class I: Bench Apprentice");
    expect(resolveClassForCmi(16).className).toBe("Class II: Circuit Technician");
    expect(resolveClassForCmi(42.6).className).toBe("Class III: Embedded Engineer");
    expect(resolveClassForCmi(65).className).toBe("Class IV: Mechatronics Builder");
    expect(resolveClassForCmi(80).className).toBe("Class V: Systems Integrator");
    expect(resolveClassForCmi(95).className).toBe("Class VI: Systems Grandmaster");

    const t0 = new Date("2026-11-01T12:00:00Z");
    // Drop from Class III (floor 36) to 34 -> triggers 7-day probation
    const entered = evaluateClassAndProbation(
      "Class III: Embedded Engineer",
      null,
      null,
      34,
      t0
    );
    expect(entered.currentClass).toBe("Class III: Embedded Engineer");
    expect(entered.probationUntil).toBe("2026-11-08T12:00:00.000Z");

    // Recover within 7 days (CMI >= 36) -> clears probation
    const t3 = new Date("2026-11-04T12:00:00Z");
    const recovered = evaluateClassAndProbation(
      entered.currentClass,
      entered.probationUntil,
      entered.probationTargetClass,
      37,
      t3
    );
    expect(recovered.currentClass).toBe("Class III: Embedded Engineer");
    expect(recovered.probationUntil).toBeNull();

    // Expire after 7 days still below 36 -> demote one class
    const t8 = new Date("2026-11-09T12:00:00Z");
    const demoted = evaluateClassAndProbation(
      entered.currentClass,
      entered.probationUntil,
      entered.probationTargetClass,
      34,
      t8
    );
    expect(demoted.currentClass).toBe("Class II: Circuit Technician");
    expect(demoted.probationUntil).toBeNull();
  });

  it("computes 5-pillar weighted averages, 30d deltas, and >20pt Imbalance Alert", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const progressMap = new Map<string, UserProgress>();

    // Max out programming-heavy Phase 2 nodes while leaving mechanical Phase 3 at 0
    for (const node of CURRICULUM_NODES.filter((n) => n.phase === 2)) {
      const card = applyFsrsReview(createInitialFsrsCard(now), 4, now).nextCard;
      progressMap.set(node._id, {
        _id: node._id,
        status: "mastered",
        masteryScore: 100,
        examDebugScore: 100,
        labHilScore: 100,
        earnedXp: node.xpReward,
        virtualLabCompleted: true,
        hardwareLabVerified: true,
        feynmanPassed: true,
        preFlightCompleted: true,
        retakeLock: null,
        fsrsCard: card,
        notes: "",
        updatedAt: now.toISOString(),
      });
    }

    const { snapshot } = computeMasterySnapshot({
      nodes: CURRICULUM_NODES,
      progressMap,
      previousProfile: makeBaseProfile(),
      baseline30dDomains: { programming: 10, electrical: 2, mechanical: 0 },
      now,
    });

    expect(snapshot.pillars.programming.score).toBeGreaterThan(25);
    expect(snapshot.pillars.mechanical.score).toBeLessThan(5);
    expect(snapshot.pillars.programming.delta30d).toBeCloseTo(
      snapshot.pillars.programming.score - 10,
      1
    );
    expect(snapshot.imbalanceAlert).not.toBeNull();
    expect(snapshot.imbalanceAlert!.laggingDomain).toBe("mechanical");
    expect(snapshot.imbalanceAlert!.gapPoints).toBeGreaterThan(20);
  });

  it("maps XP to Mastery Ranks", () => {
    expect(resolveRankForXp(0)).toBe("Breadboard Novice");
    expect(resolveRankForXp(2450)).toBe("RTOS Architect");
    expect(resolveRankForXp(6500)).toBe("Systems Grandmaster");
  });
});
