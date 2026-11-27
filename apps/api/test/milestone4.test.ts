import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";
import { createResilientAIProvider } from "../src/services/aiProvider.js";

describe("Milestone 4: AIProvider (LM Studio + Zod Fallback), Triage & Idempotent Sync", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m4-bench-password";
  const testDbName = "mechatronics_m4_test";

  let mockAiMode: "valid" | "malformed" | "offline" = "offline";

  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (mockAiMode === "offline") {
      throw new Error("ECONNREFUSED localhost:1234");
    }

    if (url.endsWith("/models")) {
      return new Response(
        JSON.stringify({ data: [{ id: "nvidia/nemotron-3-nano-4b" }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (mockAiMode === "malformed") {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ badField: 123 }) } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                passed: true,
                score: 94,
                missingConcepts: [],
                followUpQuestion: "Excellent explanation of high-Z voltmeter probing.",
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m4_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m4-test-jwt-secret-at-least-32-chars",
      AI_PROVIDER: "local",
      LM_STUDIO_URL: "http://localhost:1234/v1",
      LM_STUDIO_MODEL: "nvidia/nemotron-3-nano-4b",
      CLOUD_AI_API_KEY: "",
      CLOUD_AI_MODEL: "",
    });

    const conn = await connectMongo(env.MONGODB_URI, env.MONGODB_DB_NAME);
    client = conn.client;
    db = conn.db;

    await db.dropDatabase();
    await ensureIndexes(db);
    await seedDatabase(db);

    const aiProvider = createResilientAIProvider(env, mockFetch);
    app = await buildApp({ env, db, aiProvider });
    await app.ready();

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { password: testPassword },
    });
    const setCookieHeader = loginRes.headers["set-cookie"];
    const cookieStr = Array.isArray(setCookieHeader)
      ? setCookieHeader[0]
      : setCookieHeader;
    authCookie = cookieStr!.split(";")[0];
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) await db.dropDatabase();
    if (client) await client.close();
  });

  it("uses LM Studio when reachable+valid and falls back cleanly on Zod error or offline", async () => {
    // 1. Valid local LM Studio response
    mockAiMode = "valid";
    const statusOk = await app.inject({
      method: "GET",
      url: "/api/ai/status",
      headers: { cookie: authCookie },
    });
    expect(statusOk.statusCode).toBe(200);
    expect(statusOk.json().activeProvider).toBe("local");
    expect(statusOk.json().localModel).toBe("nvidia/nemotron-3-nano-4b");

    const localFeynman = await app.inject({
      method: "POST",
      url: "/api/ai/feynman/node_p0_multimeter",
      headers: { cookie: authCookie },
      payload: {
        explanation:
          "Voltmeters sit in parallel with high impedance; ammeters sit in series with a low-ohm shunt.",
      },
    });
    expect(localFeynman.statusCode).toBe(200);
    expect(localFeynman.json().feynman.provider).toBe("local");
    expect(localFeynman.json().feynman.score).toBe(94);

    // 2. Malformed JSON / Zod validation failure -> graceful fallback to deterministic
    mockAiMode = "malformed";
    const fallbackFeynman = await app.inject({
      method: "POST",
      url: "/api/ai/feynman/node_p0_multimeter",
      headers: { cookie: authCookie },
      payload: {
        explanation:
          "A voltmeter uses high impedance in parallel and an ammeter has a low resistance shunt in series so parallel causes a dead short. Continuity is run unpowered.",
      },
    });
    expect(fallbackFeynman.statusCode).toBe(200);
    expect(fallbackFeynman.json().feynman.provider).toBe("deterministic");
    expect(fallbackFeynman.json().feynman.passed).toBe(true);

    // 3. Offline LM Studio -> Socratic Triage + Dynamic Exam Mutation still work
    mockAiMode = "offline";
    const statusOffline = await app.inject({
      method: "GET",
      url: "/api/ai/status",
      headers: { cookie: authCookie },
    });
    expect(statusOffline.json().activeProvider).toBe("deterministic");

    const triageGround = await app.inject({
      method: "POST",
      url: "/api/ai/triage",
      headers: { cookie: authCookie },
      payload: {
        nodeId: "node_p1_mosfet_switching",
        symptom: "Fan spins weakly and ESP32 resets",
        completedChecks: {
          commonGround: false,
          railVoltage: false,
          continuity: false,
          serialMonitor: false,
        },
      },
    });
    expect(triageGround.statusCode).toBe(200);
    expect(triageGround.json().suspectedLayer).toBe("ground");

    const triagePower = await app.inject({
      method: "POST",
      url: "/api/ai/triage",
      headers: { cookie: authCookie },
      payload: {
        nodeId: "node_p1_mosfet_switching",
        symptom: "ESP32 brownout reset when fan turns on",
        completedChecks: {
          commonGround: true,
          railVoltage: true,
          continuity: true,
          serialMonitor: true,
        },
      },
    });
    expect(triagePower.statusCode).toBe(200);
    expect(triagePower.json().suspectedLayer).toBe("power");

    const mutateRes = await app.inject({
      method: "POST",
      url: "/api/ai/mutate-problem",
      headers: { cookie: authCookie },
      payload: { nodeId: "node_p1_ohms_kirchhoff", seed: "offline-seed-42" },
    });
    expect(mutateRes.statusCode).toBe(200);
    expect(mutateRes.json().scenarioPrompt).toContain("offline-seed-42");
  });

  it("processes offline /api/sync/batch idempotently without duplicating review_logs", async () => {
    const reviewEventId = randomUUID();
    const noteEventId = randomUUID();
    const preflightEventId = randomUUID();
    const nowIso = new Date().toISOString();

    const batchPayload = {
      events: [
        {
          clientEventId: reviewEventId,
          type: "review_submission",
          nodeId: "node_p0_multimeter",
          rating: 4,
          occurredAt: nowIso,
        },
        {
          clientEventId: noteEventId,
          type: "note_update",
          nodeId: "node_p1_mosfet_switching",
          notes: "Offline note synced after bench session.",
          occurredAt: nowIso,
        },
        {
          clientEventId: preflightEventId,
          type: "preflight_complete",
          nodeId: "node_p1_mosfet_switching",
          checkedIds: [
            "pf_mosfet_v_gnd",
            "pf_mosfet_flyback",
            "pf_mosfet_common_gnd",
          ],
          occurredAt: nowIso,
        },
      ],
    };

    const firstSync = await app.inject({
      method: "POST",
      url: "/api/sync/batch",
      headers: { cookie: authCookie },
      payload: batchPayload,
    });
    expect(firstSync.statusCode).toBe(200);
    expect(firstSync.json().processed).toBe(3);
    expect(firstSync.json().deduplicated).toBe(0);

    // Re-send exact same offline queue -> strictly idempotent
    const secondSync = await app.inject({
      method: "POST",
      url: "/api/sync/batch",
      headers: { cookie: authCookie },
      payload: batchPayload,
    });
    expect(secondSync.statusCode).toBe(200);
    expect(secondSync.json().processed).toBe(0);
    expect(secondSync.json().deduplicated).toBe(3);

    const cols = getCollections(db);
    expect(
      await cols.reviewLogs.countDocuments({ clientEventId: reviewEventId })
    ).toBe(1);
    const mosfetProg = await cols.userProgress.findOne({
      _id: "node_p1_mosfet_switching",
    });
    expect(mosfetProg?.notes).toContain("Offline note synced");
    expect(mosfetProg?.preFlightCompleted).toBe(true);
  });
});
