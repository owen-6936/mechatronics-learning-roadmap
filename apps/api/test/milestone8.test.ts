import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import { CURRICULUM_NODES } from "@mechatronics/domain";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";

describe("Milestone 8: CORS Methods, MongoDB Persistence & Curriculum CMS", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m8-test-password-123";
  const testDbName = "mechatronics_test_m8";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      CORS_ORIGIN: "http://localhost:5173",
      MONGODB_URI:
        process.env.MONGODB_URI ?? "mongodb://localhost:27017/mechatronics_test_m8",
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

    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { password: testPassword },
    });
    const rawSetCookie = loginRes.headers["set-cookie"];
    const first = Array.isArray(rawSetCookie) ? rawSetCookie[0] : rawSetCookie;
    authCookie = String(first).split(";")[0];
  });

  afterAll(async () => {
    if (app) await app.close();
    if (db) await db.dropDatabase();
    if (client) await client.close();
  });

  it("allows PUT, PATCH, and DELETE in CORS preflight and sets Cache-Control: no-store on API responses", async () => {
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const preflight = await app.inject({
        method: "OPTIONS",
        url: "/api/profile/inventory",
        headers: {
          origin: "http://localhost:5173",
          "access-control-request-method": method,
        },
      });
      expect(preflight.statusCode).toBe(204);
      const allowMethods = String(
        preflight.headers["access-control-allow-methods"] ?? ""
      );
      expect(allowMethods).toContain("PUT");
      expect(allowMethods).toContain("PATCH");
      expect(allowMethods).toContain("DELETE");
    }

    const profRes = await app.inject({
      method: "GET",
      url: "/api/profile",
      headers: { cookie: authCookie },
    });
    expect(profRes.statusCode).toBe(200);
    expect(profRes.headers["cache-control"]).toBe("no-store");
  });

  it("persists inventory updates in MongoDB and returns updated profile directly", async () => {
    const newInventory = [
      {
        sku: "esp32_s3_n8r8",
        name: "ESP32-S3 Dev Board (N8R8)",
        category: "mcu" as const,
        quantity: 3,
        notes: "Verified bench board",
      },
      {
        sku: "digital_multimeter",
        name: "Digital Multimeter",
        category: "tools" as const,
        quantity: 1,
      },
    ];

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/profile/inventory",
      headers: { cookie: authCookie },
      payload: { inventory: newInventory },
    });
    expect(putRes.statusCode).toBe(200);
    const putBody = putRes.json();
    expect(putBody.profile.inventory).toHaveLength(2);
    expect(putBody.profile.inventory[0].quantity).toBe(3);

    const getRes = await app.inject({
      method: "GET",
      url: "/api/profile",
      headers: { cookie: authCookie },
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().inventory).toEqual(putBody.profile.inventory);
  });

  it("supports full MongoDB CRUD for modules, resources, phases, and parts without seedDatabase overwriting edits", async () => {
    const manageRes = await app.inject({
      method: "GET",
      url: "/api/manage/curriculum",
      headers: { cookie: authCookie },
    });
    expect(manageRes.statusCode).toBe(200);
    const initial = manageRes.json();
    expect(initial.phases).toHaveLength(8);
    expect(initial.nodes).toHaveLength(34);
    expect(initial.parts).toHaveLength(24);

    const targetNodeId = CURRICULUM_NODES[0]._id;

    // Save personal user note first to ensure resetDefaults preserves progress/notes
    await app.inject({
      method: "PATCH",
      url: `/api/progress/${targetNodeId}/notes`,
      headers: { cookie: authCookie },
      payload: { notes: "Preserve my custom resistor divider calculation!" },
    });

    // Edit existing module title & append a custom video resource
    const targetNode = initial.nodes.find(
      (n: { _id: string }) => n._id === targetNodeId
    );
    expect(targetNode).toBeDefined();
    const updatedNode = {
      ...targetNode,
      title: "Soldering & Continuity (Custom Edited)",
      resources: {
        ...targetNode.resources,
        videos: [
          ...targetNode.resources.videos,
          {
            title: "My Extra Lab Walkthrough",
            url: "https://www.youtube.com/watch?v=custom123",
            durationMin: 12,
          },
        ],
      },
    };

    const editRes = await app.inject({
      method: "PUT",
      url: `/api/manage/nodes/${targetNodeId}`,
      headers: { cookie: authCookie },
      payload: updatedNode,
    });
    expect(editRes.statusCode).toBe(200);
    expect(editRes.json().node.title).toBe(
      "Soldering & Continuity (Custom Edited)"
    );

    // Re-run seedDatabase() — custom edits MUST NOT be overwritten!
    await seedDatabase(db);
    const nodeDetailAfterReseed = await app.inject({
      method: "GET",
      url: `/api/curriculum/${targetNodeId}`,
      headers: { cookie: authCookie },
    });
    expect(nodeDetailAfterReseed.statusCode).toBe(200);
    expect(nodeDetailAfterReseed.json().node.title).toBe(
      "Soldering & Continuity (Custom Edited)"
    );
    expect(
      nodeDetailAfterReseed.json().node.resources.videos.some(
        (v: { title: string }) => v.title === "My Extra Lab Walkthrough"
      )
    ).toBe(true);

    // Create and delete a custom study module
    const newNode = {
      ...CURRICULUM_NODES[0],
      _id: "node_p0_custom_probe",
      order: 99,
      title: "Custom Logic Probe Build",
      prerequisites: [targetNodeId],
    };
    const createRes = await app.inject({
      method: "POST",
      url: "/api/manage/nodes",
      headers: { cookie: authCookie },
      payload: newNode,
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().node._id).toBe("node_p0_custom_probe");

    const delRes = await app.inject({
      method: "DELETE",
      url: "/api/manage/nodes/node_p0_custom_probe",
      headers: { cookie: authCookie },
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().deleted).toBe(true);

    // Update phase metadata & verify /api/curriculum reflects it
    const phase0 = initial.phases.find((p: { phase: number }) => p.phase === 0);
    const phaseEditRes = await app.inject({
      method: "PUT",
      url: "/api/manage/phases/0",
      headers: { cookie: authCookie },
      payload: { ...phase0, title: "Phase 0 Custom Bench Foundations" },
    });
    expect(phaseEditRes.statusCode).toBe(200);

    const currAfterPhase = await app.inject({
      method: "GET",
      url: "/api/curriculum",
      headers: { cookie: authCookie },
    });
    expect(currAfterPhase.json().phases[0].title).toBe(
      "Phase 0 Custom Bench Foundations"
    );

    // Upsert & delete custom catalog part
    const partPutRes = await app.inject({
      method: "PUT",
      url: "/api/manage/parts/logic_analyzer_16ch",
      headers: { cookie: authCookie },
      payload: {
        sku: "logic_analyzer_16ch",
        name: "16ch USB Logic Analyzer",
        category: "tools",
        notes: "Debug SPI/I2S timing",
      },
    });
    expect(partPutRes.statusCode).toBe(200);
    const catRes = await app.inject({
      method: "GET",
      url: "/api/inventory/catalog",
      headers: { cookie: authCookie },
    });
    expect(
      catRes.json().parts.some((p: { sku: string }) => p.sku === "logic_analyzer_16ch")
    ).toBe(true);

    const partDelRes = await app.inject({
      method: "DELETE",
      url: "/api/manage/parts/logic_analyzer_16ch",
      headers: { cookie: authCookie },
    });
    expect(partDelRes.statusCode).toBe(200);

    // Reset defaults restores curriculum while keeping user notes!
    const resetRes = await app.inject({
      method: "POST",
      url: "/api/manage/reset-defaults",
      headers: { cookie: authCookie },
    });
    expect(resetRes.statusCode).toBe(200);
    expect(resetRes.json().nodes[0].title).toBe(CURRICULUM_NODES[0].title);

    const cols = getCollections(db);
    const prog = await cols.userProgress.findOne({ _id: targetNodeId });
    expect(prog?.notes).toContain("Preserve my custom resistor divider calculation!");
  });
});
