import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { z } from "zod";
import {
  DifficultyTierSchema,
  generateConceptDrill,
  generateMutatedConceptDrill,
  getCppChallenge,
  getRemedialDrillForTag,
  getSchematicAuditSpec,
  gradeConceptDrill,
  gradeFeynmanDeterministic,
  gradeSchematicAudit,
  isRetakeLocked,
  recordRemedialDrillCompletion,
  type DifficultyTier,
  type DrillQuestion,
  type EngineeringLog,
} from "@mechatronics/domain";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import { runCppInDockerSandbox } from "../services/cppSandboxRunner.js";
import type { MediaStorage } from "../services/mediaStorage.js";
import type { ResilientAIProvider } from "../services/aiProvider.js";
import { recordTestOutcome } from "../services/testEngineService.js";
import { verifyVirtualLabSubmission } from "../services/wokwiVerifier.js";

const ConceptSubmitSchema = z.object({
  mode: z.enum(["standard", "hardcore"]).default("standard"),
  tier: DifficultyTierSchema.default("pro"),
  seed: z.string().min(1),
  sessionId: z.string().nullable().optional(),
  hintsUsed: z.number().int().min(0).default(0),
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      selectedOptionId: z.string().optional(),
      numericValue: z.number().optional(),
    })
  ),
});

const SchematicSubmitSchema = z.object({
  selectedHotspotIds: z.array(z.string()),
  hintsUsed: z.number().int().min(0).default(0),
});

const CppSubmitSchema = z.object({
  code: z.string().min(1).max(40000),
  hintsUsed: z.number().int().min(0).default(0),
});

const VirtualLabSubmitSchema = z.object({
  serialOutput: z.string().optional(),
  diagramJson: z.string().optional(),
  checklistConfirmed: z.boolean().optional(),
  summary: z.string().optional(),
});

const FeynmanSubmitSchema = z.object({
  explanation: z.string().min(1).max(4000),
});

const RemedialSubmitSchema = z.object({
  tag: z.string().min(1),
  answerOptionId: z.string().min(1),
});

const MutateDrillSchema = z.object({
  mode: z.enum(["standard", "hardcore"]).default("standard"),
  tier: DifficultyTierSchema.default("pro"),
  previousPrompts: z.array(z.string()).max(10).default([]),
});

interface ExamSessionDoc {
  _id: string;
  nodeId: string;
  mode: "standard" | "hardcore";
  tier?: DifficultyTier;
  seed: string;
  customQuestions?: DrillQuestion[];
  scenarioPrompt?: string;
  startedAt: string;
  expiresAt: string;
  completed: boolean;
}

