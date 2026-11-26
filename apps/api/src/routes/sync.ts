import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { SyncBatchRequestSchema } from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { processSyncBatch } from "../services/syncService.js";

export async function registerSyncRoutes(
  app: FastifyInstance,
  db: Db
): Promise<void> {
  app.post(
    "/api/sync/batch",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = SyncBatchRequestSchema.parse(request.body);
      const result = await processSyncBatch(db, body.events);
      return reply.send(result);
    }
  );
}
