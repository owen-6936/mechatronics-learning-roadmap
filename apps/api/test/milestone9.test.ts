import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db, MongoClient } from "mongodb";
import {
  AMATEUR_NODE_MCQS,
  CURRICULUM_NODES,
  NODE_SPECIFIC_MCQS,
  generateConceptDrill,
  getCppChallenge,
} from "@mechatronics/domain";
import { buildApp } from "../src/app.js";
import { hashPassword } from "../src/auth/password.js";
import { loadEnv } from "../src/config/env.js";
import { connectMongo, ensureIndexes, getCollections } from "../src/db/mongo.js";
import { seedDatabase } from "../src/db/seed.js";
import {
  runCppInNativeSandbox,
  validateSafeCppSubmission,
} from "../src/services/cppSandboxRunner.js";

describe("Milestone 9: Native C++ Grader Fallback, Real Remedial Drills & CMS Drill Overrides", () => {
  let client: MongoClient;
  let db: Db;
  let app: FastifyInstance;
  let authCookie = "";

  const testPassword = "m9-test-password-123";
  const testDbName = "mechatronics_test_m9";

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      CORS_ORIGIN: "http://localhost:5173",
      MONGODB_URI:
        process.env.MONGODB_URI ??
        "mongodb://localhost:27017/mechatronics_test_m9",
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

  it("validates dangerous C++ patterns and executes g++ native sandbox fallback without Docker", async () => {
    expect(validateSafeCppSubmission(`system("rm -rf /");`)).not.toBeNull();
    expect(validateSafeCppSubmission(`#include <fstream>\n`)).not.toBeNull();
    expect(
      validateSafeCppSubmission(`#include <cstdint>\nint ok() { return 1; }`)
    ).toBeNull();

    const periphChallenge = getCppChallenge("node_p2_peripherals");
    expect(periphChallenge).not.toBeNull();

    // Buggy starter code fails checks in native g++ sandbox
    const failRes = await runCppInNativeSandbox(
      periphChallenge!.starterCode,
      periphChallenge!.harnessCpp
    );
    expect(failRes.available).toBe(true);
    expect(failRes.compiled).toBe(true);
    expect(failRes.passed).toBe(false);
    expect(failRes.mistakeTags.length).toBeGreaterThan(0);

    // Fixed firmware solution passes all checks in native g++ sandbox
    const fixedPeriphCode = `
#include <cstdint>
inline uint16_t adcRawToMv(uint16_t raw, uint16_t vrefMv) {
  uint32_t clamped = raw > 4095u ? 4095u : raw;
  return static_cast<uint16_t>((clamped * static_cast<uint32_t>(vrefMv)) / 4095u);
}
`;
    const passRes = await runCppInNativeSandbox(
      fixedPeriphCode,
      periphChallenge!.harnessCpp
    );
    expect(passRes.available).toBe(true);
    expect(passRes.compiled).toBe(true);
    expect(passRes.passed).toBe(true);
    expect(passRes.score).toBe(100);
  }, 30000);

  it("serves 34 modules, 24 parts, Phase 7 isOptionalTrack, and genuine 3-option remedial drills on retake lock", async () => {
    const currRes = await app.inject({
      method: "GET",
      url: "/api/curriculum",
      headers: { cookie: authCookie },
    });
    expect(currRes.statusCode).toBe(200);
    const curr = currRes.json();
    expect(curr.nodes).toHaveLength(34);
    expect(curr.phases.find((p: { phase: number }) => p.phase === 7).isOptionalTrack).toBe(true);

    // Trigger Magic Smoke retake lock on MOSFET switching node
    const smokeRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/schematic",
      headers: { cookie: authCookie },
      payload: { selectedHotspotIds: ["hs_gate_pulldown"] },
    });
    expect(smokeRes.statusCode).toBe(200);
    expect(smokeRes.json().magicSmokeTriggered).toBe(true);

    // Session now exposes remedialDrill without leaking expectedOptionId
    const lockedSession = await app.inject({
      method: "GET",
      url: "/api/tests/node_p1_mosfet_switching/session",
      headers: { cookie: authCookie },
    });
    expect(lockedSession.statusCode).toBe(200);
    const sBody = lockedSession.json();
    expect(sBody.locked).toBe(true);
    expect(sBody.remedialDrill).not.toBeNull();
    expect(sBody.remedialDrill.options).toHaveLength(3);
    expect(sBody.remedialDrill.expectedOptionId).toBeUndefined();

    // Submitting wrong distractor fails remediation and keeps retake lock active
    const wrongRem = await app.inject({
      method: "POST",
      url: "/api/tests/node_p1_mosfet_switching/remedial",
      headers: { cookie: authCookie },
      payload: {
        tag: sBody.remedialDrill.tag,
        answerOptionId: "distractor_1",
      },
    });
    expect(wrongRem.statusCode).toBe(200);
    expect(wrongRem.json().passed).toBe(false);
    expect(wrongRem.json().unlocked).toBe(false);
    expect(wrongRem.json().explanation).toBeTruthy();

    // Submitting correct root-cause fix 3 times unlocks the retake lock early
    for (let i = 0; i < 3; i++) {
      const okRem = await app.inject({
        method: "POST",
        url: "/api/tests/node_p1_mosfet_switching/remedial",
        headers: { cookie: authCookie },
        payload: {
          tag: sBody.remedialDrill.tag,
          answerOptionId: "root_cause_fix",
        },
      });
      expect(okRem.statusCode).toBe(200);
      expect(okRem.json().passed).toBe(true);
      if (i === 2) {
        expect(okRem.json().unlocked).toBe(true);
      }
    }
  });

  it("persists CMS drillBank overrides on MongoDB nodes and serves them live in test sessions", async () => {
    const protectionNode = structuredClone(
      CURRICULUM_NODES.find((n) => n._id === "node_p1_power_protection")!
    );
    protectionNode.drillBank = [
      {
        id: "cms_m9_override_1",
        kind: "mcq",
        prompt: "Why use an ideal-diode controller over a standard Schottky above 3A?",
        options: [
          { id: "a", label: "Milliohm RDS(on) cuts I2R heat loss by >5x" },
          { id: "b", label: "Ideal diodes double the input voltage" },
          { id: "c", label: "Schottky diodes cannot pass DC current" },
        ],
        expectedOptionId: "a",
        mistakeTag: "reverse_polarity_drop",
        explanation: "Active FET ideal-diode controllers drop tens of mV vs ~0.5V.",
      },
    ];

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/manage/nodes/node_p1_power_protection",
      headers: { cookie: authCookie },
      payload: protectionNode,
    });
    expect(putRes.statusCode).toBe(200);

    const sessRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p1_power_protection/session",
      headers: { cookie: authCookie },
    });
    expect(sessRes.statusCode).toBe(200);
    const questions = sessRes.json().drillQuestions;
    expect(
      questions.some(
        (q: { id: string; prompt: string }) =>
          q.id === "cms_m9_override_1" &&
          q.prompt.includes("ideal-diode controller")
      )
    ).toBe(true);

    // Check collection directly to confirm MongoDB persistence
    const cols = getCollections(db);
    const saved = await cols.curriculumNodes.findOne({
      _id: "node_p1_power_protection",
    });
    expect(saved?.drillBank).toHaveLength(1);
  });

  it("accepts standard concept drill submissions with nullable sessionId (no 400 Bad Request)", async () => {
    const sessRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_soldering/session?mode=standard",
      headers: { cookie: authCookie },
    });
    expect(sessRes.statusCode).toBe(200);
    const session = sessRes.json();
    expect(session.sessionId).toBeNull();

    const conceptRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_soldering/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        seed: session.seed,
        sessionId: null,
        answers: session.drillQuestions.map(
          (q: { id: string; options?: Array<{ id: string }> }) => ({
            questionId: q.id,
            ...(q.options?.[0] ? { selectedOptionId: q.options[0].id } : {}),
          })
        ),
      },
    });
    expect(conceptRes.statusCode).toBe(200);
    expect(typeof conceptRes.json().score).toBe("number");
  });

  it("supports custom ?seed= on session and preserves separate saved attempts across scenario mutations", async () => {
    const mutatedSess = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_soldering/session?mode=standard&seed=mut-test1",
      headers: { cookie: authCookie },
    });
    expect(mutatedSess.statusCode).toBe(200);
    expect(mutatedSess.json().seed).toBe("mut-test1");

    const secondSubmit = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_soldering/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        seed: "mut-test1",
        answers: mutatedSess.json().drillQuestions.map(
          (q: { id: string; options?: Array<{ id: string }> }) => ({
            questionId: q.id,
            ...(q.options?.[0] ? { selectedOptionId: q.options[0].id } : {}),
          })
        ),
      },
    });
    expect(secondSubmit.statusCode).toBe(200);

    const attemptsRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_soldering/attempts",
      headers: { cookie: authCookie },
    });
    expect(attemptsRes.statusCode).toBe(200);
    const seeds = attemptsRes
      .json()
      .attempts.map((a: { seed?: string }) => a.seed);
    expect(seeds).toContain("standard-v1");
    expect(seeds).toContain("mut-test1");
  });

  it("returns full TestOutcomeResponse fields on Feynman submit and generates genuinely new mutated drills via POST /mutate", async () => {
    // Feynman response must include top-level score, passed, mistakeTags, and unlockedNodeIds so AssessmentHub never crashes
    const feynmanRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_schematics/feynman",
      headers: { cookie: authCookie },
      payload: {
        explanation:
          "Local net labels stay scoped to one schematic sheet while Hierarchical Pins or Global Labels connect nets across sheets, and Absolute Maximum ratings must never be used as continuous limits.",
      },
    });
    expect(feynmanRes.statusCode).toBe(200);
    const fBody = feynmanRes.json();
    expect(typeof fBody.score).toBe("number");
    expect(typeof fBody.passed).toBe("boolean");
    expect(Array.isArray(fBody.mistakeTags)).toBe(true);
    expect(Array.isArray(fBody.unlockedNodeIds)).toBe(true);
    expect(fBody.feynman).toBeTruthy();

    const baseSess = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_schematics/session?mode=standard",
      headers: { cookie: authCookie },
    });
    const basePrompts = baseSess
      .json()
      .drillQuestions.map((q: { prompt: string }) => q.prompt);

    const mutateRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_schematics/mutate",
      headers: { cookie: authCookie },
      payload: { mode: "standard", previousPrompts: basePrompts },
    });
    expect(mutateRes.statusCode).toBe(200);
    const mutated = mutateRes.json();
    expect(mutated.seed).toMatch(/^mut-/);
    expect(mutated.drillQuestions.length).toBeGreaterThanOrEqual(2);
    for (const mq of mutated.drillQuestions) {
      expect(basePrompts).not.toContain(mq.prompt);
    }

    // Submitting answers against the new mutated seed grades cleanly against saved customQuestions
    const gradeMut = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_schematics/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        seed: mutated.seed,
        answers: mutated.drillQuestions.map(
          (q: { id: string; options?: Array<{ id: string }> }) => ({
            questionId: q.id,
            ...(q.options?.[0] ? { selectedOptionId: q.options[0].id } : {}),
          })
        ),
      },
    });
    expect(gradeMut.statusCode).toBe(200);
    expect(typeof gradeMut.json().score).toBe("number");
  });

  it("supports Amateur -> Pro (+25%) -> Expert (+50%) tier progression and skips lock/XP penalty on Amateur failure", async () => {
    const cols = getCollections(db);
    // Test Amateur failure on a gatekeeper node does not lock or strip XP
    const bossSessRes = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_boss_sandbox/session?mode=standard&tier=amateur",
      headers: { cookie: authCookie },
    });
    expect(bossSessRes.statusCode).toBe(200);
    const bossSess = bossSessRes.json();
    expect(bossSess.tier).toBe("amateur");

    const failBossRes = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_boss_sandbox/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        tier: "amateur",
        seed: bossSess.seed,
        answers: [],
      },
    });
    expect(failBossRes.statusCode).toBe(200);
    expect(failBossRes.json().passed).toBe(false);
    expect(failBossRes.json().progress.retakeLock).toBeNull();

    // Test Amateur -> Pro -> Expert progression awards incremental XP multipliers cleanly on a fresh node
    const multSessAma = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_multimeter/session?mode=standard&tier=amateur",
      headers: { cookie: authCookie },
    });
    expect(multSessAma.statusCode).toBe(200);
    const multNode = (await cols.curriculumNodes.findOne({ _id: "node_p0_multimeter" }))!;
    const amaCorrect = generateConceptDrill(multNode, multSessAma.json().seed, "standard", "amateur");
    const amaSubmit = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        tier: "amateur",
        seed: multSessAma.json().seed,
        answers: amaCorrect.map((q) =>
          q.kind === "numeric"
            ? { questionId: q.id, numericValue: q.expectedNumber }
            : { questionId: q.id, selectedOptionId: q.expectedOptionId }
        ),
      },
    });
    expect(amaSubmit.statusCode).toBe(200);
    expect(amaSubmit.json().passed).toBe(true);
    expect(amaSubmit.json().progress.highestTierCleared).toBe("amateur");
    expect(amaSubmit.json().xpDelta).toBe(Math.round(multNode.xpReward * 0.4 * 1.0));

    // Upgrade to Pro (+25% bonus delta)
    const multSessPro = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_multimeter/session?mode=standard&tier=pro",
      headers: { cookie: authCookie },
    });
    const proCorrect = generateConceptDrill(multNode, multSessPro.json().seed, "standard", "pro");
    const proSubmit = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        tier: "pro",
        seed: multSessPro.json().seed,
        answers: proCorrect.map((q) =>
          q.kind === "numeric"
            ? { questionId: q.id, numericValue: q.expectedNumber }
            : { questionId: q.id, selectedOptionId: q.expectedOptionId }
        ),
      },
    });
    expect(proSubmit.statusCode).toBe(200);
    expect(proSubmit.json().progress.highestTierCleared).toBe("pro");
    expect(proSubmit.json().xpDelta).toBe(Math.round(multNode.xpReward * 0.4 * 0.25));

    // Upgrade to Expert (+50% total bonus delta)
    const multSessExp = await app.inject({
      method: "GET",
      url: "/api/tests/node_p0_multimeter/session?mode=standard&tier=expert",
      headers: { cookie: authCookie },
    });
    const expCorrect = generateConceptDrill(multNode, multSessExp.json().seed, "standard", "expert");
    const expSubmit = await app.inject({
      method: "POST",
      url: "/api/tests/node_p0_multimeter/concept",
      headers: { cookie: authCookie },
      payload: {
        mode: "standard",
        tier: "expert",
        seed: multSessExp.json().seed,
        answers: expCorrect.map((q) =>
          q.kind === "numeric"
            ? { questionId: q.id, numericValue: q.expectedNumber }
            : { questionId: q.id, selectedOptionId: q.expectedOptionId }
        ),
      },
    });
    expect(expSubmit.statusCode).toBe(200);
    expect(expSubmit.json().progress.highestTierCleared).toBe("expert");
    expect(expSubmit.json().xpDelta).toBe(Math.round(multNode.xpReward * 0.4 * 0.25));

    expect(Object.keys(AMATEUR_NODE_MCQS)).toHaveLength(34);
    expect(Object.keys(NODE_SPECIFIC_MCQS)).toHaveLength(34);
  });

  it("resets learning progress via POST /api/profile/reset-progress while preserving notes by default and leaving curriculum intact", async () => {
    const cols = getCollections(db);
    await cols.userProgress.updateOne(
      { _id: "node_p0_soldering" },
      { $set: { notes: "My personal soldering tip notes" } }
    );

    const resetPreserveNotes = await app.inject({
      method: "POST",
      url: "/api/profile/reset-progress",
      headers: { cookie: authCookie },
      payload: { clearNotes: false, clearBuildLogs: false, resetInventory: false },
    });
    expect(resetPreserveNotes.statusCode).toBe(200);
    const body1 = resetPreserveNotes.json();
    expect(body1.ok).toBe(true);
    expect(body1.profile.gamification.totalXp).toBe(0);
    expect(body1.nodesReset).toBe(34);

    const preservedSolder = await cols.userProgress.findOne({ _id: "node_p0_soldering" });
    expect(preservedSolder?.notes).toBe("My personal soldering tip notes");
    expect(preservedSolder?.earnedXp).toBe(0);
    expect(preservedSolder?.status).toBe("available");
    expect(await cols.testAttempts.countDocuments({})).toBe(0);
    expect(await cols.curriculumNodes.countDocuments({})).toBe(34);

    // Confirm clearNotes: true wipes notes as requested
    const resetClearNotes = await app.inject({
      method: "POST",
      url: "/api/profile/reset-progress",
      headers: { cookie: authCookie },
      payload: { clearNotes: true },
    });
    expect(resetClearNotes.statusCode).toBe(200);
    const clearedSolder = await cols.userProgress.findOne({ _id: "node_p0_soldering" });
    expect(clearedSolder?.notes).toBe("");
  });

  it("includes mistakeTags on mixed-signal items, persists POST /api/reviews/drill-attempt, deduplicates repeats, and hydrates savedAnswer", async () => {
    const cols = getCollections(db);
    const mixedRes = await app.inject({
      method: "GET",
      url: "/api/reviews/mixed-signal",
      headers: { cookie: authCookie },
    });
    expect(mixedRes.statusCode).toBe(200);
    const mixedBody = mixedRes.json();
    expect(mixedBody.items.length).toBeGreaterThan(0);
    const firstItem = mixedBody.items[0];
    expect(Array.isArray(firstItem.mistakeTags)).toBe(true);
    expect(typeof firstItem.seed).toBe("string");
    expect(firstItem.savedAnswer).toBeNull();

    const q = firstItem.question;
    const xpBefore = (await cols.profile.findOne({ _id: "solo_profile" }))!.gamification.totalXp;

    const saveRes = await app.inject({
      method: "POST",
      url: "/api/reviews/drill-attempt",
      headers: { cookie: authCookie },
      payload: {
        nodeId: firstItem.nodeId,
        source: "mixed_signal",
        seed: firstItem.seed,
        questionId: q.id,
        correct: true,
        selectedOptionId: q.expectedOptionId,
        mistakeTag: q.mistakeTag,
      },
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().saved).toBe(true);
    expect(saveRes.json().deduplicated).toBe(false);
    expect(saveRes.json().xpAwarded).toBe(15);

    const xpAfter = (await cols.profile.findOne({ _id: "solo_profile" }))!.gamification.totalXp;
    expect(xpAfter).toBe(xpBefore + 15);
    expect(await cols.reviewLogs.countDocuments({ nodeId: firstItem.nodeId })).toBeGreaterThan(0);

    // Repeat submit is deduplicated (0 extra XP)
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/reviews/drill-attempt",
      headers: { cookie: authCookie },
      payload: {
        nodeId: firstItem.nodeId,
        source: "mixed_signal",
        seed: firstItem.seed,
        questionId: q.id,
        correct: true,
        selectedOptionId: q.expectedOptionId,
      },
    });
    expect(dupRes.statusCode).toBe(200);
    expect(dupRes.json().deduplicated).toBe(true);
    expect(dupRes.json().xpAwarded).toBe(0);

    // Subsequent fetch hydrates savedAnswer cleanly
    const reloadedMixed = await app.inject({
      method: "GET",
      url: "/api/reviews/mixed-signal",
      headers: { cookie: authCookie },
    });
    const reloadedFirst = reloadedMixed.json().items[0];
    expect(reloadedFirst.savedAnswer).toBeTruthy();
    expect(reloadedFirst.savedAnswer.passed).toBe(true);
    expect(reloadedFirst.savedAnswer.selectedOptionId).toBe(q.expectedOptionId);
  });
});
