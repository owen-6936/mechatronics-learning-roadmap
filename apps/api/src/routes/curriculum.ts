import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { z } from "zod";
import {
  PHASES,
  computeLiveRetrievability,
  evaluateNodeHardwareReadiness,
  filterFocusedSprintQueue,
} from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import { recomputeAndPersistSnapshot } from "../services/masteryService.js";

const UpdateNotesSchema = z.object({
  notes: z.string().max(20000),
});

const PreFlightCompleteSchema = z.object({
  checkedIds: z.array(z.string().min(1)),
});

export async function registerCurriculumRoutes(
  app: FastifyInstance,
  db: Db
): Promise<void> {
  const cols = getCollections(db);

  app.get(
    "/api/curriculum",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const now = new Date();
      const { profile, snapshot } = await recomputeAndPersistSnapshot(db, now);
      const [phaseDocs, nodes, progressList] = await Promise.all([
        cols.curriculumPhases.find({}).sort({ phase: 1 }).toArray(),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);

      const phases =
        phaseDocs.length > 0
          ? phaseDocs.map(({ _id: _omit, ...rest }) => rest)
          : PHASES;

      const progressMap = new Map(progressList.map((p) => [p._id, p]));
      const sprintQueue = filterFocusedSprintQueue(
        nodes,
        progressMap,
        profile.activeFocusedSprint,
        now
      );

      const enrichedNodes = nodes.map((node) => {
        const progress = progressMap.get(node._id) ?? null;
        const liveRetrievability = progress
          ? computeLiveRetrievability(progress.fsrsCard, now)
          : 0;
        const hardwareReadiness = evaluateNodeHardwareReadiness(
          node,
          profile.inventory,
          profile.settings.hardwareAccessMode
        );

        const isForwardBlockedByDebtGate =
          snapshot.revisionGateLocked &&
          (progress?.status === "available" || progress?.status === "locked");

        return {
          ...node,
          progress,
          liveRetrievability,
          hardwareReadiness,
          isForwardBlockedByDebtGate,
          inFocusedSprint: sprintQueue.targetedNodeIds.includes(node._id),
        };
      });

      return reply.send({
        phases,
        nodes: enrichedNodes,
        masterySnapshot: snapshot,
        sprintQueue,
      });
    }
  );

  app.get<{ Params: { nodeId: string } }>(
    "/api/curriculum/:nodeId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const now = new Date();
      const { profile, snapshot } = await recomputeAndPersistSnapshot(db, now);

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const [progress, prereqNodes, prereqProgress] = await Promise.all([
        cols.userProgress.findOne({ _id: nodeId }),
        cols.curriculumNodes
          .find({ _id: { $in: node.prerequisites } })
          .toArray(),
        cols.userProgress.find({ _id: { $in: node.prerequisites } }).toArray(),
      ]);

      const prereqProgressMap = new Map(prereqProgress.map((p) => [p._id, p]));
      const prerequisiteStatuses = prereqNodes.map((prereq) => ({
        nodeId: prereq._id,
        title: prereq.title,
        phase: prereq.phase,
        status: prereqProgressMap.get(prereq._id)?.status ?? "locked",
      }));

      return reply.send({
        node,
        progress,
        liveRetrievability: progress
          ? computeLiveRetrievability(progress.fsrsCard, now)
          : 0,
        hardwareReadiness: evaluateNodeHardwareReadiness(
          node,
          profile.inventory,
          profile.settings.hardwareAccessMode
        ),
        prerequisiteStatuses,
        revisionGateLocked: snapshot.revisionGateLocked,
      });
    }
  );

  app.patch<{ Params: { nodeId: string } }>(
    "/api/progress/:nodeId/notes",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = UpdateNotesSchema.parse(request.body);
      const nowIso = new Date().toISOString();

      const res = await cols.userProgress.findOneAndUpdate(
        { _id: nodeId },
        { $set: { notes: body.notes, updatedAt: nowIso } },
        { returnDocument: "after" }
      );

      if (!res) {
        return reply.code(404).send({ error: "Node progress not found" });
      }

      return reply.send({ progress: res });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/progress/:nodeId/preflight",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = PreFlightCompleteSchema.parse(request.body);

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const requiredIds = node.preFlightSafetyChecks.map((c) => c.id);
      const checkedSet = new Set(body.checkedIds);
      const missing = requiredIds.filter((id) => !checkedSet.has(id));

      if (missing.length > 0) {
        return reply.code(400).send({
          error: "All pre-flight safety checks must be verified before power-on.",
          missingChecks: missing,
        });
      }

      const nowIso = new Date().toISOString();
      const updated = await cols.userProgress.findOneAndUpdate(
        { _id: nodeId },
        { $set: { preFlightCompleted: true, updatedAt: nowIso } },
        { returnDocument: "after" }
      );

      if (!updated) {
        return reply.code(404).send({ error: "Node progress not found" });
      }

      return reply.send({ progress: updated });
    }
  );
}
