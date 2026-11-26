import Fastify, { type FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import type { Db } from "mongodb";
import { ZodError } from "zod";
import type { AppEnv } from "./config/env.js";
import { registerAuthPlugin } from "./auth/authPlugin.js";
import { registerProfileRoutes } from "./routes/profile.js";
import { registerCurriculumRoutes } from "./routes/curriculum.js";

export interface BuildAppOptions {
  env: AppEnv;
  db: Db;
  logger?: boolean;
}

export async function buildApp(
  options: BuildAppOptions
): Promise<FastifyInstance> {
  const { env, db, logger = false } = options;
  const app = Fastify({ logger });

  await app.register(fastifyCors, {
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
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

  await registerAuthPlugin(app, env);
  await registerProfileRoutes(app, db);
  await registerCurriculumRoutes(app, db);

  return app;
}
