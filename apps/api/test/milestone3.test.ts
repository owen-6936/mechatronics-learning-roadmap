import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";

describe("Milestone 3: 5-Tier Testing, Docker g++ Sandbox, Penalties, FSRS & Engineering Log", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";
  let mediaDir = "";

  const testPassword = "m3-bench-password";
  const testDbName = "mechatronics_m3_test";

  beforeAll(async () => {
    mediaDir = await mkdtemp(path.join(os.tmpdir(), "mech-m3-uploads-"));
    const env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m3_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m3-test-jwt-secret-at-least-32-chars",
      MEDIA_STORAGE_DIR: mediaDir,
      AI_PROVIDER: "deterministic",
    });

    const conn = await connectMongo(env.MONGODB_URI, env.MONGODB_DB_NAME);
    client = conn.client;
    db = conn.db;

    await db.dropDatabase();
    await ensureIndexes(db);
    await seedDatabase(db);

    app = await buildApp({ env, db });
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
    if (mediaDir) await rm(mediaDir, { recursive: true, force: true });
  });

  it("grades concept drills, updates XP/streak, and masters node_p0_multimeter end-to-end", async () => {
    const sessionRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_multimeter/session?mode=standard",
      headers: { cookie: authCookie },
    });
    expect(sessionRes.statusCode).toBe(200);
    const session = sessionRes.json();
    expect(session.drillQuestions.length).toBeGreaterThanOrEqual(2);

    const shuntQ = session.drillQuestions.find(
      (q: { id: string; prompt: string }) => q.id === "q_param_shunt_drop"
    );
    const shuntMatch = shuntQ?.prompt.match(/(\d+)\s*mΩ.*?([\d.]+)\s*A/);
    const expectedMv = shuntMatch
      ? Number((Number(shuntMatch[1]) * Number(shuntMatch[2])).toFixed(1))
      : undefined;

    const conceptRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        seed: session.seed,
        answers: [
          { questionId: "q_dmm_10a_short", selectedOptionId: "b" },
          { questionId: "q_dmm_continuity", selectedOptionId: "a" },
          ...(expectedMv !== undefined
            ? [{ questionId: "q_param_shunt_drop", numericValue: expectedMv }]
            : []),
        ],
      },
    });
    expect(conceptRes.statusCode).toBe(200);
    expect(conceptRes.json().passed).toBe(true);
    expect(conceptRes.json().score).toBe(100);

    const vlabRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/virtual-lab",
      headers: { cookie: authCookie },
      payload: {
        checklistConfirmed: true,
        summary: "Simulated parallel voltage vs series ammeter shunt in Falstad.",
      },
    });
    expect(vlabRes.statusCode).toBe(200);
    expect(vlabRes.json().progress.status).toBe("virtual_passed");
    expect(vlabRes.json().unlockedNodeIds).toContain("node_p0_schematics");

    const feynmanRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/feynman",
      headers: { cookie: authCookie },
      payload: {
        explanation:
          "Voltmeters have high impedance in parallel while ammeters have a low resistance shunt in series so placing an ammeter in parallel causes a dead short. Continuity is always run unpowered.",
      },
    });
    expect(feynmanRes.statusCode).toBe(200);
    expect(feynmanRes.json().feynman.passed).toBe(true);

    // Requires physical HIL proof before mastered
    expect(feynmanRes.json().progress.status).toBe("virtual_passed");

    const hilRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/hil-proof",
      headers: { cookie: authCookie },
      payload: {
        voltageV: 12.04,
        currentA: 0.18,
        summary: "Verified 12V bench supply voltage and series fan current.",
      },
    });
    expect(hilRes.statusCode).toBe(200);
    expect(hilRes.json().progress.status).toBe("mastered");
  });

  it("triggers Magic Smoke instant-fail (0%) + Retake Lock and unlocks after 3 remedial drills", async () => {
    const smokeRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/schematic",
      headers: { cookie: authCookie },
      payload: {
        selectedHotspotIds: ["hs_gate_pulldown"], // misses flyback diode!
      },
    });
    expect(smokeRes.statusCode).toBe(200);
    expect(smokeRes.json().magicSmokeTriggered).toBe(true);
    expect(smokeRes.json().score).toBe(0);
    expect(smokeRes.json().progress.retakeLock).not.toBeNull();

    // Immediate retry must be blocked with 423 Locked
    const blockedRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/schematic",
      headers: { cookie: authCookie },
      payload: {
        selectedHotspotIds: ["hs_flyback_missing", "hs_gate_pulldown"],
      },
    });
    expect(blockedRes.statusCode).toBe(423);

    // Complete 3 remedial drills to unlock early
    for (let i = 0; i < 3; i++) {
      const remRes = await app.inject({
        method: "POST",
        url: "/api/tests/node_p1_mosfet_switching/remedial",
        headers: { cookie: authCookie },
        payload: {
          tag: "flyback_diode_required",
          answerOptionId: "root_cause_fix",
        },
      });
      expect(remRes.statusCode).toBe(200);
    }

    const retryRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/schematic",
      headers: { cookie: authCookie },
      payload: {
        selectedHotspotIds: ["hs_flyback_missing", "hs_gate_pulldown"],
      },
    });
    expect(retryRes.statusCode).toBe(200);
    expect(retryRes.json().passed).toBe(true);
    expect(retryRes.json().score).toBe(100);
  });

  it("compiles & grades C++ firmware fixes inside isolated Docker g++ sandbox", async () => {
    const sessionRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p2_toolchain_pointers/session",
      headers: { cookie: authCookie },
    });
    const starterCode: string = sessionRes.json().cppChallenge.starterCode;

    // Unmodified buggy code fails unit checks
    const failRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p2_toolchain_pointers/cpp",
      headers: { cookie: authCookie },
      payload: { code: starterCode },
    });
    expect(failRes.statusCode).toBe(200);
    expect(failRes.json().sandboxResult.available).toBe(true);
    expect(failRes.json().sandboxResult.compiled).toBe(true);
    expect(failRes.json().sandboxResult.passed).toBe(false);
    expect(failRes.json().sandboxResult.mistakeTags).toContain(
      "missing_volatile_keyword"
    );

    const fixedCode = `
#include <cstdint>
inline volatile bool g_isrReady = false;
inline bool waitForPulse(const volatile bool* flagPtr) { return *flagPtr; }
inline uint8_t setControlBit(uint8_t reg, uint8_t bitIndex) {
  return static_cast<uint8_t>(reg | (1u << bitIndex));
}
`;
    const passRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p2_toolchain_pointers/cpp",
      headers: { cookie: authCookie },
      payload: { code: fixedCode },
    });
    expect(passRes.statusCode).toBe(200);
    expect(passRes.json().sandboxResult.passed).toBe(true);
    expect(passRes.json().sandboxResult.score).toBe(100);
  }, 30000);

  it("verifies Wokwi diagram.json + serial output and supports FSRS reviews & Engineering Logs", async () => {
    const wokwiRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_boss_sandbox/virtual-lab",
      headers: { cookie: authCookie },
      payload: {
        serialOutput: "BOOT OK\nBTN_LED_OK\n",
        diagramJson: JSON.stringify({
          parts: [
            { type: "board-esp32-s3-devkitc-1" },
            { type: "wokwi-led" },
            { type: "wokwi-pushbutton" },
          ],
          connections: [["esp:4", "led1:A", "green"]],
        }),
      },
    });
    expect(wokwiRes.statusCode).toBe(200);
    expect(wokwiRes.json().passed).toBe(true);

    // Enforces Pre-Flight Safety Gate before HIL proof on MOSFET node
    const blockedHil = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/hil-proof",
      headers: { cookie: authCookie },
      payload: { summary: "Tested fan without preflight" },
    });
    expect(blockedHil.statusCode).toBe(400);

    // FSRS review writes immutable review_logs
    const reviewRes = await app.inject({
      method: "POST",
      url: "/api/reviews/node_p0_multimeter",
      headers: { cookie: authCookie },
      payload: { rating: 3 },
    });
    expect(reviewRes.statusCode).toBe(200);
    expect(reviewRes.json().reviewLog.rating).toBe(3);

    const cols = getCollections(db);
    expect(await cols.reviewLogs.countDocuments()).toBe(1);

    // Warmup, Mixed-Signal & Engineering Logs
    const warmupRes = await app.inject({
      method: "GET",
      url: "/api/reviews/warmup",
      headers: { cookie: authCookie },
    });
    expect(warmupRes.statusCode).toBe(200);
    expect(warmupRes.json().items.length).toBeGreaterThan(0);

    const mixedRes = await app.inject({
      method: "GET",
      url: "/api/reviews/mixed-signal",
      headers: { cookie: authCookie },
    });
    expect(mixedRes.statusCode).toBe(200);
    expect(mixedRes.json().items.length).toBeGreaterThan(0);

    const logCreate = await app.inject({
      method: "POST",
      url: "/api/logs",
      headers: { cookie: authCookie },
      payload: {
        nodeId: "node_p0_multimeter",
        title: "Calibrated bench meter probes",
        entryType: "schematic_note",
        markdown: "Measured 12.04V idle rail.",
        tags: ["bench", "phase_0"],
      },
    });
    expect(logCreate.statusCode).toBe(201);

    const logsList = await app.inject({
      method: "GET",
      url: "/api/logs",
      headers: { cookie: authCookie },
    });
    expect(logsList.statusCode).toBe(200);
    expect(logsList.json().entries.length).toBeGreaterThanOrEqual(2);
  });
});
