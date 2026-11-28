import { z } from "zod";
import {
  DomainWeightsSchema,
  DreamProjectIdSchema,
  PartCategorySchema,
} from "./common.js";

export const VideoResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  durationMin: z.number().positive().optional(),
});
export type VideoResource = z.infer<typeof VideoResourceSchema>;

export const ReadingResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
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
  resources: z.object({
    videos: z.array(VideoResourceSchema),
    readings: z.array(ReadingResourceSchema),
    virtualLab: VirtualLabSchema,
  }),
  tests: z.array(NodeTestSpecSchema).min(1),
  feynmanRubric: FeynmanRubricSchema,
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
});
export type PhaseDefinition = z.infer<typeof PhaseDefinitionSchema>;

export const CatalogPartSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: PartCategorySchema,
  notes: z.string().default(""),
});
export type CatalogPart = z.infer<typeof CatalogPartSchema>;
