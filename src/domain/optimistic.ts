import { uid } from "@/lib/utils";
import { computeStats } from "./stats";
import type { HunterSnapshot, Workout, WorkoutInput } from "./types";
import { makeXpRecord, xpForWorkout } from "./xp";

export interface OptimisticWorkoutOptions {
  /** Stable ID so a queued record keeps the same identity across reloads. */
  id?: string;
  createdAt?: string;
}

/** Builds the workout the System would record, before the server confirms it. */
export function makeOptimisticWorkout(
  input: WorkoutInput,
  userId: string,
  options: OptimisticWorkoutOptions = {},
): Workout {
  const now = options.createdAt ?? new Date().toISOString();
  return {
    id: options.id ?? uid("offline"),
    userId,
    activityType: input.activityType,
    exerciseName: input.exerciseName,
    repetitions: input.repetitions,
    distanceKm: input.distanceKm,
    steps: input.steps,
    durationMinutes: input.durationMinutes,
    workoutDate: input.workoutDate,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Add-only optimistic patch. Rank history and achievement unlocks are left to
 * the authoritative server recalculation; only workout-derived stats and the
 * workout XP entry are previewed locally.
 */
export function applyOptimisticWorkout(
  snapshot: HunterSnapshot,
  input: WorkoutInput,
  options: OptimisticWorkoutOptions = {},
): HunterSnapshot {
  const workout = makeOptimisticWorkout(input, snapshot.profile.userId, options);
  if (snapshot.workouts.some((entry) => entry.id === workout.id)) return snapshot;

  const workouts = [...snapshot.workouts, workout];
  const xpRecord = makeXpRecord(
    snapshot.profile.userId,
    xpForWorkout(input.activityType),
    `Workout recorded: ${input.exerciseName}`,
    `xp_offline_${workout.id}`,
    workout.createdAt,
  );

  return {
    ...snapshot,
    workouts,
    stats: computeStats(workouts),
    xpRecords: [...snapshot.xpRecords, xpRecord],
  };
}
