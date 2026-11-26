import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";

describe("Milestone 7: Growth Timeline (/api/profile/timeline)", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m7-bench-password";
  const testDbName = "mechatronics_m7_test";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_m7_test",
      MONGODB_DB_NAME: testDbName,
      APP_PASSWORD_HASH: hashPassword(testPassword),
      JWT_SECRET: "m7-test-jwt-secret-at-least-32-chars",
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

  it("rejects unauthenticated requests and returns chronological CMI + domain points after FSRS reviews", async () => {
    const unauth = await app.inject({
      method: "GET",
      url: "/api/profile/timeline",
    });
    expect(unauth.statusCode).toBe(401);

    const baseline = await app.inject({
      method: "GET",
      url: "/api/profile/timeline",
      headers: { cookie: authCookie },
    });
    expect(baseline.statusCode).toBe(200);
    expect(baseline.json().points.length).toBeGreaterThanOrEqual(1);

    // Record a review log snapshot via POST /api/reviews/node_p0_multimeter
    const reviewRes = await app.inject({
      method: "POST",
      url: "/api/reviews/node_p0_multimeter",
      headers: { cookie: authCookie },
      payload: { rating: 3 },
    });
    expect(reviewRes.statusCode).toBe(200);

    const after = await app.inject({
      method: "GET",
      url: "/api/profile/timeline",
      headers: { cookie: authCookie },
    });
    expect(after.statusCode).toBe(200);
    const points = after.json().points as Array<{
      timestamp: string;
      cmi: number;
      electrical: number;
      programming: number;
    }>;
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(
      new Date(points[0].timestamp).getTime() <=
        new Date(points[points.length - 1].timestamp).getTime()
    ).toBe(true);
    expect(typeof points[0].electrical).toBe("number");
  });
});
