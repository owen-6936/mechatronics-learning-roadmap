import { z } from "zod";
import {
  ClassNameSchema,
  DomainKeySchema,
  DreamProjectIdSchema,
  HardwareAccessModeSchema,
  HintAggressivenessSchema,
  MasteryRankSchema,
  PreferredFrameworkSchema,
} from "./common.js";

export const InventoryItemSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: z.enum([
    "mcu",
    "power",
    "switching",
    "sensor",
    "actuator",
    "audio",
    "tools",
    "mechanical",
    "linux",
  ]),
  quantity: z.number().int().min(0),
  notes: z.string().optional(),
});
export type InventoryItem = z.infer<typeof InventoryItemSchema>;

export const BadgeRecordSchema = z.object({
  badgeId: z.string().min(1),
  name: z.string().min(1),
  earnedAt: z.string().datetime(),
});
export type BadgeRecord = z.infer<typeof BadgeRecordSchema>;

export const ActiveFocusedSprintSchema = z.object({
  domain: DomainKeySchema,
  startedAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  sprintBossNodeId: z.string().optional(),
  sprintBossCompleted: z.boolean().default(false),
});
export type ActiveFocusedSprint = z.infer<typeof ActiveFocusedSprintSchema>;

export const PillarStatSchema = z.object({
  score: z.number().min(0).max(100),
  delta30d: z.number(),
});
export type PillarStat = z.infer<typeof PillarStatSchema>;

export const ImbalanceAlertSchema = z.object({
  laggingDomain: DomainKeySchema,
  leadingDomain: DomainKeySchema,
  gapPoints: z.number().min(0),
  recommendedNodeIds: z.array(z.string()),
});
export type ImbalanceAlert = z.infer<typeof ImbalanceAlertSchema>;

export const MasterySnapshotSchema = z.object({
  cmiScore: z.number().min(1).max(100),
  currentClass: ClassNameSchema,
  probationUntil: z.string().datetime().nullable(),
  probationTargetClass: ClassNameSchema.nullable(),
  pillars: z.object({
    programming: PillarStatSchema,
    electrical: PillarStatSchema,
    mechanical: PillarStatSchema,
  }),
  foundations: z.object({
    math: PillarStatSchema,
    physics: PillarStatSchema,
  }),
  overdueReviewsCount: z.number().int().min(0),
  lowestCompletedPhaseRetrievability: z.number().min(0).max(1).nullable(),
  revisionGateLocked: z.boolean(),
  imbalanceAlert: ImbalanceAlertSchema.nullable(),
  computedAt: z.string().datetime(),
});
export type MasterySnapshot = z.infer<typeof MasterySnapshotSchema>;

export const ProfileSettingsSchema = z.object({
  preferredFramework: PreferredFrameworkSchema,
  hardwareAccessMode: HardwareAccessModeSchema,
  dailyGoalMinutes: z.number().int().min(5).max(480),
  studyWindow: z.object({
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
    timezone: z.string().min(1),
  }),
  hintAggressiveness: HintAggressivenessSchema,
});
export type ProfileSettings = z.infer<typeof ProfileSettingsSchema>;

export const GamificationSchema = z.object({
  totalXp: z.number().int().min(0),
  rank: MasteryRankSchema,
  currentStreak: z.number().int().min(0),
  longestStreak: z.number().int().min(0),
  lastActivityDate: z.string().nullable(),
  streakFreezesAvailable: z.number().int().min(0),
  weeklyMilestoneProgress: z.number().int().min(0),
  badges: z.array(BadgeRecordSchema),
});
export type Gamification = z.infer<typeof GamificationSchema>;

export const ProfileSchema = z.object({
  _id: z.literal("solo_profile"),
  displayName: z.string().min(1),
  targetDreamProjects: z.array(DreamProjectIdSchema),
  settings: ProfileSettingsSchema,
  activeFocusedSprint: ActiveFocusedSprintSchema.nullable(),
  gamification: GamificationSchema,
  inventory: z.array(InventoryItemSchema),
  masterySnapshot: MasterySnapshotSchema,
  updatedAt: z.string().datetime(),
});
export type Profile = z.infer<typeof ProfileSchema>;
