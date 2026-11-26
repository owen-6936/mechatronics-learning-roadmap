import { describe, expect, it } from "vitest";
import {
  CURRICULUM_NODES,
  applyFsrsReview,
  computeLiveRetrievability,
  createInitialFsrsCard,
  evaluateRevisionDebtGate,
  type UserProgress,
} from "../src/index.js";

function makeProgress(
  nodeId: string,
  overrides: Partial<UserProgress> = {}
): UserProgress {
  const now = new Date("2026-11-01T12:00:00Z");
  return {
    _id: nodeId,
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
    ...overrides,
  };
}

describe("FSRS v6 Engine & 60/40 Revision Debt Gate", () => {
  it("creates new cards with 0 retrievability and updates stability on review", () => {
    const t0 = new Date("2026-11-01T12:00:00Z");
    const initial = createInitialFsrsCard(t0);
    expect(computeLiveRetrievability(initial, t0)).toBe(0);

    const r1 = applyFsrsReview(initial, 3, t0);
    expect(r1.nextCard.reps).toBe(1);
    expect(r1.nextCard.stability).toBeGreaterThan(0);
    expect(r1.stateAfter.retrievability).toBeGreaterThan(0.8);

    // After 10 days without review, retrievability decays
    const t10 = new Date("2026-11-11T12:00:00Z");
    const decayedR = computeLiveRetrievability(r1.nextCard, t10);
    expect(decayedR).toBeLessThan(r1.stateAfter.retrievability);
    expect(decayedR).toBeGreaterThan(0);
  });

  it("locks forward lessons when overdue items >= 15", () => {
    const t0 = new Date("2026-11-01T12:00:00Z");
    const tFuture = new Date("2026-12-15T12:00:00Z");
    const progressMap = new Map<string, UserProgress>();

    for (const node of CURRICULUM_NODES.slice(0, 15)) {
      const card = applyFsrsReview(createInitialFsrsCard(t0), 3, t0).nextCard;
      progressMap.set(
        node._id,
        makeProgress(node._id, {
          status: "in_progress",
          fsrsCard: {
            ...card,
            nextReviewAt: new Date("2026-11-05T12:00:00Z").toISOString(),
            due: new Date("2026-11-05T12:00:00Z").toISOString(),
          },
        })
      );
    }

    const gate = evaluateRevisionDebtGate(CURRICULUM_NODES, progressMap, tFuture);
    expect(gate.overdueReviewsCount).toBe(15);
    expect(gate.revisionGateLocked).toBe(true);
  });

  it("locks when a completed phase's average retrievability drops below 75%", () => {
    const t0 = new Date("2026-10-01T12:00:00Z");
    const tFar = new Date("2026-11-26T12:00:00Z");
    const progressMap = new Map<string, UserProgress>();

    const phase0Nodes = CURRICULUM_NODES.filter((n) => n.phase === 0);
    for (const node of phase0Nodes) {
      // Rated Again (1) -> low stability so after ~56 days R << 0.75
      const card = applyFsrsReview(createInitialFsrsCard(t0), 1, t0).nextCard;
      progressMap.set(
        node._id,
        makeProgress(node._id, {
          status: "mastered",
          fsrsCard: card,
        })
      );
    }

    const gate = evaluateRevisionDebtGate(CURRICULUM_NODES, progressMap, tFar);
    expect(gate.lowestCompletedPhaseRetrievability).not.toBeNull();
    expect(gate.lowestCompletedPhaseRetrievability!).toBeLessThan(0.75);
    expect(gate.revisionGateLocked).toBe(true);
  });
});
