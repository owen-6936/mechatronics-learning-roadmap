import { z } from "zod";

export const DomainKeySchema = z.enum([
  "programming",
  "electrical",
  "mechanical",
  "math",
  "physics",
]);
export type DomainKey = z.infer<typeof DomainKeySchema>;

export const CorePillarKeySchema = z.enum([
  "programming",
  "electrical",
  "mechanical",
]);
export type CorePillarKey = z.infer<typeof CorePillarKeySchema>;

export const DreamProjectIdSchema = z.enum([
  "pd_power_station",
  "ai_agent",
  "drone",
  "compute_pooler",
]);
export type DreamProjectId = z.infer<typeof DreamProjectIdSchema>;

export const HardwareAccessModeSchema = z.enum([
  "virtual_only",
  "hybrid",
  "bench_full",
]);
export type HardwareAccessMode = z.infer<typeof HardwareAccessModeSchema>;

export const PreferredFrameworkSchema = z.enum([
  "esp-idf",
  "platformio-arduino",
]);
export type PreferredFramework = z.infer<typeof PreferredFrameworkSchema>;

export const HintAggressivenessSchema = z.enum([
  "socratic",
  "guided",
  "minimal",
]);
export type HintAggressiveness = z.infer<typeof HintAggressivenessSchema>;

export const DifficultyTierSchema = z.enum(["amateur", "pro", "expert"]);
export type DifficultyTier = z.infer<typeof DifficultyTierSchema>;

export const ResourceTierSchema = z.enum(["essentials", "extras", "expert"]);
export type ResourceTier = z.infer<typeof ResourceTierSchema>;

export const NodeStatusSchema = z.enum([
  "locked",
  "available",
  "in_progress",
  "virtual_passed",
  "mastered",
]);
export type NodeStatus = z.infer<typeof NodeStatusSchema>;

export const TestTypeSchema = z.enum([
  "concept_drill",
  "schematic_audit",
  "code_debug",
  "virtual_lab",
  "hil_proof",
  "feynman",
  "gatekeeper",
  "hardcore_exam",
  "remedial_drill",
]);
export type TestType = z.infer<typeof TestTypeSchema>;

export const ClassNameSchema = z.enum([
  "Class I: Bench Apprentice",
  "Class II: Circuit Technician",
  "Class III: Embedded Engineer",
  "Class IV: Mechatronics Builder",
  "Class V: Systems Integrator",
  "Class VI: Systems Grandmaster",
]);
export type ClassName = z.infer<typeof ClassNameSchema>;

export const MasteryRankSchema = z.enum([
  "Breadboard Novice",
  "Circuit Tactician",
  "RTOS Architect",
  "Control Theorist",
  "Systems Grandmaster",
]);
export type MasteryRank = z.infer<typeof MasteryRankSchema>;

export const DomainWeightsSchema = z
  .object({
    programming: z.number().min(0).max(1),
    electrical: z.number().min(0).max(1),
    mechanical: z.number().min(0).max(1),
    math: z.number().min(0).max(1),
    physics: z.number().min(0).max(1),
  })
  .refine(
    (w) => {
      const sum =
        w.programming + w.electrical + w.mechanical + w.math + w.physics;
      return Math.abs(sum - 1) <= 1e-6;
    },
    { message: "domainWeights must sum to 1.0" }
  );
export type DomainWeights = z.infer<typeof DomainWeightsSchema>;

export const PartCategorySchema = z.enum([
  "mcu",
  "power",
  "switching",
  "sensor",
  "actuator",
  "audio",
  "tools",
  "mechanical",
  "linux",
]);
export type PartCategory = z.infer<typeof PartCategorySchema>;
