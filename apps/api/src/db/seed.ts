import type { Db } from "mongodb";
import {
  CURRICULUM_NODES,
  DEFAULT_STARTER_INVENTORY,
  PHASES,
  STARTER_PARTS_CATALOG,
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
  now: Date = new Date(),
  options: { forceReset?: boolean } = {}
): Promise<{
  nodesUpserted: number;
  nodesInserted: number;
  phasesInserted: number;
  partsInserted: number;
  progressInserted: number;
  profileCreated: boolean;
}> {
  const cols = getCollections(db);
  const forceReset = options.forceReset === true;

  let nodesInserted = 0;
  if (forceReset) {
    const nodeOps = CURRICULUM_NODES.map((node) => ({
      replaceOne: {
        filter: { _id: node._id },
        replacement: node,
        upsert: true,
      },
    }));
    const res = await cols.curriculumNodes.bulkWrite(nodeOps, { ordered: false });
    nodesInserted = res.upsertedCount;
  } else {
    // Insert only missing curriculum nodes so user CMS edits in MongoDB are preserved
    const existingNodeDocs = await cols.curriculumNodes
      .find({}, { projection: { _id: 1 } })
      .toArray();
    const existingNodeIds = new Set(existingNodeDocs.map((n) => n._id));
    const missingNodes = CURRICULUM_NODES.filter(
      (node) => !existingNodeIds.has(node._id)
    );
    if (missingNodes.length > 0) {
      await cols.curriculumNodes.insertMany(missingNodes, { ordered: false });
      nodesInserted = missingNodes.length;
    }
  }

  let phasesInserted = 0;
  if (forceReset) {
    const phaseOps = PHASES.map((phase) => ({
      replaceOne: {
        filter: { _id: `phase_${phase.phase}` },
        replacement: { _id: `phase_${phase.phase}`, ...phase },
        upsert: true,
      },
    }));
    const res = await cols.curriculumPhases.bulkWrite(phaseOps, { ordered: false });
    phasesInserted = res.upsertedCount;
  } else {
    const existingPhaseDocs = await cols.curriculumPhases
      .find({}, { projection: { _id: 1 } })
      .toArray();
    const existingPhaseIds = new Set(existingPhaseDocs.map((p) => p._id));
    const missingPhases = PHASES.filter(
      (phase) => !existingPhaseIds.has(`phase_${phase.phase}`)
    ).map((phase) => ({ _id: `phase_${phase.phase}`, ...phase }));
    if (missingPhases.length > 0) {
      await cols.curriculumPhases.insertMany(missingPhases, { ordered: false });
      phasesInserted = missingPhases.length;
    }
  }

  let partsInserted = 0;
  if (forceReset) {
    const partOps = STARTER_PARTS_CATALOG.map((part) => ({
      replaceOne: {
        filter: { _id: part.sku },
        replacement: { _id: part.sku, ...part },
        upsert: true,
      },
    }));
    const res = await cols.partsCatalog.bulkWrite(partOps, { ordered: false });
    partsInserted = res.upsertedCount;
  } else {
    const existingPartDocs = await cols.partsCatalog
      .find({}, { projection: { _id: 1 } })
      .toArray();
    const existingPartIds = new Set(existingPartDocs.map((p) => p._id));
    const missingParts = STARTER_PARTS_CATALOG.filter(
      (part) => !existingPartIds.has(part.sku)
    ).map((part) => ({ _id: part.sku, ...part }));
    if (missingParts.length > 0) {
      await cols.partsCatalog.insertMany(missingParts, { ordered: false });
      partsInserted = missingParts.length;
    }
  }

  // Insert solo_profile only if absent (never overwrite user edits/inventory)
  const existingProfile = await cols.profile.findOne({ _id: "solo_profile" });
  let profileCreated = false;
  if (!existingProfile) {
    await cols.profile.insertOne(buildInitialProfile(now));
    profileCreated = true;
  }

  // Insert missing user_progress docs without overwriting existing progress/notes
  const activeNodes = await cols.curriculumNodes.find({}).toArray();
  const existingProgress = await cols.userProgress
    .find({}, { projection: { _id: 1 } })
    .toArray();
  const existingIds = new Set(existingProgress.map((p) => p._id));

  const missingProgress: UserProgress[] = [];
  const nowIso = now.toISOString();

  for (const node of activeNodes) {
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
    nodesInserted,
    phasesInserted,
    partsInserted,
    progressInserted: missingProgress.length,
    profileCreated,
  };
}
