import type { ClassName, DomainKey, MasteryRank } from "../schemas/common.js";
import type { CurriculumNode } from "../schemas/curriculum.js";
import type { MasterySnapshot, PillarStat, Profile } from "../schemas/profile.js";
import type { UserProgress } from "../schemas/progress.js";
import { computeLiveRetrievability, evaluateRevisionDebtGate } from "./fsrs.js";
import { detectPillarImbalance } from "./sprint.js";

export interface ClassTier {
  className: ClassName;
  minCmi: number;
  maxCmi: number;
}

export const CLASS_TIERS: ClassTier[] = [
  { className: "Class I: Bench Apprentice", minCmi: 1, maxCmi: 15.9999 },
  { className: "Class II: Circuit Technician", minCmi: 16, maxCmi: 35.9999 },
  { className: "Class III: Embedded Engineer", minCmi: 36, maxCmi: 55.9999 },
  { className: "Class IV: Mechatronics Builder", minCmi: 56, maxCmi: 75.9999 },
  { className: "Class V: Systems Integrator", minCmi: 76, maxCmi: 90.9999 },
  { className: "Class VI: Systems Grandmaster", minCmi: 91, maxCmi: 100 },
];

export function computeLabHilScore(
  node: Pick<CurriculumNode, "requiresPhysicalHardware">,
  progress: Pick<UserProgress, "virtualLabCompleted" | "hardwareLabVerified">
): number {
  if (!node.requiresPhysicalHardware) {
    return progress.virtualLabCompleted || progress.hardwareLabVerified
      ? 100
      : 0;
  }
  if (progress.hardwareLabVerified) return 100;
  if (progress.virtualLabCompleted) return 70;
  return 0;
}

export interface NodeLiveScore {
  masteryScore: number;
  examDebugScore: number;
  labHilScore: number;
  liveFsrsRetention: number;
}

export function computeNodeScore(
  node: Pick<CurriculumNode, "requiresPhysicalHardware">,
  progress: UserProgress | undefined,
  now: Date
): NodeLiveScore {
  if (!progress) {
    return {
      masteryScore: 0,
      examDebugScore: 0,
      labHilScore: 0,
      liveFsrsRetention: 0,
    };
  }

  const examDebugScore = Math.max(0, Math.min(100, progress.examDebugScore));
  const labHilScore = computeLabHilScore(node, progress);
  const liveFsrsRetention = computeLiveRetrievability(progress.fsrsCard, now) * 100;

  const masteryScore = Number(
    (
      0.35 * examDebugScore +
      0.35 * labHilScore +
      0.3 * liveFsrsRetention
    ).toFixed(2)
  );

  return {
    masteryScore,
    examDebugScore,
    labHilScore,
    liveFsrsRetention: Number(liveFsrsRetention.toFixed(2)),
  };
}

export function resolveClassForCmi(cmiScore: number): ClassTier {
  const clamped = Math.max(1, Math.min(100, cmiScore));
  for (let i = CLASS_TIERS.length - 1; i >= 0; i--) {
    if (clamped >= CLASS_TIERS[i].minCmi) {
      return CLASS_TIERS[i];
    }
  }
  return CLASS_TIERS[0];
}

export function getClassIndex(className: ClassName): number {
  return CLASS_TIERS.findIndex((t) => t.className === className);
}

export interface ClassProbationEvaluation {
  currentClass: ClassName;
  probationUntil: string | null;
  probationTargetClass: ClassName | null;
}

/**
 * Evaluates Class promotion, 7-day Probation when CMI drops below the active
 * Class threshold, recovery if CMI returns above threshold, and 1-Class
 * demotion if the 7-day Probation expires without recovery.
 */
export function evaluateClassAndProbation(
  previousClass: ClassName,
  probationUntil: string | null,
  probationTargetClass: ClassName | null,
  newCmi: number,
  now: Date
): ClassProbationEvaluation {
  const naturalTier = resolveClassForCmi(newCmi);
  const prevIdx = getClassIndex(previousClass);
  const naturalIdx = getClassIndex(naturalTier.className);

  // Promotion clears any probation
  if (naturalIdx > prevIdx) {
    return {
      currentClass: naturalTier.className,
      probationUntil: null,
      probationTargetClass: null,
    };
  }

  // At or above current class threshold: clear probation if active
  if (naturalIdx === prevIdx) {
    return {
      currentClass: previousClass,
      probationUntil: null,
      probationTargetClass: null,
    };
  }

  // Dropped below current class threshold (prevIdx > 0 and naturalIdx < prevIdx)
  if (!probationUntil) {
    const until = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      currentClass: previousClass,
      probationUntil: until,
      probationTargetClass: previousClass,
    };
  }

  // Check if 7-day probation window has expired
  if (now.getTime() >= new Date(probationUntil).getTime()) {
    const demotedIdx = Math.max(0, prevIdx - 1);
    const demotedClass = CLASS_TIERS[demotedIdx].className;
    return {
      currentClass: demotedClass,
      probationUntil: null,
      probationTargetClass: null,
    };
  }

  return {
    currentClass: previousClass,
    probationUntil,
    probationTargetClass: probationTargetClass ?? previousClass,
  };
}

