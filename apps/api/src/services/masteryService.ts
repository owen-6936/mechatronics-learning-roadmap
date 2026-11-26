import type { Db } from "mongodb";
import {
  computeLiveRetrievability,
  computeMasterySnapshot,
  type DomainKey,
  type MasterySnapshot,
  type Profile,
} from "@mechatronics/domain";
import { getCollections } from "./../db/mongo.js";

export async function recomputeAndPersistSnapshot(
  db: Db,
  now: Date = new Date()
): Promise<{ profile: Profile; snapshot: MasterySnapshot }> {
  const cols = getCollections(db);

  const [profile, nodes, progressList] = await Promise.all([
    cols.profile.findOne({ _id: "solo_profile" }),
    cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
    cols.userProgress.find({}).toArray(),
  ]);

  if (!profile) {
    throw new Error("solo_profile not initialized; run db:seed first.");
  }

  const progressMap = new Map(progressList.map((p) => [p._id, p]));

  // Look up 30-day historical baseline from review_logs
  const cutoff30d = new Date(
    now.getTime() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();
  const baselineLog = await cols.reviewLogs
    .find({ reviewedAt: { $lte: cutoff30d } })
    .sort({ reviewedAt: -1 })
    .limit(1)
    .next();

  const baselineDomains: Partial<Record<DomainKey, number>> | null = baselineLog
    ? baselineLog.domainScoresAfter
    : null;

  const { snapshot, nodeScores } = computeMasterySnapshot({
    nodes,
    progressMap,
    previousProfile: profile,
    baseline30dDomains: baselineDomains,
    now,
  });

  // Update cached masteryScore & live retrievability on user_progress documents
  const progressOps = progressList
    .map((progress) => {
      const score = nodeScores.get(progress._id);
      if (!score) return null;
      const liveR = computeLiveRetrievability(progress.fsrsCard, now);
      return {
        updateOne: {
          filter: { _id: progress._id },
          update: {
            $set: {
              masteryScore: score.masteryScore,
              labHilScore: score.labHilScore,
              "fsrsCard.retrievability": liveR,
            },
          },
        },
      };
    })
    .filter((op): op is NonNullable<typeof op> => op !== null);

  if (progressOps.length > 0) {
    await cols.userProgress.bulkWrite(progressOps, { ordered: false });
  }

  const nowIso = now.toISOString();
  await cols.profile.updateOne(
    { _id: "solo_profile" },
    {
      $set: {
        masterySnapshot: snapshot,
        updatedAt: nowIso,
      },
    }
  );

  const updatedProfile: Profile = {
    ...profile,
    masterySnapshot: snapshot,
    updatedAt: nowIso,
  };

  return { profile: updatedProfile, snapshot };
}
