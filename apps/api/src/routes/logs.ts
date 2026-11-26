import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { ObjectId, type Db } from "mongodb";
import { z } from "zod";
import type { EngineeringLog } from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import type { MediaStorage } from "../services/mediaStorage.js";

const CreateLogJsonSchema = z.object({
  nodeId: z.string().min(1),
  title: z.string().min(1).max(160),
  entryType: z.enum([
    "bench_proof",
    "schematic_note",
    "firmware_note",
    "postmortem",
  ]),
  markdown: z.string().min(1).max(20000),
  measurements: z
    .object({
      voltageV: z.number().optional(),
      currentA: z.number().optional(),
      temperatureC: z.number().optional(),
      notes: z.string().optional(),
    })
    .optional(),
  tags: z.array(z.string()).default([]),
});

export async function registerLogRoutes(
  app: FastifyInstance,
  db: Db,
  mediaStorage: MediaStorage
): Promise<void> {
  const cols = getCollections(db);

  app.get<{
    Querystring: { nodeId?: string; entryType?: string; tag?: string };
  }>(
    "/api/logs",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const filter: Record<string, unknown> = {};
      if (request.query.nodeId) filter.nodeId = request.query.nodeId;
      if (request.query.entryType) filter.entryType = request.query.entryType;
      if (request.query.tag) filter.tags = request.query.tag;

      const entries = await cols.engineeringLogs
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      return reply.send({ entries });
    }
  );

  app.post(
    "/api/logs",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const nowIso = new Date().toISOString();

      if (request.isMultipart()) {
        const fields: Record<string, string> = {};
        const attachments: EngineeringLog["attachments"] = [];

        for await (const part of request.parts()) {
          if (part.type === "file") {
            const buf = await part.toBuffer();
            if (buf.length > 0) {
              const saved = await mediaStorage.save(buf, part.mimetype);
              attachments.push({
                url: saved.url,
                mimeType: saved.mimeType,
                caption: part.filename,
              });
            }
          } else {
            fields[part.fieldname] = String(part.value ?? "");
          }
        }

        const parsed = CreateLogJsonSchema.parse({
          nodeId: fields.nodeId,
          title: fields.title,
          entryType: fields.entryType || "firmware_note",
          markdown: fields.markdown,
          tags: fields.tags
            ? fields.tags
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
          measurements:
            fields.voltageV || fields.currentA || fields.temperatureC
              ? {
                  ...(fields.voltageV ? { voltageV: Number(fields.voltageV) } : {}),
                  ...(fields.currentA ? { currentA: Number(fields.currentA) } : {}),
                  ...(fields.temperatureC
                    ? { temperatureC: Number(fields.temperatureC) }
                    : {}),
                }
              : undefined,
        });

        const doc: EngineeringLog = {
          ...parsed,
          attachments,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const res = await cols.engineeringLogs.insertOne(doc);
        return reply.code(201).send({
          entry: { ...doc, _id: res.insertedId.toString() },
        });
      }

      const body = CreateLogJsonSchema.parse(request.body);
      const doc: EngineeringLog = {
        ...body,
        attachments: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const res = await cols.engineeringLogs.insertOne(doc);
      return reply.code(201).send({
        entry: { ...doc, _id: res.insertedId.toString() },
      });
    }
  );

  app.delete<{ Params: { logId: string } }>(
    "/api/logs/:logId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { logId } = request.params;
      if (!ObjectId.isValid(logId)) {
        return reply.code(400).send({ error: "Invalid log ID" });
      }
      const res = await cols.engineeringLogs.deleteOne({
        _id: new ObjectId(logId) as unknown as string,
      });
      if (res.deletedCount === 0) {
        return reply.code(404).send({ error: "Log entry not found" });
      }
      return reply.send({ deleted: true });
    }
  );

  app.get<{ Params: { filename: string } }>(
    "/api/media/:filename",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const safePath = mediaStorage.resolveSafePath(request.params.filename);
      try {
        await stat(safePath);
      } catch {
        return reply.code(404).send({ error: "Media file not found" });
      }

      const ext = safePath.split(".").pop()?.toLowerCase();
      const mime =
        ext === "png"
          ? "image/png"
          : ext === "jpg"
            ? "image/jpeg"
            : ext === "webp"
              ? "image/webp"
              : ext === "mp4"
                ? "video/mp4"
                : ext === "webm"
                  ? "video/webm"
                  : ext === "json"
                    ? "application/json"
                    : "text/plain";

      reply.type(mime);
      return reply.send(createReadStream(safePath));
    }
  );
}