export function resolveRankForXp(totalXp: number): MasteryRank {
  if (totalXp >= 6000) return "Systems Grandmaster";
  if (totalXp >= 3500) return "Control Theorist";
  if (totalXp >= 1800) return "RTOS Architect";
  if (totalXp >= 600) return "Circuit Tactician";
  return "Breadboard Novice";
}

export type DomainScoreMap = Record<DomainKey, number>;

export function computeDomainScores(
  nodes: CurriculumNode[],
  nodeScores: Map<string, number>
): DomainScoreMap {
  const domains: DomainKey[] = [
    "programming",
    "electrical",
    "mechanical",
    "math",
    "physics",
  ];
  const result = {} as DomainScoreMap;

  for (const domain of domains) {
    let weightedSum = 0;
    let totalWeight = 0;

    for (const node of nodes) {
      const dw = node.domainWeights[domain];
      if (dw <= 0) continue;
      const effectiveWeight = node.curriculumWeight * dw;
      const score = nodeScores.get(node._id) ?? 0;
      weightedSum += effectiveWeight * score;
      totalWeight += effectiveWeight;
    }

    result[domain] =
      totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(1)) : 0;
  }

  return result;
}

export interface ComputeMasterySnapshotInput {
  nodes: CurriculumNode[];
  progressMap: Map<string, UserProgress>;
  previousProfile: Pick<Profile, "masterySnapshot">;
  baseline30dDomains?: Partial<Record<DomainKey, number>> | null;
  now: Date;
}

export function computeMasterySnapshot(
  input: ComputeMasterySnapshotInput
): {
  snapshot: MasterySnapshot;
  nodeScores: Map<string, NodeLiveScore>;
} {
  const { nodes, progressMap, previousProfile, baseline30dDomains, now } =
    input;

  const nodeScores = new Map<string, NodeLiveScore>();
  const rawScoreMap = new Map<string, number>();

  let rawCmi = 0;
  for (const node of nodes) {
    const score = computeNodeScore(node, progressMap.get(node._id), now);
    nodeScores.set(node._id, score);
    rawScoreMap.set(node._id, score.masteryScore);
    rawCmi += (node.curriculumWeight / 100) * score.masteryScore;
  }

  // Scaled continuously 1% - 100%
  const cmiScore = Number(Math.max(1, Math.min(100, rawCmi)).toFixed(1));

  const classEval = evaluateClassAndProbation(
    previousProfile.masterySnapshot.currentClass,
    previousProfile.masterySnapshot.probationUntil,
    previousProfile.masterySnapshot.probationTargetClass,
    cmiScore,
    now
  );

  const domainScores = computeDomainScores(nodes, rawScoreMap);
  const makeStat = (key: DomainKey): PillarStat => {
    const baseline = baseline30dDomains?.[key];
    const delta30d =
      baseline !== undefined
        ? Number((domainScores[key] - baseline).toFixed(1))
        : 0;
    return {
      score: domainScores[key],
      delta30d,
    };
  };

  const pillars = {
    programming: makeStat("programming"),
    electrical: makeStat("electrical"),
    mechanical: makeStat("mechanical"),
  };
  const foundations = {
    math: makeStat("math"),
    physics: makeStat("physics"),
  };

  const debtGate = evaluateRevisionDebtGate(nodes, progressMap, now);
  const imbalanceAlert = detectPillarImbalance(pillars, nodes, progressMap);

  return {
    snapshot: {
      cmiScore,
      currentClass: classEval.currentClass,
      probationUntil: classEval.probationUntil,
      probationTargetClass: classEval.probationTargetClass,
      pillars,
      foundations,
      overdueReviewsCount: debtGate.overdueReviewsCount,
      lowestCompletedPhaseRetrievability:
        debtGate.lowestCompletedPhaseRetrievability,
      revisionGateLocked: debtGate.revisionGateLocked,
      imbalanceAlert,
      computedAt: now.toISOString(),
    },
    nodeScores,
  };
}
