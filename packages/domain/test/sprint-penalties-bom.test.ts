import { describe, expect, it } from "vitest";
import {
  CURRICULUM_NODES,
  computeFailureRollback,
  createInitialFsrsCard,
  createRetakeLock,
  evaluateMagicSmoke,
  evaluateNodeHardwareReadiness,
  filterFocusedSprintQueue,
  isRetakeLocked,
  recordRemedialDrillCompletion,
  type UserProgress,
} from "../src/index.js";

describe("Sprint Decay Shield, Penalties & BOM Matcher", () => {
  it("triggers Instant-Fail Magic Smoke (0%) on safety-critical violations", () => {
    const mosfetNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;
    const failRes = evaluateMagicSmoke(mosfetNode, ["flyback_diode_required"]);
    expect(failRes.triggered).toBe(true);
    expect(failRes.score).toBe(0);
    expect(failRes.mistakeTags).toContain("flyback_diode_required");

    const safeRes = evaluateMagicSmoke(mosfetNode, ["unrelated_minor_warning"]);
    expect(safeRes.triggered).toBe(false);
    expect(safeRes.score).toBe(100);
  });

  it("enforces 24h Retake Lock and unlocks early after 3 remedial drills", () => {
    const t0 = new Date("2026-11-26T12:00:00Z");
    let lock = createRetakeLock(["missing_volatile_keyword"], t0);
    expect(isRetakeLocked(lock, t0)).toBe(true);

    lock = recordRemedialDrillCompletion(lock, "missing_volatile_keyword", t0)!;
    expect(isRetakeLocked(lock, t0)).toBe(true);
    lock = recordRemedialDrillCompletion(lock, "missing_volatile_keyword", t0)!;
    expect(isRetakeLocked(lock, t0)).toBe(true);

    const unlocked = recordRemedialDrillCompletion(
      lock,
      "missing_volatile_keyword",
      t0
    );
    expect(unlocked).toBeNull();
    expect(isRetakeLocked(unlocked, t0)).toBe(false);

    // Or expires naturally after 24 hours
    const t25h = new Date("2026-11-27T13:00:00Z");
    expect(isRetakeLocked(createRetakeLock(["tag"], t0), t25h)).toBe(false);
  });

  it("strips 15-20% XP and deducts mastery on cumulative failure rollback", () => {
    const res = computeFailureRollback({
      examDebugScore: 80,
      earnedXp: 1000,
    });
    expect(res.nextExamDebugScore).toBe(65);
    expect(res.xpStripped).toBe(175);
    expect(res.nextEarnedXp).toBe(825);
  });

  it("applies 7-Day Focused Sprint targeting and Decay Shield (R < 0.70)", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    const pastDue = "2026-11-20T12:00:00Z";
    const progressMap = new Map<string, UserProgress>();

    // Non-sprint node (programming-heavy) due with R=0.80 -> shielded
    const p2Node = CURRICULUM_NODES.find(
      (n) => n._id === "node_p2_freertos_dualcore"
    )!;
    progressMap.set(p2Node._id, {
      _id: p2Node._id,
      status: "mastered",
      masteryScore: 85,
      examDebugScore: 90,
      labHilScore: 100,
      earnedXp: 325,
      virtualLabCompleted: true,
      hardwareLabVerified: false,
      feynmanPassed: true,
      preFlightCompleted: false,
      retakeLock: null,
      fsrsCard: {
        ...createInitialFsrsCard(now),
        reps: 2,
        state: 2,
        retrievability: 0.8,
        due: pastDue,
        nextReviewAt: pastDue,
      },
      notes: "",
      updatedAt: now.toISOString(),
    });

    // Non-sprint node due with critical decay R=0.62 -> surfaced!
    const p0Node = CURRICULUM_NODES.find((n) => n._id === "node_p0_schematics")!;
    progressMap.set(p0Node._id, {
      _id: p0Node._id,
      status: "mastered",
      masteryScore: 70,
      examDebugScore: 85,
      labHilScore: 100,
      earnedXp: 175,
      virtualLabCompleted: true,
      hardwareLabVerified: false,
      feynmanPassed: true,
      preFlightCompleted: false,
      retakeLock: null,
      fsrsCard: {
        ...createInitialFsrsCard(now),
        reps: 2,
        state: 2,
        retrievability: 0.62,
        due: pastDue,
        nextReviewAt: pastDue,
      },
      notes: "",
      updatedAt: now.toISOString(),
    });

    const sprintRes = filterFocusedSprintQueue(
      CURRICULUM_NODES,
      progressMap,
      {
        domain: "mechanical",
        startedAt: "2026-11-25T12:00:00Z",
        endsAt: "2026-12-02T12:00:00Z",
        sprintBossCompleted: false,
      },
      now
    );

    expect(sprintRes.sprintActive).toBe(true);
    expect(sprintRes.targetedNodeIds).toContain("node_p3_boss_cad_enclosure");
    expect(sprintRes.shieldedReviewNodeIds).toContain("node_p2_freertos_dualcore");
    expect(sprintRes.criticalReviewNodeIds).toContain("node_p0_schematics");
  });

  it("matches inventory against requiredSkus for Bench Ready vs Virtual Sandbox", () => {
    const mosfetNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;

    const partial = evaluateNodeHardwareReadiness(
      mosfetNode,
      [{ sku: "esp32_s3_n8r8", name: "ESP32-S3", category: "mcu", quantity: 1 }],
      "hybrid"
    );
    expect(partial.status).toBe("virtual_sandbox");
    expect(partial.missingSkus).toContain("mosfet_n_chan");

    const full = evaluateNodeHardwareReadiness(
      mosfetNode,
      mosfetNode.requiredSkus.map((sku) => ({
        sku,
        name: sku,
        category: "switching" as const,
        quantity: 1,
      })),
      "hybrid"
    );
    expect(full.status).toBe("bench_ready");
    expect(full.missingSkus).toHaveLength(0);

    const forcedVirtual = evaluateNodeHardwareReadiness(
      mosfetNode,
      mosfetNode.requiredSkus.map((sku) => ({
        sku,
        name: sku,
        category: "switching" as const,
        quantity: 1,
      })),
      "virtual_only"
    );
    expect(forcedVirtual.status).toBe("virtual_sandbox");
  });
});
