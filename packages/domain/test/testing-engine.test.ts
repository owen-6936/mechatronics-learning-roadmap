import { describe, expect, it } from "vitest";
import {
  CURRICULUM_NODES,
  computeUnlockedNodeIds,
  createInitialFsrsCard,
  evaluateNodeStatus,
  generateConceptDrill,
  getCppChallenge,
  getSchematicAuditSpec,
  gradeConceptDrill,
  gradeFeynmanDeterministic,
  gradeSchematicAudit,
  updateStreakAndGamification,
  type Gamification,
  type UserProgress,
} from "../src/index.js";

describe("Domain Testing Engine, Progression & Gamification", () => {
  it("generates seeded parameterized drills that vary by seed and grade accurately", () => {
    const ohmNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_ohms_kirchhoff"
    )!;
    const d1 = generateConceptDrill(ohmNode, "seed-alpha", "hardcore");
    const d2 = generateConceptDrill(ohmNode, "seed-beta-99", "hardcore");

    expect(d1[0].kind).toBe("numeric");
    expect(d2[0].kind).toBe("numeric");
    expect(d1[0].prompt).not.toBe(d2[0].prompt);

    const perfectAnswers = d1.map((q) =>
      q.kind === "numeric"
        ? { questionId: q.id, numericValue: q.expectedNumber }
        : { questionId: q.id, selectedOptionId: q.expectedOptionId }
    );
    const passRes = gradeConceptDrill(ohmNode, d1, perfectAnswers, "hardcore");
    expect(passRes.passed).toBe(true);
    expect(passRes.score).toBe(100);
  });

  it("triggers Instant-Fail Magic Smoke (0%) when missing flyback diode in MOSFET Schematic Audit", () => {
    const mosfetNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;
    const spec = getSchematicAuditSpec(mosfetNode);

    // Select only gate pulldown, omit flyback diode fault
    const smokeRes = gradeSchematicAudit(mosfetNode, spec, ["hs_gate_pulldown"]);
    expect(smokeRes.magicSmokeTriggered).toBe(true);
    expect(smokeRes.score).toBe(0);
    expect(smokeRes.passed).toBe(false);
    expect(smokeRes.mistakeTags).toContain("flyback_diode_required");

    // Catch all real faults cleanly
    const faultIds = spec.hotspots.filter((h) => h.isFault).map((h) => h.id);
    const passRes = gradeSchematicAudit(mosfetNode, spec, faultIds);
    expect(passRes.magicSmokeTriggered).toBe(false);
    expect(passRes.score).toBe(100);
    expect(passRes.passed).toBe(true);
  });

  it("grades Feynman explanations deterministically against rubric keyConcepts", () => {
    const dmmNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_multimeter"
    )!;

    const weak = gradeFeynmanDeterministic(
      dmmNode.feynmanRubric,
      "You touch the probes to measure stuff."
    );
    expect(weak.passed).toBe(false);
    expect(weak.missingConcepts.length).toBeGreaterThan(0);

    const strong = gradeFeynmanDeterministic(
      dmmNode.feynmanRubric,
      "A voltmeter uses high impedance in parallel so negligible current flows. An ammeter has a low resistance shunt in series, otherwise it creates a dead short. Continuity mode must be run unpowered."
    );
    expect(strong.passed).toBe(true);
    expect(strong.score).toBeGreaterThanOrEqual(75);
  });

  it("evaluates node progression (virtual_passed -> mastered) and unlocks downstream nodes", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const schematics = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_schematics"
    )!;
    const soldering = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_soldering"
    )!;
    const boss0 = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_boss_sandbox"
    )!;

    const progressMap = new Map<string, UserProgress>();
    for (const n of CURRICULUM_NODES) {
      progressMap.set(n._id, {
        _id: n._id,
        status: n.prerequisites.length === 0 ? "available" : "locked",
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
      });
    }

    const sProg = progressMap.get(soldering._id)!;
    sProg.examDebugScore = 90;
    sProg.virtualLabCompleted = true;
    sProg.status = evaluateNodeStatus(soldering, sProg);
    expect(sProg.status).toBe("virtual_passed");

    const schProg = progressMap.get(schematics._id)!;
    schProg.status = "available";
    schProg.examDebugScore = 88;
    schProg.virtualLabCompleted = true;
    schProg.feynmanPassed = true;
    schProg.status = evaluateNodeStatus(schematics, schProg);
    expect(schProg.status).toBe("mastered");

    const unlocked = computeUnlockedNodeIds(CURRICULUM_NODES, progressMap);
    expect(unlocked).toContain(boss0._id);
  });

  it("updates daily streaks, consumes Streak Freeze on 1 missed day, and awards Boss badges", () => {
    const base: Gamification = {
      totalXp: 500,
      rank: "Breadboard Novice",
      currentStreak: 3,
      longestStreak: 3,
      lastActivityDate: "2026-11-24",
      streakFreezesAvailable: 1,
      weeklyMilestoneProgress: 2,
      badges: [],
    };

    // Activity on 2026-11-26 (2 days later -> 1 missed day -> consumes 1 freeze, keeps streak!)
    const next = updateStreakAndGamification(
      base,
      "Africa/Lagos",
      300,
      "node_p0_boss_sandbox",
      new Date("2026-11-26T14:00:00Z")
    );
    expect(next.currentStreak).toBe(4);
    expect(next.streakFreezesAvailable).toBe(0);
    expect(next.rank).toBe("Circuit Tactician");
    expect(next.badges.some((b) => b.badgeId === "clean_solder_10")).toBe(true);
  });

  it("provides C++ debugging challenges for core firmware nodes", () => {
    expect(getCppChallenge("node_p2_toolchain_pointers")).not.toBeNull();
    expect(getCppChallenge("node_p5_discrete_pid_cpp")).not.toBeNull();
  });
});
