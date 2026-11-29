import type { Db } from "mongodb";
import {
  applyFsrsReview,
  computeFailureRollback,
  computeUnlockedNodeIds,
  createRetakeLock,
  evaluateNodeStatus,
  isRetakeLocked,
  updateStreakAndGamification,
  type CurriculumNode,
  type DifficultyTier,
  type MasterySnapshot,
  type TestAttempt,
  type TestType,
  type UserProgress,
} from "@mechatronics/domain";
import { getCollections } from "../db/mongo.js";
import { recomputeAndPersistSnapshot } from "./masteryService.js";

const TIER_RANK: Record<DifficultyTier, number> = {
  amateur: 1,
  pro: 2,
  expert: 3,
};

const TIER_XP_MULTIPLIER: Record<DifficultyTier, number> = {
  amateur: 1.0,
  pro: 1.25,
  expert: 1.5,
};

export interface RecordTestOutcomeInput {
  node: CurriculumNode;
  testType: TestType;
  mode: "standard" | "hardcore";
  tier?: DifficultyTier;
  seed?: string;
  score: number;
  passed: boolean;
  magicSmokeTriggered: boolean;
  hintsUsed: number;
  mistakeTags: string[];
  submittedCodeOrAnswer: string;
  aiFeedback?: string;
  updateField: "exam" | "virtual_lab" | "hil_proof" | "feynman";
  now?: Date;
}

export interface RecordTestOutcomeResult {
  attempt: TestAttempt;
  progress: UserProgress;
  unlockedNodeIds: string[];
  snapshot: MasterySnapshot;
  xpDelta: number;
}

