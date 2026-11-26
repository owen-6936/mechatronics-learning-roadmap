import type { Db } from "mongodb";
import {
  CURRICULUM_NODES,
  DEFAULT_STARTER_INVENTORY,
  createInitialFsrsCard,
  type Profile,
  type UserProgress,
} from "@mechatronics/domain";
import { getCollections } from "./mongo.js";
import { recomputeAndPersistSnapshot } from "../services/masteryService.js";

export function buildInitialProfile(now: Date): Profile {
  const nowIso = now.toISOString();
  return {
    _id: "solo_profile",
    displayName: "Owen",
    targetDreamProjects: [
      "pd_power_station",
      "ai_agent",
      "drone",
      "compute_pooler",
    ],
    settings: {
      preferredFramework: "esp-idf",
      hardwareAccessMode: "hybrid",
      dailyGoalMinutes: 30,
      studyWindow: {
        start: "12:00",
        end: "16:00",
        timezone: "Africa/Lagos",
      },
      hintAggressiveness: "guided",
    },
    activeFocusedSprint: null,
    gamification: {
      totalXp: 0,
      rank: "Breadboard Novice",
      currentStreak: 0,
      longestStreak: 0,
      lastActivityDate: null,
      streakFreezesAvailable: 1,
      weeklyMilestoneProgress: 0,
      badges: [],
    },
    inventory: DEFAULT_STARTER_INVENTORY,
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
      computedAt: nowIso,
    },
    updatedAt: nowIso,
  };
}

export async function seedDatabase(
  db: Db,
  now: Date = new Date()
): Promise<{
  nodesUpserted: number;
  progressInserted: number;
  profileCreated: boolean;
}> {
  const cols = getCollections(db);

  // Upsert all 30 curriculum_nodes idempotently
  const nodeOps = CURRICULUM_NODES.map((node) => ({
    replaceOne: {
      filter: { _id: node._id },
      replacement: node,
      upsert: true,
    },
  }));
  await cols.curriculumNodes.bulkWrite(nodeOps, { ordered: false });

  // Insert solo_profile only if absent (never overwrite user edits/inventory)
  const existingProfile = await cols.profile.findOne({ _id: "solo_profile" });
  let profileCreated = false;
  if (!existingProfile) {
    await cols.profile.insertOne(buildInitialProfile(now));
    profileCreated = true;
  }

  // Insert missing user_progress docs without overwriting existing progress/notes
  const existingProgress = await cols.userProgress
    .find({}, { projection: { _id: 1 } })
    .toArray();
  const existingIds = new Set(existingProgress.map((p) => p._id));

  const missingProgress: UserProgress[] = [];
  const nowIso = now.toISOString();

  for (const node of CURRICULUM_NODES) {
    if (existingIds.has(node._id)) continue;
    const isRoot = node.prerequisites.length === 0;
    missingProgress.push({
      _id: node._id,
      status: isRoot ? "available" : "locked",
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
      updatedAt: nowIso,
    });
  }

  if (missingProgress.length > 0) {
    await cols.userProgress.insertMany(missingProgress, { ordered: false });
  }

  await recomputeAndPersistSnapshot(db, now);

  return {
    nodesUpserted: CURRICULUM_NODES.length,
    progressInserted: missingProgress.length,
    profileCreated,
  };
}
