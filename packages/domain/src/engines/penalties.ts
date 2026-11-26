import type { CurriculumNode } from "../schemas/curriculum.js";
import type { RetakeLock, UserProgress } from "../schemas/progress.js";

export interface MagicSmokeResult {
  triggered: boolean;
  score: number;
  mistakeTags: string[];
}

export function evaluateMagicSmoke(
  node: Pick<CurriculumNode, "safetyCriticalRules">,
  triggeredRules: string[]
): MagicSmokeResult {
  const nodeCriticalSet = new Set(node.safetyCriticalRules);
  const violated = triggeredRules.filter((rule) => nodeCriticalSet.has(rule));

  if (violated.length > 0) {
    return {
      triggered: true,
      score: 0,
      mistakeTags: Array.from(new Set(violated)),
    };
  }

  return {
    triggered: false,
    score: 100,
    mistakeTags: [],
  };
}

export function createRetakeLock(
  missedTags: string[],
  now: Date,
  requiredCount = 3
): RetakeLock {
  const lockedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const uniqueTags = Array.from(new Set(missedTags));
  const paddedTags =
    uniqueTags.length > 0 ? uniqueTags : ["general_remediation"];

  return {
    lockedUntil,
    requiredRemedialTags: paddedTags,
    completedRemedialTags: [],
    requiredCount,
  };
}

export function isRetakeLocked(
  retakeLock: RetakeLock | null,
  now: Date
): boolean {
  if (!retakeLock) return false;
  if (retakeLock.completedRemedialTags.length >= retakeLock.requiredCount) {
    return false;
  }
  return now.getTime() < new Date(retakeLock.lockedUntil).getTime();
}

export function recordRemedialDrillCompletion(
  retakeLock: RetakeLock | null,
  tag: string,
  now: Date
): RetakeLock | null {
  if (!retakeLock) return null;
  if (now.getTime() >= new Date(retakeLock.lockedUntil).getTime()) {
    return null;
  }

  const nextCompleted = [...retakeLock.completedRemedialTags, tag];
  if (nextCompleted.length >= retakeLock.requiredCount) {
    return null;
  }

  return {
    ...retakeLock,
    completedRemedialTags: nextCompleted,
  };
}

export interface FailureRollbackResult {
  nextExamDebugScore: number;
  nextEarnedXp: number;
  xpStripped: number;
}

export function computeFailureRollback(
  progress: Pick<UserProgress, "examDebugScore" | "earnedXp">,
  xpPenaltyFraction = 0.175,
  examScoreDeduction = 15
): FailureRollbackResult {
  const clampedFraction = Math.min(0.2, Math.max(0.15, xpPenaltyFraction));
  const xpStripped = Math.round(progress.earnedXp * clampedFraction);
  const nextEarnedXp = Math.max(0, progress.earnedXp - xpStripped);
  const nextExamDebugScore = Math.max(
    0,
    progress.examDebugScore - examScoreDeduction
  );

  return {
    nextExamDebugScore,
    nextEarnedXp,
    xpStripped,
  };
}
