import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { z } from "zod";
import {
  applyFsrsReview,
  computeDomainScores,
  computeLiveRetrievability,
  evaluateRevisionDebtGate,
  filterFocusedSprintQueue,
  generateConceptDrill,
  updateStreakAndGamification,
  type ReviewLog,
} from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import { recomputeAndPersistSnapshot } from "../services/masteryService.js";

const SubmitReviewSchema = z.object({
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  clientEventId: z.string().uuid().optional(),
});

export async function registerReviewRoutes(
  app: FastifyInstance,
  db: Db
): Promise<void> {
  const cols = getCollections(db);

  app.get(
    "/api/reviews/queue",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const now = new Date();
      const [profile, nodes, progressList] = await Promise.all([
        cols.profile.findOne({ _id: "solo_profile" }),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);
      if (!profile) {
        return reply.code(404).send({ error: "Profile not found" });
      }

      const progressMap = new Map(progressList.map((p) => [p._id, p]));
      const debtGate = evaluateRevisionDebtGate(nodes, progressMap, now);
      const sprintQueue = filterFocusedSprintQueue(
        nodes,
        progressMap,
        profile.activeFocusedSprint,
        now
      );

      const nodeMap = new Map(nodes.map((n) => [n._id, n]));
      const dueCards = sprintQueue.criticalReviewNodeIds
        .map((id) => {
          const node = nodeMap.get(id);
          const progress = progressMap.get(id);
          if (!node || !progress) return null;
          return {
            nodeId: node._id,
            phase: node.phase,
            title: node.title,
            retrievability: computeLiveRetrievability(progress.fsrsCard, now),
            stability: progress.fsrsCard.stability,
            reps: progress.fsrsCard.reps,
            nextReviewAt: progress.fsrsCard.nextReviewAt,
            prompt: node.feynmanRubric.prompt,
            referenceSummary: node.feynmanRubric.referenceSummary,
            safetyCriticalRules: node.safetyCriticalRules,
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

      return reply.send({
        dueCards,
        shieldedCount: sprintQueue.shieldedReviewNodeIds.length,
        sprintActive: sprintQueue.sprintActive,
        sprintDomain: sprintQueue.sprintDomain,
        debtGate,
      });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/reviews/:nodeId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = SubmitReviewSchema.parse(request.body);
      const now = new Date();
      const nowIso = now.toISOString();

      if (body.clientEventId) {
        const existingLog = await cols.reviewLogs.findOne({
          clientEventId: body.clientEventId,
        });
        if (existingLog) {
          const { snapshot } = await recomputeAndPersistSnapshot(db, now);
          return reply.send({
            deduplicated: true,
            reviewLog: existingLog,
            snapshot,
          });
        }
      }

      const [profile, node, progress] = await Promise.all([
        cols.profile.findOne({ _id: "solo_profile" }),
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      if (!profile || !node || !progress) {
        return reply.code(404).send({ error: "Node or profile not found" });
      }

      const transition = applyFsrsReview(progress.fsrsCard, body.rating, now);
      await cols.userProgress.updateOne(
        { _id: nodeId },
        { $set: { fsrsCard: transition.nextCard, updatedAt: nowIso } }
      );

      const updatedGamification = updateStreakAndGamification(
        profile.gamification,
        profile.settings.studyWindow.timezone,
        25,
        null,
        now
      );
      await cols.profile.updateOne(
        { _id: "solo_profile" },
        { $set: { gamification: updatedGamification, updatedAt: nowIso } }
      );

      const { snapshot } = await recomputeAndPersistSnapshot(db, now);
      const allNodes = await cols.curriculumNodes.find({}).toArray();
      const allProgress = await cols.userProgress.find({}).toArray();
      const scoreMap = new Map(
        allProgress.map((p) => [p._id, p.masteryScore])
      );
      const domainScoresAfter = computeDomainScores(allNodes, scoreMap);

      const reviewLog: ReviewLog = {
        ...(body.clientEventId ? { clientEventId: body.clientEventId } : {}),
        nodeId,
        rating: body.rating,
        fsrsStateBefore: transition.stateBefore,
        fsrsStateAfter: transition.stateAfter,
        cmiAfter: snapshot.cmiScore,
        domainScoresAfter,
        reviewedAt: nowIso,
      };
      await cols.reviewLogs.insertOne(reviewLog);

      return reply.send({
        reviewLog,
        fsrsCard: transition.nextCard,
        snapshot,
        gamification: updatedGamification,
      });
    }
  );

  app.get(
    "/api/reviews/warmup",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const now = new Date();
      const [recentFails, nodes, progressList] = await Promise.all([
        cols.testAttempts
          .find({ passed: false })
          .sort({ createdAt: -1 })
          .limit(10)
          .toArray(),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);

      const nodeMap = new Map(nodes.map((n) => [n._id, n]));
      const chosenNodeIds: string[] = [];

      for (const fail of recentFails) {
        if (!chosenNodeIds.includes(fail.nodeId)) {
          chosenNodeIds.push(fail.nodeId);
        }
        if (chosenNodeIds.length >= 3) break;
      }

      // Fill remaining slots with lowest-retrievability reviewed nodes or available nodes
      if (chosenNodeIds.length < 3) {
        const sorted = progressList
          .filter((p) => !chosenNodeIds.includes(p._id) && p.status !== "locked")
          .sort(
            (a, b) =>
              computeLiveRetrievability(a.fsrsCard, now) -
              computeLiveRetrievability(b.fsrsCard, now)
          );
        for (const p of sorted) {
          chosenNodeIds.push(p._id);
          if (chosenNodeIds.length >= 3) break;
        }
      }

      const items = chosenNodeIds
        .map((id) => {
          const node = nodeMap.get(id);
          if (!node) return null;
          const relatedAttempt = recentFails.find((f) => f.nodeId === id);
          const questions = generateConceptDrill(
            node,
            `warmup-${now.toISOString().slice(0, 10)}`,
            "standard"
          );
          return {
            nodeId: node._id,
            phase: node.phase,
            title: node.title,
            mistakeTags: relatedAttempt?.mistakeTags ?? [],
            question: questions[0] ?? null,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return reply.send({ items });
    }
  );

  app.get(
    "/api/reviews/mixed-signal",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const now = new Date();
      const [nodes, progressList] = await Promise.all([
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);

      const progressMap = new Map(progressList.map((p) => [p._id, p]));
      const seenPhases = new Set<number>();
      const sprintItems = [];

      for (const node of nodes) {
        const status = progressMap.get(node._id)?.status ?? "locked";
        if (status === "locked") continue;
        if (seenPhases.has(node.phase)) continue;
        seenPhases.add(node.phase);
        const questions = generateConceptDrill(
          node,
          `mixed-${now.toISOString().slice(0, 10)}`,
          "standard"
        );
        if (questions[0]) {
          sprintItems.push({
            nodeId: node._id,
            phase: node.phase,
            title: node.title,
            question: questions[0],
          });
        }
        if (sprintItems.length >= 4) break;
      }

      return reply.send({
        durationMinutes: 10,
        items: sprintItems,
      });
    }
  );
}
