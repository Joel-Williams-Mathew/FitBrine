import { addDaysKey, isValidDateKey, todayKey, weekStartKey } from "@/lib/dates";
import { roundDistanceKm } from "./stride";
import type { WeeklyTargets, Workout } from "./types";

export const WEEKLY_TARGET_KEYS = ["pushups", "pullups", "gym", "run", "walk"] as const;

export type WeeklyTargetKey = (typeof WEEKLY_TARGET_KEYS)[number];

export const DEFAULT_WEEKLY_TARGETS: WeeklyTargets = {
  pushups: 0,
  pullups: 0,
  gym: 0,
  run: 0,
  walk: 0,
};

export interface WeeklyTargetMeta {
  key: WeeklyTargetKey;
  label: string;
  short: string;
  unit: string;
  unitShort: string;
  color: string;
  description: string;
  max: number;
  step: number;
}

export const WEEKLY_TARGET_META: Record<WeeklyTargetKey, WeeklyTargetMeta> = {
  pushups: {
    key: "pushups",
    label: "Pushups",
    short: "PUSH",
    unit: "reps / week",
    unitShort: "reps",
    color: "#38BDF8",
    description: "Total pressing volume this week.",
    max: 20000,
    step: 50,
  },
  pullups: {
    key: "pullups",
    label: "Pullups",
    short: "PULL",
    unit: "reps / week",
    unitShort: "reps",
    color: "#A78BFA",
    description: "Total pulling volume this week.",
    max: 5000,
    step: 10,
  },
  gym: {
    key: "gym",
    label: "Gym Days",
    short: "GYM",
    unit: "days / week",
    unitShort: "days",
    color: "#22C55E",
    description: "Unique gym days this week.",
    max: 7,
    step: 1,
  },
  run: {
    key: "run",
    label: "Running",
    short: "RUN",
    unit: "km / week",
    unitShort: "km",
    color: "#F97316",
    description: "Running distance this week.",
    max: 500,
    step: 1,
  },
  walk: {
    key: "walk",
    label: "Walking",
    short: "WALK",
    unit: "km / week",
    unitShort: "km",
    color: "#14B8A6",
    description: "Walking distance this week.",
    max: 500,
    step: 1,
  },
};

function clampTarget(value: unknown, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

/** Coerces untrusted persisted data into a safe target set. */
export function normaliseWeeklyTargets(value: unknown): WeeklyTargets {
  const source =
    value && typeof value === "object" ? (value as Partial<Record<WeeklyTargetKey, unknown>>) : {};
  return {
    pushups: clampTarget(source.pushups, WEEKLY_TARGET_META.pushups.max),
    pullups: clampTarget(source.pullups, WEEKLY_TARGET_META.pullups.max),
    gym: clampTarget(source.gym, WEEKLY_TARGET_META.gym.max),
    run: clampTarget(source.run, WEEKLY_TARGET_META.run.max),
    walk: clampTarget(source.walk, WEEKLY_TARGET_META.walk.max),
  };
}

export function hasWeeklyTargets(targets: WeeklyTargets): boolean {
  return WEEKLY_TARGET_KEYS.some((key) => (targets[key] ?? 0) > 0);
}

export interface WeekWindow {
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Sunday, YYYY-MM-DD. */
  end: string;
}

export function weekWindow(today = todayKey()): WeekWindow {
  const start = weekStartKey(today);
  return { start, end: addDaysKey(start, 6) };
}

export interface WeeklyProgressEntry {
  key: WeeklyTargetKey;
  label: string;
  short: string;
  unit: string;
  unitShort: string;
  color: string;
  value: number;
  target: number;
  remaining: number;
  percent: number;
  met: boolean;
}

/**
 * Computes progress against the current Monday–Sunday week. Purely derived from
 * workouts, so it resets automatically and survives reloads without extra state.
 */
export function getWeeklyProgress(
  workouts: Workout[],
  targets: WeeklyTargets | null | undefined,
  today = todayKey(),
): WeeklyProgressEntry[] {
  const { start, end } = weekWindow(today);
  const safeTargets = normaliseWeeklyTargets(targets);

  let pushups = 0;
  let pullups = 0;
  let run = 0;
  let walk = 0;
  const gymDates = new Set<string>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    if (workout.workoutDate < start || workout.workoutDate > end) continue;

    if (workout.activityType === "pushups") pushups += Math.max(0, workout.repetitions);
    if (workout.activityType === "pullups") pullups += Math.max(0, workout.repetitions);
    if (workout.activityType === "gym") gymDates.add(workout.workoutDate);
    if (workout.activityType === "run") run += Math.max(0, workout.distanceKm ?? 0);
    if (workout.activityType === "walk") walk += Math.max(0, workout.distanceKm ?? 0);
  }

  const values: Record<WeeklyTargetKey, number> = {
    pushups,
    pullups,
    gym: gymDates.size,
    run: roundDistanceKm(run),
    walk: roundDistanceKm(walk),
  };

  return WEEKLY_TARGET_KEYS.map((key) => {
    const meta = WEEKLY_TARGET_META[key];
    const target = Math.max(0, Math.round(safeTargets[key] ?? 0));
    const value = values[key];
    const remaining = Math.max(0, target - value);
    const percent = target <= 0 ? 0 : Math.min(100, (value / target) * 100);
    return {
      key,
      label: meta.label,
      short: meta.short,
      unit: meta.unit,
      unitShort: meta.unitShort,
      color: meta.color,
      value,
      target,
      remaining,
      percent: Number(percent.toFixed(1)),
      met: target > 0 && remaining === 0,
    };
  });
}

export function activeWeeklyTargets(
  workouts: Workout[],
  targets: WeeklyTargets | null | undefined,
  today = todayKey(),
): WeeklyProgressEntry[] {
  return getWeeklyProgress(workouts, targets, today).filter((entry) => entry.target > 0);
}

export function weeklyDistanceKm(
  workouts: Workout[],
  activityType: "run" | "walk",
  today = todayKey(),
): number {
  const { start, end } = weekWindow(today);
  const total = workouts.reduce((sum, workout) => {
    if (workout.activityType !== activityType) return sum;
    if (!isValidDateKey(workout.workoutDate)) return sum;
    if (workout.workoutDate < start || workout.workoutDate > end) return sum;
    return sum + Math.max(0, workout.distanceKm ?? 0);
  }, 0);
  return roundDistanceKm(total);
}

export function isDistanceTarget(key: WeeklyTargetKey): key is "run" | "walk" {
  return key === "run" || key === "walk";
}
