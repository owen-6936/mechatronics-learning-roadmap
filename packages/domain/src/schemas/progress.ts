import { z } from "zod";
import {
  DifficultyTierSchema,
  DomainKeySchema,
  HardwareAccessModeSchema,
  NodeStatusSchema,
  TestTypeSchema,
} from "./common.js";
import {
  CatalogPartSchema,
  CurriculumNodeSchema,
  PhaseDefinitionSchema,
} from "./curriculum.js";
import { ProfileSchema } from "./profile.js";

export const FsrsCardStateSchema = z.object({
  due: z.string().datetime(),
  stability: z.number().min(0),
  difficulty: z.number().min(0),
  elapsed_days: z.number().min(0).optional().default(0),
  scheduled_days: z.number().min(0),
  learning_steps: z.number().int().min(0),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  state: z.number().int().min(0).max(3),
  last_review: z.string().datetime().optional(),
  retrievability: z.number().min(0).max(1),
  nextReviewAt: z.string().datetime(),
});
export type FsrsCardState = z.infer<typeof FsrsCardStateSchema>;

export const RetakeLockSchema = z.object({
  lockedUntil: z.string().datetime(),
  requiredRemedialTags: z.array(z.string()),
  completedRemedialTags: z.array(z.string()),
  requiredCount: z.number().int().min(1),
});
export type RetakeLock = z.infer<typeof RetakeLockSchema>;

export const UserProgressSchema = z.object({
  _id: z.string().min(1),
  status: NodeStatusSchema,
  masteryScore: z.number().min(0).max(100),
  examDebugScore: z.number().min(0).max(100),
  labHilScore: z.number().min(0).max(100),
  earnedXp: z.number().int().min(0),
  virtualLabCompleted: z.boolean(),
  hardwareLabVerified: z.boolean(),
  feynmanPassed: z.boolean(),
  preFlightCompleted: z.boolean(),
  retakeLock: RetakeLockSchema.nullable(),
  highestTierCleared: DifficultyTierSchema.optional(),
  fsrsCard: FsrsCardStateSchema,
  notes: z.string(),
  updatedAt: z.string().datetime(),
});
export type UserProgress = z.infer<typeof UserProgressSchema>;

export const TestAttemptSchema = z.object({
  _id: z.string().optional(),
  clientEventId: z.string().uuid().optional(),
  nodeId: z.string().min(1),
  testType: TestTypeSchema,
  mode: z.enum(["standard", "hardcore"]),
  tier: DifficultyTierSchema.optional(),
  seed: z.string().optional(),
  score: z.number().min(0).max(100),
  passed: z.boolean(),
  magicSmokeTriggered: z.boolean(),
  hintsUsed: z.number().int().min(0),
  mistakeTags: z.array(z.string()),
  submittedCodeOrAnswer: z.string(),
  aiFeedback: z.string().optional(),
  createdAt: z.string().datetime(),
});
export type TestAttempt = z.infer<typeof TestAttemptSchema>;

export const FsrsSnapshotPointSchema = z.object({
  stability: z.number().min(0),
  difficulty: z.number().min(0),
  retrievability: z.number().min(0).max(1),
  nextReviewAt: z.string().datetime().optional(),
});

export const ReviewLogSchema = z.object({
  _id: z.string().optional(),
  clientEventId: z.string().uuid().optional(),
  nodeId: z.string().min(1),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  fsrsStateBefore: FsrsSnapshotPointSchema,
  fsrsStateAfter: FsrsSnapshotPointSchema,
  cmiAfter: z.number().min(1).max(100),
  domainScoresAfter: z.record(DomainKeySchema, z.number().min(0).max(100)),
  reviewedAt: z.string().datetime(),
});
export type ReviewLog = z.infer<typeof ReviewLogSchema>;

export const EngineeringLogAttachmentSchema = z.object({
  url: z.string().min(1),
  mimeType: z.string().min(1),
  caption: z.string().optional(),
});