export async function registerTestRoutes(
  app: FastifyInstance,
  db: Db,
  mediaStorage: MediaStorage,
  aiProvider?: ResilientAIProvider
): Promise<void> {
  const cols = getCollections(db);
  const examSessions = db.collection<ExamSessionDoc>("exam_sessions");

  app.get<{
    Params: { nodeId: string };
    Querystring: { mode?: "standard" | "hardcore"; seed?: string; tier?: DifficultyTier };
  }>(
    "/api/tests/:nodeId/session",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const mode = request.query.mode === "hardcore" ? "hardcore" : "standard";
      const parsedTier = DifficultyTierSchema.safeParse(request.query.tier);
      const tier: DifficultyTier = parsedTier.success ? parsedTier.data : "pro";
      const now = new Date();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);

      if (!node || !progress) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const locked = isRetakeLocked(progress.retakeLock, now);
      const customSeed = request.query.seed?.trim();
      const seed =
        customSeed && customSeed.length <= 48
          ? customSeed
          : mode === "hardcore"
            ? randomUUID().slice(0, 8)
            : parsedTier.success
              ? `standard-${tier}-v1`
              : "standard-v1";
      const expiresAt =
        mode === "hardcore"
          ? new Date(now.getTime() + 10 * 60 * 1000).toISOString()
          : null;

      const savedMutatedSession = customSeed
        ? await examSessions.findOne({
            nodeId,
            seed,
            customQuestions: { $exists: true },
          })
        : null;

      let sessionId: string | null = null;
      if (mode === "hardcore" && expiresAt) {
        sessionId = randomUUID();
        await examSessions.insertOne({
          _id: sessionId,
          nodeId,
          mode,
          seed,
          ...(savedMutatedSession?.customQuestions
            ? { customQuestions: savedMutatedSession.customQuestions }
            : {}),
          ...(savedMutatedSession?.scenarioPrompt
            ? { scenarioPrompt: savedMutatedSession.scenarioPrompt }
            : {}),
          startedAt: now.toISOString(),
          expiresAt,
          completed: false,
        });
      }

      const rawQuestions =
        savedMutatedSession?.customQuestions &&
        savedMutatedSession.customQuestions.length > 0
          ? savedMutatedSession.customQuestions
          : generateConceptDrill(node, seed, mode, tier);

      const drillQuestions = rawQuestions.map(
        ({ expectedOptionId: _o, expectedNumber: _n, ...pub }) => pub
      );
      const schematicAudit = getSchematicAuditSpec(node);
      const safeHotspots = schematicAudit.hotspots.map((h) => ({
        id: h.id,
        label: h.label,
        x: h.x,
        y: h.y,
        description: h.description,
      }));
      const cpp = getCppChallenge(node);
      const nextTag = progress.retakeLock?.requiredRemedialTags[0] ?? "safety_remediation";
      const remedialDrill = locked
        ? getRemedialDrillForTag(node, nextTag, seed)
        : null;

      return reply.send({
        nodeId,
        mode,
        tier,
        highestTierCleared: progress.highestTierCleared ?? null,
        seed,
        sessionId,
        expiresAt,
        locked,
        retakeLock: progress.retakeLock,
        remedialDrill: remedialDrill
          ? {
              tag: remedialDrill.tag,
              prompt: remedialDrill.prompt,
              options: remedialDrill.options,
            }
          : null,
        drillQuestions,
        schematicAudit: {
          ...schematicAudit,
          hotspots: safeHotspots,
        },
        cppChallenge: cpp
          ? {
              challengeId: cpp.challengeId,
              title: cpp.title,
              prompt: cpp.prompt,
              starterCode: cpp.starterCode,
            }
          : null,
        virtualLab: node.resources.virtualLab,
        feynmanRubric: {
          prompt: node.feynmanRubric.prompt,
          passingScore: node.feynmanRubric.passingScore,
        },
      });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/mutate",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = MutateDrillSchema.parse(request.body ?? {});
      const now = new Date();

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const seed = `mut-${randomUUID().slice(0, 8)}`;
      const expiresAt = new Date(
        now.getTime() + (body.mode === "hardcore" ? 10 * 60 * 1000 : 24 * 60 * 60 * 1000)
      ).toISOString();

      const mutated = aiProvider
        ? await aiProvider.generateMutatedDrills({
            node,
            seed,
            mode: body.mode,
            tier: body.tier,
            previousPrompts: body.previousPrompts,
          })
        : {
            ...generateMutatedConceptDrill(node, seed, body.mode, body.tier),
            provider: "deterministic" as const,
          };

      const sessionDocId = randomUUID();
      await examSessions.insertOne({
        _id: sessionDocId,
        nodeId,
        mode: body.mode,
        tier: body.tier,
        seed,
        customQuestions: mutated.questions,
        scenarioPrompt: mutated.scenarioPrompt,
        startedAt: now.toISOString(),
        expiresAt,
        completed: false,
      });

      const drillQuestions = mutated.questions.map(
        ({ expectedOptionId: _o, expectedNumber: _n, ...pub }) => pub
      );

      return reply.send({
        nodeId,
        mode: body.mode,
        tier: body.tier,
        seed,
        sessionId: body.mode === "hardcore" ? sessionDocId : null,
        expiresAt: body.mode === "hardcore" ? expiresAt : null,
        scenarioPrompt: mutated.scenarioPrompt,
        provider: mutated.provider,
        drillQuestions,
      });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/concept",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = ConceptSubmitSchema.parse(request.body);
      const now = new Date();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      if (!node || !progress) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }
      if (isRetakeLocked(progress.retakeLock, now)) {
        return reply.code(423).send({
          error:
            "Retake lock active. Wait 24h or complete 3 remedial drills to unlock early.",
          retakeLock: progress.retakeLock,
        });
      }

      if (body.mode === "hardcore" && body.sessionId) {
        const session = await examSessions.findOne({
          _id: body.sessionId,
          nodeId,
        });
        if (!session) {
          return reply.code(400).send({ error: "Invalid Hardcore session" });
        }
        if (now.getTime() > new Date(session.expiresAt).getTime()) {
          return reply.code(408).send({ error: "Hardcore exam timer expired" });
        }
        await examSessions.updateOne(
          { _id: session._id },
          { $set: { completed: true } }
        );
      }

      const savedMutated = await examSessions.findOne({
        nodeId,
        seed: body.seed,
        customQuestions: { $exists: true },
      });
      const questions =
        savedMutated?.customQuestions && savedMutated.customQuestions.length > 0
          ? savedMutated.customQuestions
          : generateConceptDrill(node, body.seed, body.mode, body.tier);
      const graded = gradeConceptDrill(
        node,
        questions,
        body.answers,
        body.mode,
        body.tier
      );

      const outcome = await recordTestOutcome(db, {
        node,
        testType: body.mode === "hardcore" ? "hardcore_exam" : "concept_drill",
        mode: body.mode,
        tier: body.tier,
        seed: body.seed,
        score: graded.score,
        passed: graded.passed,
        magicSmokeTriggered: graded.magicSmokeTriggered,
        hintsUsed: body.hintsUsed,
        mistakeTags: graded.mistakeTags,
        submittedCodeOrAnswer: JSON.stringify(body.answers),
        aiFeedback: graded.magicSmokeTriggered
          ? "MAGIC SMOKE TRIGGERED: Safety-critical violation forced 0%."
          : undefined,
        updateField: "exam",
        now,
      });

      return reply.send({ ...graded, ...outcome });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/schematic",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = SchematicSubmitSchema.parse(request.body);
      const now = new Date();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      if (!node || !progress) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }
      if (isRetakeLocked(progress.retakeLock, now)) {
        return reply.code(423).send({
          error:
            "Retake lock active. Complete 3 remedial drills or wait 24h before retrying.",
          retakeLock: progress.retakeLock,
        });
      }

      const spec = getSchematicAuditSpec(node);
      const graded = gradeSchematicAudit(node, spec, body.selectedHotspotIds);

      const outcome = await recordTestOutcome(db, {
        node,
        testType: "schematic_audit",
        mode: "standard",
        score: graded.score,
        passed: graded.passed,
        magicSmokeTriggered: graded.magicSmokeTriggered,
        hintsUsed: body.hintsUsed,
        mistakeTags: graded.mistakeTags,
        submittedCodeOrAnswer: JSON.stringify(body.selectedHotspotIds),
        aiFeedback: graded.magicSmokeTriggered
          ? "INSTANT-FAIL MAGIC SMOKE: Missed safety-critical circuit fault."
          : undefined,
        updateField: "exam",
        now,
      });

      return reply.send({ ...graded, ...outcome });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/cpp",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = CppSubmitSchema.parse(request.body);
      const now = new Date();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      const challenge = getCppChallenge(node ?? nodeId);
      if (!node || !progress || !challenge) {
        return reply.code(404).send({ error: "C++ challenge not found" });
      }
      if (isRetakeLocked(progress.retakeLock, now)) {
        return reply.code(423).send({
          error: "Retake lock active.",
          retakeLock: progress.retakeLock,
        });
      }

      const sandboxResult = await runCppInDockerSandbox(
        body.code,
        challenge.harnessCpp
      );

      if (!sandboxResult.available) {
        return reply.code(503).send({
          error: sandboxResult.stderr,
          sandboxResult,
        });
      }

      const outcome = await recordTestOutcome(db, {
        node,
        testType: "code_debug",
        mode: "standard",
        score: sandboxResult.score,
        passed: sandboxResult.passed,
        magicSmokeTriggered: false,
        hintsUsed: body.hintsUsed,
        mistakeTags: sandboxResult.mistakeTags,
        submittedCodeOrAnswer: body.code,
        aiFeedback: sandboxResult.passed
          ? `Compiled & passed ${sandboxResult.passedTests}/${sandboxResult.totalTests} unit tests in Docker g++ sandbox.`
          : sandboxResult.stderr || `Failed checks: ${sandboxResult.mistakeTags.join(", ")}`,
        updateField: "exam",
        now,
      });

      return reply.send({ sandboxResult, ...outcome });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/virtual-lab",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = VirtualLabSubmitSchema.parse(request.body);
      const now = new Date();

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const verifyRes = verifyVirtualLabSubmission(node, body);
      const outcome = await recordTestOutcome(db, {
        node,
        testType: "virtual_lab",
        mode: "standard",
        score: verifyRes.score,
        passed: verifyRes.passed,
        magicSmokeTriggered: false,
        hintsUsed: 0,
        mistakeTags: verifyRes.mistakeTags,
        submittedCodeOrAnswer: JSON.stringify(body),
        aiFeedback: verifyRes.feedback,
        updateField: "virtual_lab",
        now,
      });

      return reply.send({ ...verifyRes, ...outcome });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/feynman",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = FeynmanSubmitSchema.parse(request.body);
      const now = new Date();

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const feynmanRes = aiProvider
        ? await aiProvider.gradeFeynman({
            nodeTitle: node.title,
            rubric: node.feynmanRubric,
            explanation: body.explanation,
          })
        : gradeFeynmanDeterministic(node.feynmanRubric, body.explanation);

      const outcome = await recordTestOutcome(db, {
        node,
        testType: "feynman",
        mode: "standard",
        score: feynmanRes.score,
        passed: feynmanRes.passed,
        magicSmokeTriggered: false,
        hintsUsed: 0,
        mistakeTags: feynmanRes.missingConcepts,
        submittedCodeOrAnswer: body.explanation,
        aiFeedback: feynmanRes.followUpQuestion,
        updateField: "feynman",
        now,
      });

      return reply.send({
        score: feynmanRes.score,
        passed: feynmanRes.passed,
        magicSmokeTriggered: false,
        mistakeTags: feynmanRes.missingConcepts,
        feynman: feynmanRes,
        ...outcome,
      });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/remedial",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = RemedialSubmitSchema.parse(request.body);
      const now = new Date();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      if (!node || !progress) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const drill = getRemedialDrillForTag(node, body.tag);
      const passed = body.answerOptionId === drill.expectedOptionId;
      await cols.testAttempts.insertOne({
        nodeId,
        testType: "remedial_drill",
        mode: "standard",
        score: passed ? 100 : 0,
        passed,
        magicSmokeTriggered: false,
        hintsUsed: 0,
        mistakeTags: passed ? [] : [body.tag],
        submittedCodeOrAnswer: body.answerOptionId,
        createdAt: now.toISOString(),
      });

      const nextLock = passed
        ? recordRemedialDrillCompletion(progress.retakeLock, body.tag, now)
        : progress.retakeLock;

      const updated = await cols.userProgress.findOneAndUpdate(
        { _id: nodeId },
        { $set: { retakeLock: nextLock, updatedAt: now.toISOString() } },
        { returnDocument: "after" }
      );

      return reply.send({
        passed,
        explanation: drill.explanation,
        retakeLock: nextLock,
        unlocked: nextLock === null,
        progress: updated,
      });
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/hil-proof",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const now = new Date();
      const nowIso = now.toISOString();

      const [node, progress] = await Promise.all([
        cols.curriculumNodes.findOne({ _id: nodeId }),
        cols.userProgress.findOne({ _id: nodeId }),
      ]);
      if (!node || !progress) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      if (
        node.preFlightSafetyChecks.length > 0 &&
        !progress.preFlightCompleted
      ) {
        return reply.code(400).send({
          error:
            "Complete the 3-point Pre-Flight Safety Gate before uploading Bench Proof (HIL).",
        });
      }

      const fields: Record<string, string> = {};
      const attachments: EngineeringLog["attachments"] = [];

      if (request.isMultipart()) {
        for await (const part of request.parts()) {
          if (part.type === "file") {
            const buf = await part.toBuffer();
            if (buf.length > 0) {
              const saved = await mediaStorage.save(buf, part.mimetype);
              attachments.push({
                url: saved.url,
                mimeType: saved.mimeType,
                caption: part.filename,
              });
            }
          } else {
            fields[part.fieldname] = String(part.value ?? "");
          }
        }
      } else {
        const body = (request.body ?? {}) as Record<string, unknown>;
        for (const [k, v] of Object.entries(body)) {
          if (v !== undefined && v !== null) fields[k] = String(v);
        }
      }

      const summary = (fields.summary ?? "").trim();
      const voltageV = fields.voltageV ? Number(fields.voltageV) : undefined;
      const currentA = fields.currentA ? Number(fields.currentA) : undefined;
      const temperatureC = fields.temperatureC
        ? Number(fields.temperatureC)
        : undefined;

      if (!summary && attachments.length === 0) {
        return reply.code(400).send({
          error:
            "Provide a bench verification summary or attach a photo/trace/video.",
        });
      }

      const logEntry: EngineeringLog = {
        nodeId,
        title: `Bench Proof (HIL): ${node.title}`,
        entryType: "bench_proof",
        markdown: summary || "Physical bench proof uploaded.",
        measurements: {
          ...(voltageV !== undefined && Number.isFinite(voltageV)
            ? { voltageV }
            : {}),
          ...(currentA !== undefined && Number.isFinite(currentA)
            ? { currentA }
            : {}),
          ...(temperatureC !== undefined && Number.isFinite(temperatureC)
            ? { temperatureC }
            : {}),
        },
        attachments,
        tags: ["hil_proof", `phase_${node.phase}`],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await cols.engineeringLogs.insertOne(logEntry);

      const outcome = await recordTestOutcome(db, {
        node,
        testType: "hil_proof",
        mode: "standard",
        score: 100,
        passed: true,
        magicSmokeTriggered: false,
        hintsUsed: 0,
        mistakeTags: [],
        submittedCodeOrAnswer: summary || `${attachments.length} attachment(s)`,
        aiFeedback: "Bench Proof (HIL) verified and recorded in Build Journal.",
        updateField: "hil_proof",
        now,
      });

      return reply.send({
        score: 100,
        passed: true,
        magicSmokeTriggered: false,
        mistakeTags: [],
        logEntry,
        ...outcome,
      });
    }
  );

  app.get<{ Params: { nodeId: string } }>(
    "/api/tests/:nodeId/attempts",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const attempts = await cols.testAttempts
        .find({ nodeId })
        .sort({ createdAt: -1 })
        .limit(20)
        .toArray();
      return reply.send({ attempts });
    }
  );
}
