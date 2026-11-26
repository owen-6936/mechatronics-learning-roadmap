import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";

describe("Milestone 6: JSON Bench Backup Export & Idempotent Import", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m6-bench-password";
  const testDbName = "mechatronics_m6_test";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m6_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m6-test-jwt-secret-at-least-32-chars",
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
  });

  it("rejects unauthenticated backup export/import and invalid import schemas", async () => {
    const unauthExport = await app.inject({
      method: "GET",
      url: "/api/profile/export",
    });
    expect(unauthExport.statusCode).toBe(401);

    const unauthImport = await app.inject({
      method: "POST",
      url: "/api/profile/import",
      payload: {},
    });
    expect(unauthImport.statusCode).toBe(401);

    const badImport = await app.inject({
      method: "POST",
      url: "/api/profile/import",
      headers: { cookie: authCookie },
      payload: { schemaVersion: 99 },
    });
    expect(badImport.statusCode).toBe(400);
  });

  it("exports full bench snapshot and imports profile, progress & logs idempotently", async () => {
    const cols = getCollections(db);
    await cols.engineeringLogs.insertOne({
      nodeId: "node_p0_multimeter",
      title: "M6 Export Baseline Log",
      entryType: "bench_proof",
      markdown: "Confirmed 3.30V LDO output.",
      attachments: [],
      tags: ["phase_0"],
      createdAt: "2026-11-26T20:00:00.000Z",
      updatedAt: "2026-11-26T20:00:00.000Z",
    });

    const exportRes = await app.inject({
      method: "GET",
      url: "/api/profile/export",
      headers: { cookie: authCookie },
    });
    expect(exportRes.statusCode).toBe(200);
    const snapshot = exportRes.json();
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.userProgress).toHaveLength(30);
    expect(snapshot.engineeringLogs).toHaveLength(1);

    // Mutate snapshot fields & clear logs locally to test restore
    snapshot.profile.displayName = "Owen Restored";
    snapshot.profile.settings.dailyGoalMinutes = 90;
    snapshot.profile.settings.preferredFramework = "platformio-arduino";
    const mmProg = snapshot.userProgress.find(
      (p: { _id: string }) => p._id === "node_p0_multimeter"
    );
    mmProg.notes = "Restored DMM bench note";
    await cols.engineeringLogs.deleteMany({});

    const importFirst = await app.inject({
      method: "POST",
      url: "/api/profile/import",
      headers: { cookie: authCookie },
      payload: snapshot,
    });
    expect(importFirst.statusCode).toBe(200);
    expect(importFirst.json().imported.progressCount).toBe(30);
    expect(importFirst.json().imported.logsCount).toBe(1);
    expect(importFirst.json().profile.displayName).toBe("Owen Restored");
    expect(importFirst.json().profile.settings.dailyGoalMinutes).toBe(90);

    // Second identical import must remain idempotent (no duplicate engineering logs)
    const importSecond = await app.inject({
      method: "POST",
      url: "/api/profile/import",
      headers: { cookie: authCookie },
      payload: snapshot,
    });
    expect(importSecond.statusCode).toBe(200);
    expect(await cols.engineeringLogs.countDocuments({})).toBe(1);
    const restoredNode = await cols.userProgress.findOne({
      _id: "node_p0_multimeter",
    });
    expect(restoredNode?.notes).toBe("Restored DMM bench note");
  });
});
