import { z } from "zod";
import type { ProfilePatch, SettingsPatch, WorkoutInput } from "./types";
import { workoutSchema } from "./validation";
import { normaliseWeeklyTargets } from "./weekly";

/**
 * Upper bound for a single archive import. Keeps hostile or accidental files
 * from locking up the browser or hammering the database.
 */
export const MAX_IMPORT_WORKOUTS = 5_000;

const MAX_AVATAR_LENGTH = 2_000_000;

const importProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(20)
      .regex(/^[a-zA-Z0-9_]+$/)
      .optional(),
    avatarUrl: z.string().max(MAX_AVATAR_LENGTH).nullable().optional(),
    bio: z.string().trim().max(160).optional(),
    age: z.number().int().min(13).max(100).nullable().optional(),
    heightCm: z.number().min(80).max(260).nullable().optional(),
    weightKg: z.number().min(25).max(400).nullable().optional(),
    fitnessGoal: z
      .enum(["build_strength", "build_muscle", "lose_fat", "improve_endurance", "general_fitness"])
      .nullable()
      .optional(),
    experienceLevel: z.enum(["beginner", "intermediate", "advanced", "elite"]).nullable().optional(),
  })
  .partial()
  .passthrough();

const importSettingsSchema = z
  .object({
    notificationsEnabled: z.boolean().optional(),
    rankUpNotifications: z.boolean().optional(),
    achievementNotifications: z.boolean().optional(),
    streakNotifications: z.boolean().optional(),
    weeklySummary: z.boolean().optional(),
    weeklyTargets: z
      .object({
        pushups: z.number().optional(),
        pullups: z.number().optional(),
        gym: z.number().optional(),
        run: z.number().optional(),
        walk: z.number().optional(),
      })
      .partial()
      .optional(),
  })
  .partial()
  .passthrough();

const archiveSchema = z
  .object({
    exportedAt: z.string().optional(),
    mode: z.string().optional(),
    profile: importProfileSchema.optional(),
    settings: importSettingsSchema.optional(),
    workouts: z.array(z.unknown()),
  })
  .passthrough();

export interface ParsedHunterArchive {
  profile: ProfilePatch;
  settings: SettingsPatch;
  workouts: WorkoutInput[];
  /** Workouts present in the file that failed validation and were ignored. */
  skipped: number;
}

/** Stable identity for duplicate detection, matching the database unique index. */
export function workoutKey(workout: {
  activityType: string;
  workoutDate: string;
  repetitions: number;
  distanceKm?: number;
  steps?: number;
  exerciseName: string;
}): string {
  return [
    workout.activityType,
    workout.workoutDate,
    workout.repetitions,
    workout.distanceKm ?? 0,
    workout.steps ?? 0,
    workout.exerciseName.trim().toLowerCase(),
  ].join("|");
}

function buildProfile(value: z.infer<typeof importProfileSchema> | undefined): ProfilePatch {
  const patch: ProfilePatch = {};
  if (!value) return patch;
  if (value.username !== undefined) patch.username = value.username;
  if (value.avatarUrl !== undefined) patch.avatarUrl = value.avatarUrl;
  if (value.bio !== undefined) patch.bio = value.bio;
  if (value.age !== undefined) patch.age = value.age;
  if (value.heightCm !== undefined) patch.heightCm = value.heightCm;
  if (value.weightKg !== undefined) patch.weightKg = value.weightKg;
  if (value.fitnessGoal !== undefined) patch.fitnessGoal = value.fitnessGoal;
  if (value.experienceLevel !== undefined) patch.experienceLevel = value.experienceLevel;
  return patch;
}

function buildSettings(value: z.infer<typeof importSettingsSchema> | undefined): SettingsPatch {
  const patch: SettingsPatch = {};
  if (!value) return patch;
  if (value.notificationsEnabled !== undefined) patch.notificationsEnabled = value.notificationsEnabled;
  if (value.rankUpNotifications !== undefined) patch.rankUpNotifications = value.rankUpNotifications;
  if (value.achievementNotifications !== undefined) {
    patch.achievementNotifications = value.achievementNotifications;
  }
  if (value.streakNotifications !== undefined) patch.streakNotifications = value.streakNotifications;
  if (value.weeklySummary !== undefined) patch.weeklySummary = value.weeklySummary;
  if (value.weeklyTargets !== undefined) {
    patch.weeklyTargets = normaliseWeeklyTargets(value.weeklyTargets);
  }
  return patch;
}

/**
 * Parses and validates a FITBRINE export. Only portable, user-owned data is
 * accepted — derived values such as rank, XP and achievements are always
 * recomputed by the engine after import, never trusted from the file.
 */
export function parseHunterArchive(payload: unknown): ParsedHunterArchive {
  let raw = payload;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      throw new Error("That file is not valid JSON.");
    }
  }

  const parsed = archiveSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("That file is not a FITBRINE Hunter archive.");
  }

  if (parsed.data.workouts.length > MAX_IMPORT_WORKOUTS) {
    throw new Error(
      `That archive contains too many workouts (maximum ${MAX_IMPORT_WORKOUTS.toLocaleString()}).`,
    );
  }

  const workouts: WorkoutInput[] = [];
  let skipped = 0;
  const seen = new Set<string>();

  for (const entry of parsed.data.workouts) {
    const result = workoutSchema.safeParse(entry);
    if (!result.success) {
      skipped += 1;
      continue;
    }
    const workout: WorkoutInput = {
      activityType: result.data.activityType,
      exerciseName: result.data.exerciseName,
      repetitions: result.data.repetitions,
      distanceKm: result.data.distanceKm,
      steps: result.data.steps,
      durationMinutes: result.data.durationMinutes,
      workoutDate: result.data.workoutDate,
      notes: result.data.notes,
    };
    const key = workoutKey(workout);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    workouts.push(workout);
  }

  return {
    profile: buildProfile(parsed.data.profile),
    settings: buildSettings(parsed.data.settings),
    workouts,
    skipped,
  };
}
