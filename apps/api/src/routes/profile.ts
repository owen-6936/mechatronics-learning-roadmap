import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { z } from "zod";
import {
  BenchBackupSchema,
  DomainKeySchema,
  DreamProjectIdSchema,
  GrowthTimelineResponseSchema,
  InventoryItemSchema,
  ProfileSettingsSchema,
  STARTER_PARTS_CATALOG,
  createInitialFsrsCard,
  evaluateNodeHardwareReadiness,
  type Profile,
  type UserProgress,
} from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import { buildInitialProfile } from "../db/seed.js";
import { recomputeAndPersistSnapshot } from "../services/masteryService.js";

const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  targetDreamProjects: z.array(DreamProjectIdSchema).min(1).optional(),
  settings: ProfileSettingsSchema.partial().optional(),
});

const UpdateInventorySchema = z.object({
  inventory: z.array(InventoryItemSchema),
});

const StartSprintSchema = z.object({
  domain: DomainKeySchema,
  durationDays: z.number().int().min(1).max(14).default(7),
});

const ResetProgressSchema = z.object({
  clearNotes: z.boolean().default(false),
  clearBuildLogs: z.boolean().default(false),
  resetInventory: z.boolean().default(false),
});

export async function registerProfileRoutes(
  app: FastifyInstance,
  db: Db
): Promise<void> {
  const cols = getCollections(db);

  app.get(
    "/api/profile",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const { profile } = await recomputeAndPersistSnapshot(db);
      return reply.send(profile);
    }
  );

  app.patch(
    "/api/profile",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = UpdateProfileSchema.parse(request.body);
      const current = await cols.profile.findOne({ _id: "solo_profile" });
      if (!current) {
        return reply.code(404).send({ error: "Profile not found" });
      }

      const nextSettings = body.settings
        ? { ...current.settings, ...body.settings }
        : current.settings;

      const updateFields: Record<string, unknown> = {
        updatedAt: new Date().toISOString(),
        settings: nextSettings,
      };
      if (body.displayName !== undefined) {
        updateFields.displayName = body.displayName;
      }
      if (body.targetDreamProjects !== undefined) {
        updateFields.targetDreamProjects = body.targetDreamProjects;
      }

      await cols.profile.updateOne(
        { _id: "solo_profile" },
        { $set: updateFields }
      );
      const { profile } = await recomputeAndPersistSnapshot(db);
      return reply.send(profile);
    }
  );

  app.get(
    "/api/inventory/catalog",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const partDocs = await cols.partsCatalog
        .find({})
        .sort({ category: 1, name: 1 })
        .toArray();
      const parts =
        partDocs.length > 0
          ? partDocs.map(({ _id: _omit, ...rest }) => rest)
          : STARTER_PARTS_CATALOG;
      return reply.send({ parts });
    }
  );

  app.put(
    "/api/profile/inventory",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = UpdateInventorySchema.parse(request.body);
      const current = await cols.profile.findOne({ _id: "solo_profile" });
      if (!current) {
        return reply.code(404).send({ error: "Profile not found" });
      }

      const nowIso = new Date().toISOString();
      await cols.profile.updateOne(
        { _id: "solo_profile" },
        {
          $set: {
            inventory: body.inventory,
            updatedAt: nowIso,
          },
        }
      );

      const [{ profile }, nodes] = await Promise.all([
        recomputeAndPersistSnapshot(db),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
      ]);

      const readinessSummary = nodes.map((node) => ({
        nodeId: node._id,
        title: node.title,
        phase: node.phase,
        ...evaluateNodeHardwareReadiness(
          node,
          body.inventory,
          profile.settings.hardwareAccessMode
        ),
      }));

      return reply.send({
        inventory: body.inventory,
        readinessSummary,
        profile,
      });
    }
  );

  app.post(
    "/api/sprints/start",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = StartSprintSchema.parse(request.body);
      const now = new Date();
      const endsAt = new Date(
        now.getTime() + body.durationDays * 24 * 60 * 60 * 1000
      );

      // Pick highest-weight incomplete node in that domain as Sprint Boss
      const [allNodes, progressList] = await Promise.all([
        cols.curriculumNodes.find({}).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);
      const progressMap = new Map(progressList.map((p) => [p._id, p]));
      const sprintBoss = allNodes
        .filter(
          (n) =>
            n.domainWeights[body.domain] >= 0.2 &&
            progressMap.get(n._id)?.status !== "mastered"
        )
        .sort(
          (a, b) =>
            b.domainWeights[body.domain] - a.domainWeights[body.domain] ||
            a.phase - b.phase
        )[0];

      const sprint = {
        domain: body.domain,
        startedAt: now.toISOString(),
        endsAt: endsAt.toISOString(),
        sprintBossNodeId: sprintBoss?._id,
        sprintBossCompleted: false,
      };

      await cols.profile.updateOne(
        { _id: "solo_profile" },
        {
          $set: {
            activeFocusedSprint: sprint,
            updatedAt: now.toISOString(),
          },
        }
      );

      return reply.send({ activeFocusedSprint: sprint });
    }
  );

  app.post(
    "/api/sprints/cancel",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      await cols.profile.updateOne(
        { _id: "solo_profile" },
        {
          $set: {
            activeFocusedSprint: null,
            updatedAt: new Date().toISOString(),
          },
        }
      );
      return reply.send({ activeFocusedSprint: null });
    }
  );

  app.get(
    "/api/profile/export",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const { profile } = await recomputeAndPersistSnapshot(db);
      const [
        userProgress,
        rawLogs,
        rawReviewLogs,
        curriculumNodes,
        rawPhases,
        rawParts,
      ] = await Promise.all([
        cols.userProgress.find({}).toArray(),
        cols.engineeringLogs.find({}).sort({ createdAt: -1 }).toArray(),
        cols.reviewLogs.find({}).sort({ reviewedAt: -1 }).limit(500).toArray(),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.curriculumPhases.find({}).sort({ phase: 1 }).toArray(),
        cols.partsCatalog.find({}).sort({ category: 1, name: 1 }).toArray(),
      ]);

      const engineeringLogs = rawLogs.map((doc) => ({
        ...doc,
        ...(doc._id ? { _id: String(doc._id) } : {}),
      }));
      const reviewLogs = rawReviewLogs.map((doc) => ({
        ...doc,
        ...(doc._id ? { _id: String(doc._id) } : {}),
      }));
      const curriculumPhases = rawPhases.map(({ _id: _omit, ...rest }) => rest);
      const partsCatalog = rawParts.map(({ _id: _omit, ...rest }) => rest);

      const backup = BenchBackupSchema.parse({
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        profile,
        userProgress,
        engineeringLogs,
        reviewLogs,
        ...(curriculumNodes.length > 0 ? { curriculumNodes } : {}),
        ...(curriculumPhases.length > 0 ? { curriculumPhases } : {}),
        ...(partsCatalog.length > 0 ? { partsCatalog } : {}),
      });

      return reply.send(backup);
    }
  );

  app.post(
    "/api/profile/import",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const backup = BenchBackupSchema.parse(request.body);
      const nowIso = new Date().toISOString();

      await cols.profile.updateOne(
        { _id: "solo_profile" },
        {
          $set: {
            displayName: backup.profile.displayName,
            targetDreamProjects: backup.profile.targetDreamProjects,
            settings: backup.profile.settings,
            inventory: backup.profile.inventory,
            activeFocusedSprint: backup.profile.activeFocusedSprint,
            gamification: backup.profile.gamification,
            updatedAt: nowIso,
          },
        }
      );

      if (backup.curriculumNodes && backup.curriculumNodes.length > 0) {
        for (const node of backup.curriculumNodes) {
          await cols.curriculumNodes.replaceOne({ _id: node._id }, node, {
            upsert: true,
          });
        }
      }

      if (backup.curriculumPhases && backup.curriculumPhases.length > 0) {
        for (const phase of backup.curriculumPhases) {
          await cols.curriculumPhases.replaceOne(
            { _id: `phase_${phase.phase}` },
            phase,
            { upsert: true }
          );
        }
      }

      if (backup.partsCatalog && backup.partsCatalog.length > 0) {
        for (const part of backup.partsCatalog) {
          await cols.partsCatalog.replaceOne({ _id: part.sku }, part, {
            upsert: true,
          });
        }
      }

      for (const prog of backup.userProgress) {
        await cols.userProgress.replaceOne({ _id: prog._id }, prog, {
          upsert: true,
        });
      }

      for (const entry of backup.engineeringLogs) {
        const { _id: _omitId, ...entryWithoutId } = entry;
        await cols.engineeringLogs.updateOne(
          {
            nodeId: entry.nodeId,
            title: entry.title,
            createdAt: entry.createdAt,
          },
          { $setOnInsert: entryWithoutId },
          { upsert: true }
        );
      }

      const { profile } = await recomputeAndPersistSnapshot(db);
      return reply.send({
        imported: {
          progressCount: backup.userProgress.length,
          logsCount: backup.engineeringLogs.length,
        },
        profile,
      });
    }
  );

  app.get(
    "/api/profile/timeline",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const { profile } = await recomputeAndPersistSnapshot(db);
      const recentReviews = await cols.reviewLogs
        .find({})
        .sort({ reviewedAt: -1 })
        .limit(60)
        .toArray();

      const chronological = [...recentReviews].reverse().map((log) => ({
        timestamp: log.reviewedAt,
        cmi: log.cmiAfter,
        programming: log.domainScoresAfter.programming,
        electrical: log.domainScoresAfter.electrical,
        mechanical: log.domainScoresAfter.mechanical,
        math: log.domainScoresAfter.math,
        physics: log.domainScoresAfter.physics,
      }));

      const snap = profile.masterySnapshot;
      const livePoint = {
        timestamp: snap.computedAt,
        cmi: snap.cmiScore,
        programming: snap.pillars.programming.score,
        electrical: snap.pillars.electrical.score,
        mechanical: snap.pillars.mechanical.score,
        math: snap.foundations.math.score,
        physics: snap.foundations.physics.score,
      };

      const points =
        chronological.length > 0 &&
        chronological[chronological.length - 1].timestamp === livePoint.timestamp
          ? chronological
          : [...chronological, livePoint];

      return reply.send(GrowthTimelineResponseSchema.parse({ points }));
    }
  );

  app.post(
    "/api/profile/reset-progress",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = ResetProgressSchema.parse(request.body ?? {});
      const now = new Date();
      const nowIso = now.toISOString();

      const [existingProfile, activeNodes, existingProgress] = await Promise.all([
        cols.profile.findOne({ _id: "solo_profile" }),
        cols.curriculumNodes.find({}).sort({ phase: 1, order: 1 }).toArray(),
        cols.userProgress.find({}).toArray(),
      ]);

      const notesByNodeId = new Map(
        existingProgress.map((p) => [p._id, p.notes ?? ""])
      );

      const baseProfile = buildInitialProfile(now);
      const resetProfile: Profile = {
        ...baseProfile,
        ...(existingProfile
          ? {
              displayName: existingProfile.displayName,
              targetDreamProjects: existingProfile.targetDreamProjects,
              settings: existingProfile.settings,
              inventory: body.resetInventory
                ? baseProfile.inventory
                : existingProfile.inventory,
            }
          : {}),
        activeFocusedSprint: null,
        updatedAt: nowIso,
      };

      await Promise.all([
        cols.profile.replaceOne({ _id: "solo_profile" }, resetProfile, {
          upsert: true,
        }),
        cols.testAttempts.deleteMany({}),
        cols.reviewLogs.deleteMany({}),
        db.collection("exam_sessions").deleteMany({}),
        ...(body.clearBuildLogs ? [cols.engineeringLogs.deleteMany({})] : []),
      ]);

      await cols.userProgress.deleteMany({});
      const freshProgress: UserProgress[] = activeNodes.map((node) => ({
        _id: node._id,
        status: node.prerequisites.length === 0 ? "available" : "locked",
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
        notes: body.clearNotes ? "" : notesByNodeId.get(node._id) ?? "",
        updatedAt: nowIso,
      }));

      if (freshProgress.length > 0) {
        await cols.userProgress.insertMany(freshProgress, { ordered: false });
      }

      const { profile } = await recomputeAndPersistSnapshot(db, now);
      return reply.send({
        ok: true,
        resetAt: nowIso,
        nodesReset: freshProgress.length,
        profile,
      });
    }
  );
}
