import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";
import { createResilientAIProvider } from "../src/services/aiProvider.js";

describe("Milestone 5: Context-Aware AI Bench Copilot (/api/ai/chat)", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m5-bench-password";
  const testDbName = "mechatronics_m5_test";

  let mockAiMode: "valid" | "malformed" | "offline" = "offline";
  let lastCapturedPrompt = "";

  const mockFetch: typeof fetch = async (input, init) => {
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

    if (init?.body && typeof init.body === "string") {
      lastCapturedPrompt = init.body;
    }

    if (mockAiMode === "malformed") {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ oops: true }) } }],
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
                reply:
                  "Check whether your MOSFET gate has a pulldown resistor and a flyback diode across the inductive fan load before powering 12V.",
                contextSummary:
                  "Phase 1 · High-Current MOSFET Switching · schematic tab",
                suggestedPrompts: [
                  "Why does a floating gate conduct?",
                  "Confirm my 3-point Pre-Flight checks",
                ],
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
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m5_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m5-test-jwt-secret-at-least-32-chars",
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

  it("rejects unauthenticated and invalid payloads cleanly", async () => {
    const unauth = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      payload: {
        message: "Help me",
        context: { route: "/", section: "dashboard", pageTitle: "Dashboard" },
      },
    });
    expect(unauth.statusCode).toBe(401);

    const invalid = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      headers: { cookie: authCookie },
      payload: {
        message: "",
        context: { route: "/", section: "dashboard", pageTitle: "Dashboard" },
      },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it("forwards live node/tab/runtime state to LM Studio and degrades cleanly when offline", async () => {
    mockAiMode = "valid";
    lastCapturedPrompt = "";

    const localChat = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      headers: { cookie: authCookie },
      payload: {
        message: "What should I watch out for in this schematic?",
        context: {
          route: "/node/node_p1_mosfet_switching",
          section: "lesson",
          pageTitle: "Lesson Workspace",
          nodeId: "node_p1_mosfet_switching",
          nodeTitle: "High-Current MOSFET Switching, Flyback & Snubbers",
          activeTab: "schematic",
          hardwareMode: "hybrid",
        },
      },
    });

    expect(localChat.statusCode).toBe(200);
    expect(localChat.json().provider).toBe("local");
    expect(localChat.json().contextSummary).toContain("MOSFET");
    expect(lastCapturedPrompt).toContain("node_p1_mosfet_switching");
    expect(lastCapturedPrompt).toContain("schematic");
    expect(lastCapturedPrompt).toContain("cmiScore");

    // Malformed LM Studio JSON falls back cleanly to deterministic context engine
    mockAiMode = "malformed";
    const fallbackLesson = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      headers: { cookie: authCookie },
      payload: {
        message: "Check my missing BOM parts and give me a Socratic hint",
        context: {
          route: "/node/node_p1_mosfet_switching",
          section: "lesson",
          pageTitle: "Lesson Workspace",
          nodeId: "node_p1_mosfet_switching",
          activeTab: "schematic",
        },
      },
    });

    expect(fallbackLesson.statusCode).toBe(200);
    expect(fallbackLesson.json().provider).toBe("deterministic");
    expect(fallbackLesson.json().contextSummary).toContain("MOSFET");
    expect(fallbackLesson.json().contextSummary).toContain("schematic");
    expect(fallbackLesson.json().reply).toMatch(/BOM SKUs|Virtual Sandbox|MOSFET/i);

    // Offline Dashboard & Revision Hub with recent mistakeTags
    mockAiMode = "offline";
    const cols = getCollections(db);
    await cols.testAttempts.insertOne({
      nodeId: "node_p1_mosfet_switching",
      testType: "schematic_audit",
      mode: "standard",
      score: 0,
      passed: false,
      magicSmokeTriggered: true,
      hintsUsed: 0,
      mistakeTags: ["missing_flyback_diode"],
      submittedCodeOrAnswer: "none",
      createdAt: new Date().toISOString(),
    });

    const dashChat = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      headers: { cookie: authCookie },
      payload: {
        message: "Build my 30-minute study plan",
        context: {
          route: "/",
          section: "dashboard",
          pageTitle: "Dashboard",
        },
      },
    });
    expect(dashChat.statusCode).toBe(200);
    expect(dashChat.json().provider).toBe("deterministic");
    expect(dashChat.json().reply).toContain("missing_flyback_diode");
    expect(dashChat.json().contextSummary).toContain("CMI");

    const revChat = await app.inject({
      method: "POST",
      url: "/api/ai/chat",
      headers: { cookie: authCookie },
      payload: {
        message: "Drill my top mistake tags",
        context: {
          route: "/reviews",
          section: "revision",
          pageTitle: "Revision Hub",
          activeTab: "warmup",
        },
      },
    });
    expect(revChat.statusCode).toBe(200);
    expect(revChat.json().reply).toContain("missing_flyback_diode");
    expect(revChat.json().reply).toContain("warmup");
  });

  it("fails over cleanly from offline LM Studio to Cloud AI and parses markdown-fenced JSON", async () => {
    const cloudEnv = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m5_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m5-test-jwt-secret-at-least-32-chars",
      AI_PROVIDER: "local",
      LM_STUDIO_URL: "http://localhost:1234/v1",
      LM_STUDIO_MODEL: "nvidia/nemotron-3-nano-4b",
      CLOUD_AI_BASE_URL: "https://openrouter.ai/api/v1",
      CLOUD_AI_API_KEY: "test-openrouter-key",
      CLOUD_AI_MODEL: "nvidia/nemotron-3.5-super-vl:free",
    });

    const cloudFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.startsWith("http://localhost:1234")) {
        throw new Error("ECONNREFUSED localhost:1234");
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  "```json\n" +
                  JSON.stringify({
                    reply: "Verify your 12V flyback diode cathode faces +12V before PWM testing.",
                    contextSummary: "Phase 1 · MOSFET Switching · schematic tab",
                    suggestedPrompts: ["Check gate pulldown value"],
                  }) +
                  "\n```",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const provider = createResilientAIProvider(cloudEnv, cloudFetch);
    const status = await provider.getStatus();
    expect(status.localReachable).toBe(false);
    expect(status.cloudConfigured).toBe(true);
    expect(status.activeProvider).toBe("cloud");
    expect(status.cloudModel).toBe("nvidia/nemotron-3.5-super-vl:free");

    const chat = await provider.copilotChat({
      message: "Quick check before power on?",
      context: {
        route: "/node/node_p1_mosfet_switching",
        section: "lesson",
        pageTitle: "Lesson Workspace",
        nodeId: "node_p1_mosfet_switching",
        activeTab: "schematic",
      },
      runtime: {
        cmiScore: 10,
        currentClass: "Class I: Bench Apprentice",
        overdueReviewsCount: 0,
        revisionGateLocked: false,
        hardwareAccessMode: "hybrid",
        laggingDomain: null,
        leadingDomain: null,
        activeSprintDomain: null,
        ownedSkuCount: 1,
        recentMistakeTags: [],
      },
    });
    expect(chat.provider).toBe("cloud");
    expect(chat.reply).toContain("flyback diode");
  });
});