export const EngineeringLogSchema = z.object({
  _id: z.string().optional(),
  nodeId: z.string().min(1),
  title: z.string().min(1),
  entryType: z.enum([
    "bench_proof",
    "schematic_note",
    "firmware_note",
    "postmortem",
  ]),
  markdown: z.string(),
  measurements: z
    .object({
      voltageV: z.number().optional(),
      currentA: z.number().optional(),
      temperatureC: z.number().optional(),
      notes: z.string().optional(),
    })
    .optional(),
  attachments: z.array(EngineeringLogAttachmentSchema).default([]),
  tags: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type EngineeringLog = z.infer<typeof EngineeringLogSchema>;

export const FeynmanGradeResponseSchema = z.object({
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  missingConcepts: z.array(z.string()),
  followUpQuestion: z.string(),
  provider: z.enum(["local", "cloud", "deterministic"]).optional(),
});
export type FeynmanGradeResponse = z.infer<typeof FeynmanGradeResponseSchema>;

export const SocraticTriageResponseSchema = z.object({
  nextQuestion: z.string().min(1),
  suspectedLayer: z.enum(["power", "ground", "signal", "firmware"]),
  suggestedCheck: z.string().min(1),
  provider: z.enum(["local", "cloud", "deterministic"]).optional(),
});
export type SocraticTriageResponse = z.infer<
  typeof SocraticTriageResponseSchema
>;

export const MutatedProblemResponseSchema = z.object({
  scenarioPrompt: z.string().min(1),
  hint: z.string().optional(),
  provider: z.enum(["local", "cloud", "deterministic"]).optional(),
});
export type MutatedProblemResponse = z.infer<
  typeof MutatedProblemResponseSchema
>;

export const SyncEventSchema = z.discriminatedUnion("type", [
  z.object({
    clientEventId: z.string().uuid(),
    type: z.literal("review_submission"),
    nodeId: z.string().min(1),
    rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    occurredAt: z.string().datetime(),
  }),
  z.object({
    clientEventId: z.string().uuid(),
    type: z.literal("note_update"),
    nodeId: z.string().min(1),
    notes: z.string(),
    occurredAt: z.string().datetime(),
  }),
  z.object({
    clientEventId: z.string().uuid(),
    type: z.literal("preflight_complete"),
    nodeId: z.string().min(1),
    checkedIds: z.array(z.string()),
    occurredAt: z.string().datetime(),
  }),
]);
export type SyncEvent = z.infer<typeof SyncEventSchema>;

export const SyncBatchRequestSchema = z.object({
  events: z.array(SyncEventSchema).max(100),
});
export type SyncBatchRequest = z.infer<typeof SyncBatchRequestSchema>;

export const CopilotSectionSchema = z.enum([
  "dashboard",
  "skill_tree",
  "lesson",
  "revision",
  "log",
  "inventory",
  "settings",
]);
export type CopilotSection = z.infer<typeof CopilotSectionSchema>;

export const CopilotContextSchema = z.object({
  route: z.string().min(1),
  section: CopilotSectionSchema,
  pageTitle: z.string().min(1),
  nodeId: z.string().optional(),
  nodeTitle: z.string().optional(),
  activeTab: z.string().optional(),
  questFilter: z.string().optional(),
  hardwareMode: HardwareAccessModeSchema.optional(),
  extraNotes: z.string().max(1000).optional(),
});
export type CopilotContext = z.infer<typeof CopilotContextSchema>;

export const CopilotChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});
export type CopilotChatMessage = z.infer<typeof CopilotChatMessageSchema>;

export const CopilotChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  context: CopilotContextSchema,
  history: z.array(CopilotChatMessageSchema).max(16).optional(),
});
export type CopilotChatRequest = z.infer<typeof CopilotChatRequestSchema>;

export const CopilotChatResponseSchema = z.object({
  reply: z.string().min(1),
  contextSummary: z.string().min(1),
  suggestedPrompts: z.array(z.string()).max(4),
  suggestedRoute: z.string().optional(),
  provider: z.enum(["local", "cloud", "deterministic"]).optional(),
});
export type CopilotChatResponse = z.infer<typeof CopilotChatResponseSchema>;

export const BenchBackupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string().datetime(),
  profile: ProfileSchema,
  userProgress: z.array(UserProgressSchema),
  engineeringLogs: z.array(EngineeringLogSchema),
  reviewLogs: z.array(ReviewLogSchema).default([]),
  curriculumNodes: z.array(CurriculumNodeSchema).optional(),
  curriculumPhases: z.array(PhaseDefinitionSchema).optional(),
  partsCatalog: z.array(CatalogPartSchema).optional(),
});
export type BenchBackup = z.infer<typeof BenchBackupSchema>;

export const GrowthTimelinePointSchema = z.object({
  timestamp: z.string().datetime(),
  cmi: z.number().min(0).max(100),
  programming: z.number().min(0).max(100),
  electrical: z.number().min(0).max(100),
  mechanical: z.number().min(0).max(100),
  math: z.number().min(0).max(100),
  physics: z.number().min(0).max(100),
});
export type GrowthTimelinePoint = z.infer<typeof GrowthTimelinePointSchema>;

export const GrowthTimelineResponseSchema = z.object({
  points: z.array(GrowthTimelinePointSchema),
});
export type GrowthTimelineResponse = z.infer<typeof GrowthTimelineResponseSchema>;
