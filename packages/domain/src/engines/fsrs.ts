import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";
import type { CurriculumNode } from "../schemas/curriculum.js";
import type { FsrsCardState, UserProgress } from "../schemas/progress.js";

const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: false,
  enable_short_term: true,
});

function toTsFsrsCard(card: FsrsCardState): Card {
  return {
    due: new Date(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as State,
    ...(card.last_review ? { last_review: new Date(card.last_review) } : {}),
  };
}

function fromTsFsrsCard(card: Card, retrievability: number): FsrsCardState {
  const dueIso = card.due.toISOString();
  return {
    due: dueIso,
    stability: Number(card.stability.toFixed(6)),
    difficulty: Number(card.difficulty.toFixed(6)),
    elapsed_days: 0,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(card.last_review
      ? { last_review: card.last_review.toISOString() }
      : {}),
    retrievability: Number(retrievability.toFixed(6)),
    nextReviewAt: dueIso,
  };
}

export function createInitialFsrsCard(now: Date): FsrsCardState {
  const empty = createEmptyCard(now);
  return fromTsFsrsCard(empty, 0);
}

export function computeLiveRetrievability(
  card: FsrsCardState,
  now: Date
): number {
  if (card.reps === 0 || card.state === State.New) {
    return 0;
  }
  const tsCard = toTsFsrsCard(card);
  const raw = scheduler.retrievability(tsCard, now);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1, Number(raw.toFixed(6))));
}

const RATING_MAP: Record<1 | 2 | 3 | 4, Grade> = {
  1: Rating.Again,
  2: Rating.Hard,
  3: Rating.Good,
  4: Rating.Easy,
};

export interface FsrsReviewTransition {
  nextCard: FsrsCardState;
  stateBefore: {
    stability: number;
    difficulty: number;
    retrievability: number;
  };
  stateAfter: {
    stability: number;
    difficulty: number;
    retrievability: number;
    nextReviewAt: string;
  };
}

export function applyFsrsReview(
  card: FsrsCardState,
  rating: 1 | 2 | 3 | 4,
  now: Date
): FsrsReviewTransition {
  const retrievabilityBefore = computeLiveRetrievability(card, now);
  const tsCard = toTsFsrsCard(card);
  const grade = RATING_MAP[rating];
  const result = scheduler.next(tsCard, now, grade);
  const retrievabilityAfter = computeLiveRetrievability(
    fromTsFsrsCard(result.card, 1),
    now
  );
  const nextCard = fromTsFsrsCard(result.card, retrievabilityAfter);

  return {
    nextCard,
    stateBefore: {
      stability: card.stability,
      difficulty: card.difficulty,
      retrievability: retrievabilityBefore,
    },
    stateAfter: {
      stability: nextCard.stability,
      difficulty: nextCard.difficulty,
      retrievability: retrievabilityAfter,
      nextReviewAt: nextCard.nextReviewAt,
    },
  };
}

export interface RevisionDebtGateStatus {
  overdueReviewsCount: number;
  overdueNodeIds: string[];
  lowestCompletedPhaseRetrievability: number | null;
  revisionGateLocked: boolean;
}

/**
 * Implements the 60/40 Revision Debt Gate:
 * Locks forward lessons if overdue items >= 15 OR if average retrievability
 * on any completed Phase drops below 75% (0.75).
 */
export function evaluateRevisionDebtGate(
  nodes: CurriculumNode[],
  progressMap: Map<string, UserProgress>,
  now: Date
): RevisionDebtGateStatus {
  const overdueNodeIds: string[] = [];

  for (const node of nodes) {
    const progress = progressMap.get(node._id);
    if (!progress || progress.fsrsCard.reps === 0) continue;
    const dueMs = new Date(progress.fsrsCard.nextReviewAt).getTime();
    if (now.getTime() >= dueMs) {
      overdueNodeIds.push(node._id);
    }
  }

  // Group nodes by phase to check completed phases
  const byPhase = new Map<number, CurriculumNode[]>();
  for (const node of nodes) {
    const list = byPhase.get(node.phase) ?? [];
    list.push(node);
    byPhase.set(node.phase, list);
  }

  let lowestCompletedPhaseRetrievability: number | null = null;

  for (const [, phaseNodes] of byPhase.entries()) {
    const isPhaseCompleted =
      phaseNodes.length > 0 &&
      phaseNodes.every((n) => {
        const st = progressMap.get(n._id)?.status;
        return st === "mastered" || st === "virtual_passed";
      });

    if (!isPhaseCompleted) continue;

    const avgR =
      phaseNodes.reduce((sum, n) => {
        const card = progressMap.get(n._id)?.fsrsCard;
        if (!card) return sum;
        return sum + computeLiveRetrievability(card, now);
      }, 0) / phaseNodes.length;

    const rounded = Number(avgR.toFixed(6));
    if (
      lowestCompletedPhaseRetrievability === null ||
      rounded < lowestCompletedPhaseRetrievability
    ) {
      lowestCompletedPhaseRetrievability = rounded;
    }
  }

  const overdueReviewsCount = overdueNodeIds.length;
  const revisionGateLocked =
    overdueReviewsCount >= 15 ||
    (lowestCompletedPhaseRetrievability !== null &&
      lowestCompletedPhaseRetrievability < 0.75);

  return {
    overdueReviewsCount,
    overdueNodeIds,
    lowestCompletedPhaseRetrievability,
    revisionGateLocked,
  };
}
