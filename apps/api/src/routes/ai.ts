import type { FastifyInstance } from "fastify";
import type { Db } from "mongodb";
import { z } from "zod";
import { requireAuth } from "../auth/authPlugin.js";
import { getCollections } from "../db/mongo.js";
import type { ResilientAIProvider } from "../services/aiProvider.js";
import { recordTestOutcome } from "../services/testEngineService.js";

const FeynmanBodySchema = z.object({
  explanation: z.string().min(1).max(4000),
});

const TriageBodySchema = z.object({
  nodeId: z.string().optional(),
  symptom: z.string().min(1).max(2000),
  completedChecks: z.object({
    commonGround: z.boolean(),
    railVoltage: z.boolean(),
    continuity: z.boolean(),
    serialMonitor: z.boolean(),
  }),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .optional(),
});

const MutateProblemBodySchema = z.object({
  nodeId: z.string().min(1),
  seed: z.string().min(1),
});

export async function registerAiRoutes(
  app: FastifyInstance,
  db: Db,
  aiProvider: ResilientAIProvider
): Promise<void> {
  const cols = getCollections(db);

  app.get(
    "/api/ai/status",
    { preHandler: [requireAuth] },
    async (_request, reply) => {
      const status = await aiProvider.getStatus();
      return reply.send(status);
    }
  );

  app.post<{ Params: { nodeId: string } }>(
    "/api/ai/feynman/:nodeId",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const { nodeId } = request.params;
      const body = FeynmanBodySchema.parse(request.body);

      const node = await cols.curriculumNodes.findOne({ _id: nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const feynmanRes = await aiProvider.gradeFeynman({
        nodeTitle: node.title,
        rubric: node.feynmanRubric,
        explanation: body.explanation,
      });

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
      });

      return reply.send({ feynman: feynmanRes, ...outcome });
    }
  );

  app.post(
    "/api/ai/triage",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = TriageBodySchema.parse(request.body);
      const node = body.nodeId
        ? await cols.curriculumNodes.findOne({ _id: body.nodeId })
        : null;

      const response = await aiProvider.socraticTriage({
        nodeTitle: node?.title ?? "General Bench Circuit",
        nodeSummary: node?.summary ?? "ESP32-S3 hardware bench troubleshooting",
        symptom: body.symptom,
        completedChecks: body.completedChecks,
        history: body.history,
      });

      return reply.send(response);
    }
  );

  app.post(
    "/api/ai/mutate-problem",
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const body = MutateProblemBodySchema.parse(request.body);
      const node = await cols.curriculumNodes.findOne({ _id: body.nodeId });
      if (!node) {
        return reply.code(404).send({ error: "Curriculum node not found" });
      }

      const basePrompt =
        node.tests[0]?.prompt ?? `Apply ${node.title} safely on the ESP32-S3.`;
      const mutated = await aiProvider.mutateProblem({
        nodeTitle: node.title,
        basePrompt,
        seed: body.seed,
      });

      return reply.send(mutated);
    }
  );
}
