import { z } from "zod";
import {
  DomainWeightsSchema,
  DreamProjectIdSchema,
  PartCategorySchema,
  ResourceTierSchema,
} from "./common.js";

export const VideoResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  durationMin: z.number().positive().optional(),
  tier: ResourceTierSchema.optional(),
});
export type VideoResource = z.infer<typeof VideoResourceSchema>;

export const ReadingResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  tier: ResourceTierSchema.optional(),
});
export type ReadingResource = z.infer<typeof ReadingResourceSchema>;

export const VirtualLabSchema = z.object({
  simulator: z.enum(["wokwi", "falstad", "freecad", "kicad", "linux"]),
  templateUrl: z.string().url(),
  expectedSerialOutput: z.string().optional(),
  requiredParts: z.array(z.string()).optional(),
  requiredConnections: z.array(z.string()).optional(),
});
export type VirtualLab = z.infer<typeof VirtualLabSchema>;

export const PreFlightCheckSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
});
export type PreFlightCheck = z.infer<typeof PreFlightCheckSchema>;

export const NodeTestSpecSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "concept_drill",
    "schematic_audit",
    "code_debug",
    "virtual_lab",
    "hil_proof",
  ]),
  title: z.string().min(1),
  prompt: z.string().min(1),
  rubric: z.string().min(1),
  mistakeTags: z.array(z.string()).default([]),
  safetyCriticalRules: z.array(z.string()).default([]),
});
export type NodeTestSpec = z.infer<typeof NodeTestSpecSchema>;

export const FeynmanRubricSchema = z.object({
  prompt: z.string().min(1),
  referenceSummary: z.string().min(1),
  keyConcepts: z.array(z.string().min(1)).min(2),
  passingScore: z.number().min(0).max(100).default(75),
});
export type FeynmanRubric = z.infer<typeof FeynmanRubricSchema>;

export const DrillOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});
export type DrillOption = z.infer<typeof DrillOptionSchema>;

export const DrillQuestionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["mcq", "numeric"]),
  prompt: z.string().min(1),
  options: z.array(DrillOptionSchema).optional(),
  expectedOptionId: z.string().optional(),
  expectedNumber: z.number().optional(),
  tolerance: z.number().positive().optional(),
  unit: z.string().optional(),
  mistakeTag: z.string().min(1),
  safetyCriticalRule: z.string().optional(),
  optionSafetyRules: z.record(z.string(), z.string()).optional(),
  explanation: z.string().min(1),
});
export type DrillQuestion = z.infer<typeof DrillQuestionSchema>;

export const SchematicHotspotSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  x: z.number().min(0).max(440),
  y: z.number().min(0).max(220),
  description: z.string().min(1),
  isFault: z.boolean(),
  mistakeTag: z.string().optional(),
  safetyCriticalRule: z.string().optional(),
});
export type SchematicHotspot = z.infer<typeof SchematicHotspotSchema>;

export const SchematicAuditSpecSchema = z.object({
  nodeId: z.string().min(1),
  title: z.string().min(1),
  instructions: z.string().min(1),
  hotspots: z.array(SchematicHotspotSchema).min(2),
});
export type SchematicAuditSpec = z.infer<typeof SchematicAuditSpecSchema>;

export const CppChallengeSpecSchema = z.object({
  challengeId: z.string().min(1),
  nodeId: z.string().min(1),
  title: z.string().min(1),
  prompt: z.string().min(1),
  starterCode: z.string().min(1),
  harnessCpp: z.string().min(1),
  expectedMistakeTags: z.array(z.string()).default([]),
});
export type CppChallengeSpec = z.infer<typeof CppChallengeSpecSchema>;

export const CurriculumNodeSchema = z.object({
  _id: z.string().regex(/^node_p[0-7]_[a-z0-9_]+$/),
  phase: z.number().int().min(0).max(7),
  order: z.number().int().min(1),
  isBoss: z.boolean(),
  isGatekeeper: z.boolean(),
  title: z.string().min(1),
  summary: z.string().min(1),
  estimatedHours: z.number().positive(),
  requiresPhysicalHardware: z.boolean(),
  requiredSkus: z.array(z.string()),
  curriculumWeight: z.number().positive(),
  domainWeights: DomainWeightsSchema,
  safetyCriticalRules: z.array(z.string()),
  preFlightSafetyChecks: z.array(PreFlightCheckSchema),
  prerequisites: z.array(z.string()),
  unlocksDreamProjects: z.array(DreamProjectIdSchema),
  xpReward: z.number().int().positive(),
  justInTimeCppTopics: z.array(z.string()),
  quickReferenceTips: z.array(z.string().min(1)).optional(),
  resources: z.object({
    videos: z.array(VideoResourceSchema),
    readings: z.array(ReadingResourceSchema),
    virtualLab: VirtualLabSchema,
  }),
  tests: z.array(NodeTestSpecSchema).min(1),
  feynmanRubric: FeynmanRubricSchema,
  drillBank: z.array(DrillQuestionSchema).optional(),
  schematicAudit: SchematicAuditSpecSchema.optional(),
  cppChallenge: CppChallengeSpecSchema.optional(),
});
export type CurriculumNode = z.infer<typeof CurriculumNodeSchema>;

export const PhaseDefinitionSchema = z.object({
  phase: z.number().int().min(0).max(7),
  slug: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  goal: z.string().min(1),
  targetHoursRange: z.string().min(1),
  hardwareModeLabel: z.string().min(1),
  unlocksSummary: z.string().min(1),
  bossNodeId: z.string().min(1),
  isOptionalTrack: z.boolean().default(false),
});
export type PhaseDefinition = z.infer<typeof PhaseDefinitionSchema>;

export const CatalogPartSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: PartCategorySchema,
  notes: z.string().default(""),
});
export type CatalogPart = z.infer<typeof CatalogPartSchema>;
