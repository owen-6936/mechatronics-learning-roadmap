import type { CorePillarKey, DomainKey } from "../schemas/common.js";
import type { CurriculumNode } from "../schemas/curriculum.js";
import type {
  ActiveFocusedSprint,
  ImbalanceAlert,
  PillarStat,
} from "../schemas/profile.js";
import type { UserProgress } from "../schemas/progress.js";

const CORE_PILLAR_KEYS: CorePillarKey[] = [
  "programming",
  "electrical",
  "mechanical",
];

export function detectPillarImbalance(
  pillars: Record<CorePillarKey, PillarStat>,
  nodes: CurriculumNode[],
  progressMap: Map<string, UserProgress>
): ImbalanceAlert | null {
  const entries = CORE_PILLAR_KEYS.map((key) => ({
    key,
    score: pillars[key].score,
  }));

  entries.sort((a, b) => a.score - b.score);
  const lagging = entries[0];
  const leading = entries[entries.length - 1];
  const gapPoints = Number((leading.score - lagging.score).toFixed(1));

  if (gapPoints <= 20) {
    return null;
  }

  const recommendedNodeIds = nodes
    .filter((node) => {
      const progress = progressMap.get(node._id);
      const status = progress?.status ?? "locked";
      return (
        node.domainWeights[lagging.key] >= 0.25 &&
        status !== "mastered"
      );
    })
    .sort(
      (a, b) =>
        b.domainWeights[lagging.key] - a.domainWeights[lagging.key] ||
        a.phase - b.phase ||
        a.order - b.order
    )
    .slice(0, 4)
    .map((n) => n._id);

  return {
    laggingDomain: lagging.key,
    leadingDomain: leading.key,
    gapPoints,
    recommendedNodeIds,
  };
}

export interface FocusedSprintQueueResult {
  sprintActive: boolean;
  sprintDomain: DomainKey | null;
  targetedNodeIds: string[];
  criticalReviewNodeIds: string[];
  shieldedReviewNodeIds: string[];
}

export function filterFocusedSprintQueue(
  nodes: CurriculumNode[],
  progressMap: Map<string, UserProgress>,
  activeFocusedSprint: ActiveFocusedSprint | null,
  now: Date
): FocusedSprintQueueResult {
  const sprintActive =
    activeFocusedSprint !== null &&
    now.getTime() < new Date(activeFocusedSprint.endsAt).getTime();

  const dueNodes = nodes.filter((node) => {
    const progress = progressMap.get(node._id);
    if (!progress || progress.fsrsCard.reps === 0) return false;
    return now.getTime() >= new Date(progress.fsrsCard.nextReviewAt).getTime();
  });

  if (!sprintActive || !activeFocusedSprint) {
    return {
      sprintActive: false,
      sprintDomain: null,
      targetedNodeIds: nodes
        .filter((n) => {
          const st = progressMap.get(n._id)?.status ?? "locked";
          return st === "available" || st === "in_progress";
        })
        .map((n) => n._id),
      criticalReviewNodeIds: dueNodes.map((n) => n._id),
      shieldedReviewNodeIds: [],
    };
  }

  const sprintDomain = activeFocusedSprint.domain;

  const targetedNodeIds = nodes
    .filter((node) => {
      const st = progressMap.get(node._id)?.status ?? "locked";
      return (
        node.domainWeights[sprintDomain] >= 0.2 &&
        st !== "mastered"
      );
    })
    .sort(
      (a, b) =>
        b.domainWeights[sprintDomain] - a.domainWeights[sprintDomain] ||
        a.phase - b.phase ||
        a.order - b.order
    )
    .map((n) => n._id);

  const criticalReviewNodeIds: string[] = [];
  const shieldedReviewNodeIds: string[] = [];

  for (const node of dueNodes) {
    const progress = progressMap.get(node._id)!;
    const isSprintDomainNode = node.domainWeights[sprintDomain] >= 0.25;
    const isCriticalDecay = progress.fsrsCard.retrievability < 0.7;

    // Decay Shield: non-sprint pillars only surface critical overdue FSRS reviews
    if (isSprintDomainNode || isCriticalDecay) {
      criticalReviewNodeIds.push(node._id);
    } else {
      shieldedReviewNodeIds.push(node._id);
    }
  }

  return {
    sprintActive: true,
    sprintDomain,
    targetedNodeIds,
    criticalReviewNodeIds,
    shieldedReviewNodeIds,
  };
}
