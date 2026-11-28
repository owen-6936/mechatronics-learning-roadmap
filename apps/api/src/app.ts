import Fastify, { type FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyMultipart from "@fastify/multipart";
import type { Db } from "mongodb";
import { ZodError } from "zod";
import type { AppEnv } from "./config/env.js";
import { registerAuthPlugin } from "./auth/authPlugin.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { registerCurriculumRoutes } from "./routes/curriculum.js";
import { registerTestRoutes } from "./routes/tests.js";
import { registerReviewRoutes } from "./routes/reviews.js";
import { registerLogRoutes } from "./routes/logs.js";
import { registerAiRoutes } from "./routes/ai.js";
import { registerManageRoutes } from "./routes/manage.js";
import { registerSyncRoutes } from "./routes/sync.js";
import {
  createResilientAIProvider,
  type ResilientAIProvider,
} from "./services/aiProvider.js";
import {
  createMediaStorage,
  type MediaStorage,
} from "./services/mediaStorage.js";

export interface BuildAppOptions {
  env: AppEnv;
  db: Db;
  logger?: boolean;
  aiProvider?: ResilientAIProvider;
  mediaStorage?: MediaStorage;
}

export async function buildApp(
  options: BuildAppOptions
): Promise<FastifyInstance> {
  const { env, db, logger = false } = options;
  const app = Fastify({ logger });

  await app.register(fastifyCors, {
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });
  await app.register(fastifyMultipart, {
    limits: {
      fileSize: 15 * 1024 * 1024,
      files: 4,
    },
  });

  app.addHook("onSend", async (request, reply, payload) => {
    if (
      request.url.startsWith("/api/") &&
      !request.url.startsWith("/api/media/") &&
      !reply.hasHeader("Cache-Control")
    ) {
      reply.header("Cache-Control", "no-store");
    }
    return payload;
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: "Validation error",
        issues: error.issues,
      });
    }
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;
    const message =
      statusCode >= 500
        ? "Internal server error"
        : error instanceof Error
          ? error.message
          : "Request failed";
    return reply.code(statusCode).send({ error: message });
  });

  app.get("/api/health", async (_request, reply) => {
    try {
      await db.admin().ping();
      return reply.send({ ok: true, db: "connected" });
    } catch {
      return reply.code(503).send({ ok: false, db: "disconnected" });
    }
  });

  const mediaStorage = options.mediaStorage ?? createMediaStorage(env);
  const aiProvider = options.aiProvider ?? createResilientAIProvider(env);

  await registerAuthPlugin(app, env);
  await registerProfileRoutes(app, db);
  await registerCurriculumRoutes(app, db);
  await registerTestRoutes(app, db, mediaStorage, aiProvider);
  await registerReviewRoutes(app, db);
  await registerLogRoutes(app, db, mediaStorage);
  await registerAiRoutes(app, db, aiProvider);
  await registerManageRoutes(app, db);
  await registerSyncRoutes(app, db);

  return app;
}
