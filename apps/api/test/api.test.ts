import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";
import { R2MediaStorage } from "../src/services/mediaStorage.js";

describe("Mechatronics API Integration", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "test-bench-password-123";
  const testDbName = "mechatronics_test";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "test-jwt-secret-at-least-32-chars-long",
    });

    const conn = await connectMongo(env.MONGODB_URI, env.MONGODB_DB_NAME);
    client = conn.client;
    db = conn.db;

    await db.dropDatabase();
    await ensureIndexes(db);
    await seedDatabase(db);

    app = await buildApp({ env, db });
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) await db.dropDatabase();
    if (client) await client.close();
  });

  it("returns 200 on /api/health and 401 when unauthenticated", async () => {
    const healthRes = await app.inject({
      method: "GET",
      url: "/api/health",
    });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.json()).toEqual({ ok: true, db: "connected" });

    const profileRes = await app.inject({
      method: "GET",
      url: "/api/profile",
    });
    expect(profileRes.statusCode).toBe(401);
  });

  it("authenticates single-user login with HttpOnly JWT cookie and rejects wrong password", async () => {
    const badRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { password: "wrong-password" },
    });
    expect(badRes.statusCode).toBe(401);

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { password: testPassword },
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json()).toEqual({
      authenticated: true,
      userId: "solo_profile",
    });

    const setCookieHeader = loginRes.headers["set-cookie"];
    const cookieStr = Array.isArray(setCookieHeader)
      ? setCookieHeader[0]
      : setCookieHeader;
    expect(cookieStr).toContain("mechatronics_session=");
    expect(cookieStr).toContain("HttpOnly");
    authCookie = cookieStr!.split(";")[0];

    const meRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: authCookie },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json()).toEqual({
      authenticated: true,
      userId: "solo_profile",
    });
  });

  it("returns all 30 seeded curriculum nodes, phases, and mastery snapshot", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/curriculum",
      headers: { cookie: authCookie },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.phases).toHaveLength(8);
    expect(body.nodes).toHaveLength(30);
    expect(body.masterySnapshot.cmiScore).toBeGreaterThanOrEqual(1);

    const soldering = body.nodes.find(
      (n: { _id: string }) => n._id === "node_p0_soldering"
    );
    const drone = body.nodes.find(
      (n: { _id: string }) => n._id === "node_p5_boss_drone_flight"
    );
    expect(soldering.progress.status).toBe("available");
    expect(drone.progress.status).toBe("locked");
  });

  it("persists notes & preflight checks and preserves user data across idempotent re-seeding", async () => {
    const noteRes = await app.inject({
      method: "PATCH",
      url: "/api/progress/node_p1_mosfet_switching/notes",
      headers: { cookie: authCookie },
      payload: {
        notes: "Remember 100k pull-down on gate so fan stays off during ESP32 boot.",
      },
    });
    expect(noteRes.statusCode).toBe(200);
    expect(noteRes.json().progress.notes).toContain("100k pull-down");

    const badPreflight = await app.inject({
      method: "POST",
      url: "/api/progress/node_p1_mosfet_switching/preflight",
      headers: { cookie: authCookie },
      payload: { checkedIds: ["pf_mosfet_v_gnd"] },
    });
    expect(badPreflight.statusCode).toBe(400);

    const goodPreflight = await app.inject({
      method: "POST",
      url: "/api/progress/node_p1_mosfet_switching/preflight",
      headers: { cookie: authCookie },
      payload: {
        checkedIds: [
          "pf_mosfet_v_gnd",
          "pf_mosfet_flyback",
          "pf_mosfet_common_gnd",
        ],
      },
    });
    expect(goodPreflight.statusCode).toBe(200);
    expect(goodPreflight.json().progress.preFlightCompleted).toBe(true);

    // Re-seed idempotently and confirm notes & count remain intact
    const reseed = await seedDatabase(db);
    expect(reseed.nodesUpserted).toBe(30);
    expect(reseed.progressInserted).toBe(0);
    expect(reseed.profileCreated).toBe(false);

    const cols = getCollections(db);
    const saved = await cols.userProgress.findOne({
      _id: "node_p1_mosfet_switching",
    });
    expect(saved?.notes).toContain("100k pull-down");
    expect(await cols.curriculumNodes.countDocuments()).toBe(30);
  });

  it("updates hardware inventory and flips MOSFET node from virtual_sandbox to bench_ready", async () => {
    const beforeNode = await app.inject({
      method: "GET",
      url: "/api/curriculum/node_p1_mosfet_switching",
      headers: { cookie: authCookie },
    });
    expect(beforeNode.statusCode).toBe(200);
    expect(beforeNode.json().hardwareReadiness.status).toBe("virtual_sandbox");

    const invRes = await app.inject({
      method: "PUT",
      url: "/api/profile/inventory",
      headers: { cookie: authCookie },
      payload: {
        inventory: [
          { sku: "esp32_s3_n8r8", name: "ESP32-S3", category: "mcu", quantity: 1 },
          { sku: "mosfet_n_chan", name: "IRLZ44N", category: "switching", quantity: 4 },
          { sku: "flyback_diode_1n5819", name: "1N5819", category: "switching", quantity: 10 },
          { sku: "dc_fan_12v", name: "12V Fan", category: "actuator", quantity: 1 },
        ],
      },
    });
    expect(invRes.statusCode).toBe(200);
    const mosfetSummary = invRes
      .json()
      .readinessSummary.find(
        (r: { nodeId: string }) => r.nodeId === "node_p1_mosfet_switching"
      );
    expect(mosfetSummary.status).toBe("bench_ready");
  });

  it("starts and cancels a 7-day Focused Sprint and clears session on logout", async () => {
    const sprintRes = await app.inject({
      method: "POST",
      url: "/api/sprints/start",
      headers: { cookie: authCookie },
      payload: { domain: "mechanical", durationDays: 7 },
    });
    expect(sprintRes.statusCode).toBe(200);
    expect(sprintRes.json().activeFocusedSprint.domain).toBe("mechanical");

    const cancelRes = await app.inject({
      method: "POST",
      url: "/api/sprints/cancel",
      headers: { cookie: authCookie },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().activeFocusedSprint).toBeNull();

    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie: authCookie },
    });
    expect(logoutRes.statusCode).toBe(200);
    expect(logoutRes.json()).toEqual({ authenticated: false });
  });

  it("emits SameSite=None; Secure cookies when COOKIE_SAME_SITE=none for cross-origin Vercel/Render deploys", async () => {
    const crossSiteEnv = loadEnv({
      NODE_ENV: "production",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "cross-site-jwt-secret-at-least-32-chars",
      COOKIE_SAME_SITE: "none",
    });

    const crossApp = await buildApp({ env: crossSiteEnv, db });
    await crossApp.ready();
    try {
      const loginRes = await crossApp.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { password: testPassword },
      });
      expect(loginRes.statusCode).toBe(200);
      const rawCookie = loginRes.headers["set-cookie"];
      const setCookie = Array.isArray(rawCookie) ? rawCookie[0] : rawCookie;
      expect(setCookie).toContain("SameSite=None");
      expect(setCookie).toContain("Secure");
      expect(setCookie).toContain("HttpOnly");

      const logoutRes = await crossApp.inject({
        method: "POST",
        url: "/api/auth/logout",
      });
      const rawClear = logoutRes.headers["set-cookie"];
      const clearCookie = Array.isArray(rawClear) ? rawClear[0] : rawClear;
      expect(clearCookie).toContain("SameSite=None");
      expect(clearCookie).toContain("Secure");
    } finally {
      await crossApp.close();
    }
  });

  it("persists and streams media via Cloudflare R2MediaStorage behind JWT /api/media/:filename", async () => {
    const bucketObjects = new Map<
      string,
      { body: Buffer; contentType: string }
    >();

    const r2 = new R2MediaStorage({
      endpoint: "https://example-account.r2.cloudflarestorage.com",
      bucket: "mechatronics-bench",
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
      keyPrefix: "bench",
      client: {
        async send(command: unknown) {
          const cmd = command as {
            constructor?: { name?: string };
            input?: {
              Key?: string;
              Body?: Buffer;
              ContentType?: string;
            };
          };
          const key = cmd.input?.Key ?? "";
          if (cmd.constructor?.name === "PutObjectCommand") {
            bucketObjects.set(key, {
              body: cmd.input!.Body as Buffer,
              contentType: cmd.input?.ContentType ?? "application/octet-stream",
            });
            return {};
          }
          if (cmd.constructor?.name === "GetObjectCommand") {
            const obj = bucketObjects.get(key);
            if (!obj) {
              const err = new Error("NoSuchKey");
              err.name = "NoSuchKey";
              throw err;
            }
            return {
              Body: {
                async transformToByteArray() {
                  return new Uint8Array(obj.body);
                },
              },
              ContentType: obj.contentType,
              ContentLength: obj.body.length,
            };
          }
          return {};
        },
      },
    });

    const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const saved = await r2.save(payload, "image/png");
    expect(saved.url).toMatch(/^\/api\/media\/.+\.png$/);
    expect(bucketObjects.has(`bench/${saved.filename}`)).toBe(true);

    const r2Env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "r2-test-jwt-secret-at-least-32-chars",
    });

    const r2App = await buildApp({ env: r2Env, db, mediaStorage: r2 });
    await r2App.ready();
    try {
      const loginRes = await r2App.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { password: testPassword },
      });
      const cookie = (
        Array.isArray(loginRes.headers["set-cookie"])
          ? loginRes.headers["set-cookie"][0]
          : loginRes.headers["set-cookie"]
      )!.split(";")[0];

      const fetchOk = await r2App.inject({
        method: "GET",
        url: saved.url,
        headers: { cookie },
      });
      expect(fetchOk.statusCode).toBe(200);
      expect(fetchOk.headers["content-type"]).toContain("image/png");
      expect(Buffer.from(fetchOk.rawPayload)).toEqual(payload);

      const fetchMissing = await r2App.inject({
        method: "GET",
        url: "/api/media/does-not-exist.png",
        headers: { cookie },
      });
      expect(fetchMissing.statusCode).toBe(404);
    } finally {
      await r2App.close();
    }
  });
});