export async function recordTestOutcome(
  db: Db,
  input: RecordTestOutcomeInput
): Promise<RecordTestOutcomeResult> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const cols = getCollections(db);

  const [profile, allNodes, allProgress] = await Promise.all([
    cols.profile.findOne({ _id: "solo_profile" }),
    cols.curriculumNodes.find({}).toArray(),
    cols.userProgress.find({}).toArray(),
  ]);

  if (!profile) {
    throw new Error("solo_profile missing");
  }

  const progressMap = new Map(allProgress.map((p) => [p._id, p]));
  const current = progressMap.get(input.node._id);
  if (!current) {
    throw new Error(`Progress not found for ${input.node._id}`);
  }

  const attempt: TestAttempt = {
    nodeId: input.node._id,
    testType: input.testType,
    mode: input.mode,
    ...(input.tier ? { tier: input.tier } : {}),
    ...(input.seed ? { seed: input.seed } : {}),
    score: input.score,
    passed: input.passed,
    magicSmokeTriggered: input.magicSmokeTriggered,
    hintsUsed: input.hintsUsed,
    mistakeTags: input.mistakeTags,
    submittedCodeOrAnswer: input.submittedCodeOrAnswer,
    ...(input.aiFeedback ? { aiFeedback: input.aiFeedback } : {}),
    createdAt: nowIso,
  };

  await cols.testAttempts.insertOne(attempt);

  const next: UserProgress = {
    ...current,
    updatedAt: nowIso,
  };

  let xpDelta = 0;

  if (input.updateField === "exam") {
    const effectiveTier: DifficultyTier = input.tier ?? "pro";
    if (input.passed) {
      const prevTier = current.highestTierCleared;
      const newMult = TIER_XP_MULTIPLIER[effectiveTier];

      next.examDebugScore = Math.max(next.examDebugScore, input.score);
      next.retakeLock = null;
      if (!prevTier || TIER_RANK[effectiveTier] > TIER_RANK[prevTier]) {
        next.highestTierCleared = effectiveTier;
      }

      if (current.examDebugScore === 0) {
        const gain = Math.round(input.node.xpReward * 0.4 * newMult);
        xpDelta += gain;
        next.earnedXp += gain;
      } else {
        const baselineMult = prevTier ? TIER_XP_MULTIPLIER[prevTier] : 1.0;
        if (newMult > baselineMult) {
          const upgradeBonus = Math.round(
            input.node.xpReward * 0.4 * (newMult - baselineMult)
          );
          xpDelta += upgradeBonus;
          next.earnedXp += upgradeBonus;
        }
      }

      if (next.fsrsCard.reps === 0) {
        next.fsrsCard = applyFsrsReview(next.fsrsCard, 3, now).nextCard;
      }
    } else {
      // High-Stakes Penalty: rollback & Zero-Spam Retake Lock on gatekeepers/hardcore/magic smoke
      // Standard Amateur tier skips destructive XP rollback & lock so beginners learn safely.
      const skipAmateurPenalty =
        effectiveTier === "amateur" &&
        input.mode !== "hardcore" &&
        !input.magicSmokeTriggered;
      if (
        !skipAmateurPenalty &&
        (input.node.isGatekeeper ||
          input.mode === "hardcore" ||
          input.magicSmokeTriggered)
      ) {
        const rollback = computeFailureRollback(next);
        next.examDebugScore = input.magicSmokeTriggered
          ? Math.min(next.examDebugScore, rollback.nextExamDebugScore)
          : rollback.nextExamDebugScore;
        next.earnedXp = rollback.nextEarnedXp;
        xpDelta -= rollback.xpStripped;
        next.retakeLock = createRetakeLock(input.mistakeTags, now);
      }
    }
  } else if (input.updateField === "virtual_lab") {
    if (input.passed) {
      if (!next.virtualLabCompleted) {
        const gain = Math.round(input.node.xpReward * 0.3);
        xpDelta += gain;
        next.earnedXp += gain;
      }
      next.virtualLabCompleted = true;
      if (next.fsrsCard.reps === 0) {
        next.fsrsCard = applyFsrsReview(next.fsrsCard, 3, now).nextCard;
      }
    }
  } else if (input.updateField === "hil_proof") {
    if (input.passed) {
      if (!next.hardwareLabVerified) {
        const gain = Math.round(input.node.xpReward * 0.3);
        xpDelta += gain;
        next.earnedXp += gain;
      }
      next.hardwareLabVerified = true;
    }
  } else if (input.updateField === "feynman") {
    if (input.passed) {
      if (!next.feynmanPassed) {
        const gain = Math.round(input.node.xpReward * 0.3);
        xpDelta += gain;
        next.earnedXp += gain;
      }
      next.feynmanPassed = true;
    }
  }

  // Re-evaluate node status
  next.status = evaluateNodeStatus(input.node, next);
  progressMap.set(input.node._id, next);

  await cols.userProgress.replaceOne({ _id: next._id }, next);

  // Unlock downstream DAG nodes if prerequisites just crossed virtual_passed/mastered
  const unlockedNodeIds = computeUnlockedNodeIds(allNodes, progressMap);
  if (unlockedNodeIds.length > 0) {
    await cols.userProgress.updateMany(
      { _id: { $in: unlockedNodeIds }, status: "locked" },
      { $set: { status: "available", updatedAt: nowIso } }
    );
  }

  // Update XP, streak & Boss badges
  const newlyMasteredOrBoss =
    next.status === "mastered" ||
    (input.node.isBoss && next.status === "virtual_passed")
      ? input.node._id
      : null;

  const updatedGamification = updateStreakAndGamification(
    profile.gamification,
    profile.settings.studyWindow.timezone,
    xpDelta,
    newlyMasteredOrBoss,
    now
  );

  await cols.profile.updateOne(
    { _id: "solo_profile" },
    { $set: { gamification: updatedGamification, updatedAt: nowIso } }
  );

  const { snapshot } = await recomputeAndPersistSnapshot(db, now);

  return {
    attempt,
    progress: next,
    unlockedNodeIds,
    snapshot,
    xpDelta,
  };
}

export function checkActiveRetakeLock(
  progress: UserProgress,
  now: Date
): boolean {
  return isRetakeLocked(progress.retakeLock, now);
}
