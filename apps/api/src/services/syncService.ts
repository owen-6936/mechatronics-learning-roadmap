import type { Db } from "mongodb";
import {
  applyFsrsReview,
  computeDomainScores,
  updateStreakAndGamification,
  type ReviewLog,
  type SyncEvent,
} from "@mechatronics/domain";
import { getCollections } from "../db/mongo.js";
import { recomputeAndPersistSnapshot } from "./masteryService.js";

interface SyncEventMarker {
  _id: string;
  type: string;
  nodeId: string;
  occurredAt: string;
}

export async function processSyncBatch(
  db: Db,
  events: SyncEvent[],
  now: Date = new Date()
) {
  const cols = getCollections(db);
  const syncMarkers = db.collection<SyncEventMarker>("sync_events");

  const sorted = [...events].sort(
    (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
  );

  let processed = 0;
  let deduplicated = 0;
  const errors: Array<{ clientEventId: string; error: string }> = [];

  for (const event of sorted) {
    try {
      if (event.type === "review_submission") {
        const existingLog = await cols.reviewLogs.findOne({
          clientEventId: event.clientEventId,
        });
        if (existingLog) {
          deduplicated++;
          continue;
        }

        const [profile, node, progress, allNodes, allProgress] =
          await Promise.all([
            cols.profile.findOne({ _id: "solo_profile" }),
            cols.curriculumNodes.findOne({ _id: event.nodeId }),
            cols.userProgress.findOne({ _id: event.nodeId }),
            cols.curriculumNodes.find({}).toArray(),
            cols.userProgress.find({}).toArray(),
          ]);

        if (!profile || !node || !progress) {
          errors.push({
            clientEventId: event.clientEventId,
            error: "Node or profile not found",
          });
          continue;
        }

        const eventDate = new Date(event.occurredAt);
        const transition = applyFsrsReview(
          progress.fsrsCard,
          event.rating,
          eventDate
        );
        await cols.userProgress.updateOne(
          { _id: event.nodeId },
          {
            $set: {
              fsrsCard: transition.nextCard,
              updatedAt: event.occurredAt,
            },
          }
        );

        const updatedGamification = updateStreakAndGamification(
          profile.gamification,
          profile.settings.studyWindow.timezone,
          25,
          null,
          eventDate
        );
        await cols.profile.updateOne(
          { _id: "solo_profile" },
          {
            $set: {
              gamification: updatedGamification,
              updatedAt: event.occurredAt,
            },
          }
        );

        const { snapshot } = await recomputeAndPersistSnapshot(db, now);
        const scoreMap = new Map(
          allProgress.map((p) => [p._id, p.masteryScore])
        );
        const domainScoresAfter = computeDomainScores(allNodes, scoreMap);

        const reviewLog: ReviewLog = {
          clientEventId: event.clientEventId,
          nodeId: event.nodeId,
          rating: event.rating,
          fsrsStateBefore: transition.stateBefore,
          fsrsStateAfter: transition.stateAfter,
          cmiAfter: snapshot.cmiScore,
          domainScoresAfter,
          reviewedAt: event.occurredAt,
        };
        await cols.reviewLogs.insertOne(reviewLog);
        processed++;
      } else {
        const seen = await syncMarkers.findOne({ _id: event.clientEventId });
        if (seen) {
          deduplicated++;
          continue;
        }

        const progress = await cols.userProgress.findOne({ _id: event.nodeId });
        if (!progress) {
          errors.push({
            clientEventId: event.clientEventId,
            error: "Node progress not found",
          });
          continue;
        }

        if (event.type === "note_update") {
          await cols.userProgress.updateOne(
            { _id: event.nodeId },
            { $set: { notes: event.notes, updatedAt: event.occurredAt } }
          );
        } else if (event.type === "preflight_complete") {
          const node = await cols.curriculumNodes.findOne({ _id: event.nodeId });
          if (!node) {
            errors.push({
              clientEventId: event.clientEventId,
              error: "Curriculum node not found",
            });
            continue;
          }
          const requiredIds = node.preFlightSafetyChecks.map((c) => c.id);
          const checkedSet = new Set(event.checkedIds);
          if (requiredIds.some((id) => !checkedSet.has(id))) {
            errors.push({
              clientEventId: event.clientEventId,
              error: "Incomplete preflight checklist",
            });
            continue;
          }
          await cols.userProgress.updateOne(
            { _id: event.nodeId },
            {
              $set: {
                preFlightCompleted: true,
                updatedAt: event.occurredAt,
              },
            }
          );
        }

        await syncMarkers.insertOne({
          _id: event.clientEventId,
          type: event.type,
          nodeId: event.nodeId,
          occurredAt: event.occurredAt,
        });
        processed++;
      }
    } catch (err) {
      errors.push({
        clientEventId: event.clientEventId,
        error: err instanceof Error ? err.message : "Sync failed",
      });
    }
  }

  const { profile, snapshot } = await recomputeAndPersistSnapshot(db, now);
  return { processed, deduplicated, errors, profile, snapshot };
}
