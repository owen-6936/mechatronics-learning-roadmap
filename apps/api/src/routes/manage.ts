import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import {
  CatalogPartSchema,
  CurriculumNodeSchema,
  PhaseDefinitionSchema,
  createInitialFsrsCard,
  type CatalogPart,
  type PhaseDefinition,
  type UserProgress,
} from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import { seedDatabase } from "../db/seed.js";
import { recomputeAndPersistSnapshot } from "../services/masteryService.js";

function stripId<T extends { _id?: unknown }>(doc: T): Omit<T, "_id"> {
  const { _id: _ignored, ...rest } = doc;
  return rest;
}

export async function registerManageRoutes(
  app: FastifyInstance,
  db: Db
): Promise<void> {
  const cols = getCollections(db);

  app.get(
    "/api/manage/curriculum",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const [phaseDocs, nodes, partDocs] = await Promise.all([
        cols.curriculumPhases.find({}).sort({ phase: 1 }).toArray(),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.partsCatalog.find({}).sort({ category: 1, name: 1 }).toArray(),
      ]);

      const phases: PhaseDefinition[] = phaseDocs.map((doc) => stripId(doc));
      const parts: CatalogPart[] = partDocs.map((doc) => stripId(doc));

      return reply.send({ phases, nodes, parts });
    }
  );

  app.put<{ Params: { nodeId: string } }>(
    "/api/manage/nodes/:nodeId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const rawBody =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};
      if (rawBody._id !== undefined && rawBody._id !== nodeId) {
        return reply.code(400).send({
          error: `Body _id (${String(rawBody._id)}) does not match URL nodeId (${nodeId}).`,
        });
      }

      const parsed = CurriculumNodeSchema.parse({ ...rawBody, _id: nodeId });
      const existing = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!existing) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      await cols.curriculumNodes.replaceOne({ _id: nodeId }, parsed);
      const { profile } = await recomputeAndPersistSnapshot(db);

      return reply.send({
        node: parsed,
        masterySnapshot: profile.masterySnapshot,
      });
    }
  );

  app.post(
    "/api/manage/nodes",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const parsed = CurriculumNodeSchema.parse(request.body);
      const existing = await cols.curriculumNodes.findOne({ _id: parsed._id });
      if (existing) {
        return reply.code(409).send({
          error: `Curriculum node ${parsed._id} already exists.`,
        });
      }

      const now = new Date();
      const nowIso = now.toISOString();

      let initialStatus: "available" | "locked" = "available";
      if (parsed.prerequisites.length > 0) {
        const prereqProgress = await cols.userProgress
          .find({ _id: { $in: parsed.prerequisites } })
          .toArray();
        const prereqMap = new Map(prereqProgress.map((p) => [p._id, p.status]));
        const allMet = parsed.prerequisites.every((pid) => {
          const st = prereqMap.get(pid);
          return st === "mastered" || st === "virtual_passed";
        });
        initialStatus = allMet ? "available" : "locked";
      }

      const progress: UserProgress = {
        _id: parsed._id,
        status: initialStatus,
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
      };

      await cols.curriculumNodes.insertOne(parsed);
      await cols.userProgress.insertOne(progress);
      const { profile } = await recomputeAndPersistSnapshot(db, now);

      return reply.code(201).send({
        node: parsed,
        progress,
        masterySnapshot: profile.masterySnapshot,
      });
    }
  );

  app.delete<{ Params: { nodeId: string } }>(
    "/api/manage/nodes/:nodeId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const delRes = await cols.curriculumNodes.deleteOne({ _id: nodeId });
      if (delRes.deletedCount === 0) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      await Promise.all([
        cols.userProgress.deleteOne({ _id: nodeId }),
        cols.curriculumNodes.updateMany(
          { prerequisites: nodeId },
          { $pull: { prerequisites: nodeId } }
        ),
      ]);

      const { profile } = await recomputeAndPersistSnapshot(db);
      return reply.send({
        deleted: true,
        nodeId,
        masterySnapshot: profile.masterySnapshot,
      });
    }
  );

  app.put<{ Params: { phase: string } }>(
    "/api/manage/phases/:phase",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const phaseNum = Number(request.params.phase);
      if (!Number.isInteger(phaseNum) || phaseNum < 0 || phaseNum > 7) {
        return reply.code(400).send({ error: "Phase must be an integer 0..7." });
      }
      const rawBody =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};
      if (rawBody.phase !== undefined && rawBody.phase !== phaseNum) {
        return reply.code(400).send({
          error: `Body phase (${String(rawBody.phase)}) does not match URL phase (${phaseNum}).`,
        });
      }

      const parsed = PhaseDefinitionSchema.parse({
        ...rawBody,
        phase: phaseNum,
      });
      await cols.curriculumPhases.replaceOne(
        { _id: `phase_${phaseNum}` },
        parsed,
        { upsert: true }
      );

      return reply.send({ phase: parsed });
    }
  );

  app.put<{ Params: { sku: string } }>(
    "/api/manage/parts/:sku",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { sku } = request.params;
      const rawBody =
        typeof request.body === "object" && request.body !== null
          ? (request.body as Record<string, unknown>)
          : {};
      if (rawBody.sku !== undefined && rawBody.sku !== sku) {
        return reply.code(400).send({
          error: `Body sku (${String(rawBody.sku)}) does not match URL sku (${sku}).`,
        });
      }

      const parsed = CatalogPartSchema.parse({ ...rawBody, sku });
      await cols.partsCatalog.replaceOne({ _id: parsed.sku }, parsed, {
        upsert: true,
      });

      return reply.send({ part: parsed });
    }
  );

  app.delete<{ Params: { sku: string } }>(
    "/api/manage/parts/:sku",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { sku } = request.params;
      const delRes = await cols.partsCatalog.deleteOne({ _id: sku });
      if (delRes.deletedCount === 0) {
        return reply.code(404).send({ error: "Catalog part not found" });
      }
      return reply.send({ deleted: true, sku });
    }
  );

  app.post(
    "/api/manage/reset-defaults",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      await seedDatabase(db, new Date(), { forceReset: true });
      const [phaseDocs, nodes, partDocs, { profile }] = await Promise.all([
        cols.curriculumPhases.find({}).sort({ phase: 1 }).toArray(),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.partsCatalog.find({}).sort({ category: 1, name: 1 }).toArray(),
        recomputeAndPersistSnapshot(db),
      ]);

      return reply.send({
        phases: phaseDocs.map((doc) => stripId(doc)),
        nodes,
        parts: partDocs.map((doc) => stripId(doc)),
        masterySnapshot: profile.masterySnapshot,
      });
    }
  );
}
