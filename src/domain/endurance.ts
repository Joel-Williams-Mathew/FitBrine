import { addDaysKey, formatDateKeyShort, isValidDateKey, todayKey, weekStartKey } from "@/lib/dates";
import { isDistanceActivity, roundDistanceKm } from "./stride";
import type { DistanceActivityType, Workout } from "./types";

/** Seconds per kilometre, or null when pace cannot be derived honestly. */
export function paceSecondsFor(distanceKm: number, durationMinutes: number): number | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(durationMinutes)) return null;
  if (distanceKm <= 0 || durationMinutes <= 0) return null;
  return Math.round((durationMinutes * 60) / distanceKm);
}

export function formatPaceSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} /km`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")} /km`;
}

export interface DistanceRecord {
  date: string;
  activityType: DistanceActivityType;
  distanceKm: number;
  durationMinutes: number;
  paceSeconds: number | null;
  pace: string | null;
}

function toRecord(workout: Workout): DistanceRecord {
  const distanceKm = Math.max(0, workout.distanceKm ?? 0);
  const durationMinutes = Math.max(0, workout.durationMinutes ?? 0);
  const seconds = paceSecondsFor(distanceKm, durationMinutes);
  return {
    date: workout.workoutDate,
    activityType: workout.activityType as DistanceActivityType,
    distanceKm,
    durationMinutes,
    paceSeconds: seconds,
    pace: seconds === null ? null : formatPaceSeconds(seconds),
  };
}

export interface EnduranceSummary {
  lifetimeDistanceKm: number;
  runDistanceKm: number;
  walkDistanceKm: number;
  runSessions: number;
  walkSessions: number;
  timedSessions: number;
  totalDurationMinutes: number;
  longestRun: DistanceRecord | null;
  longestWalk: DistanceRecord | null;
  bestRunPace: DistanceRecord | null;
  bestWalkPace: DistanceRecord | null;
  /** Fastest average pace across runs of at least 5 km. Not a true 5K split. */
  best5kPace: DistanceRecord | null;
  /** Fastest average pace across runs of at least 10 km. Not a true 10K split. */
  best10kPace: DistanceRecord | null;
  averageRunPaceSeconds: number | null;
  averageWalkPaceSeconds: number | null;
}

/**
 * Derives endurance depth from the same authoritative workouts used elsewhere.
 * No splits are stored, so "best 5K" is honestly the fastest average pace of a
 * run that covered at least 5 km.
 */
export function buildEnduranceSummary(workouts: Workout[]): EnduranceSummary {
  let runDistanceKm = 0;
  let walkDistanceKm = 0;
  let runSessions = 0;
  let walkSessions = 0;
  let timedSessions = 0;
  let totalDurationMinutes = 0;
  let runDurationMinutes = 0;
  let walkDurationMinutes = 0;

  let longestRun: DistanceRecord | null = null;
  let longestWalk: DistanceRecord | null = null;
  let bestRunPace: DistanceRecord | null = null;
  let bestWalkPace: DistanceRecord | null = null;
  let best5kPace: DistanceRecord | null = null;
  let best10kPace: DistanceRecord | null = null;

  for (const workout of workouts) {
    if (!isDistanceActivity(workout.activityType)) continue;
    if (!isValidDateKey(workout.workoutDate)) continue;
    const distanceKm = Math.max(0, workout.distanceKm ?? 0);
    if (distanceKm <= 0) continue;

    const record = toRecord(workout);
    if (workout.activityType === "run") {
      runDistanceKm += distanceKm;
      runSessions += 1;
      if (!longestRun || distanceKm > longestRun.distanceKm) longestRun = record;
      if (record.paceSeconds !== null) {
        if (!bestRunPace || record.paceSeconds < bestRunPace.paceSeconds!) bestRunPace = record;
        if (distanceKm >= 5 && (!best5kPace || record.paceSeconds < best5kPace.paceSeconds!)) {
          best5kPace = record;
        }
        if (distanceKm >= 10 && (!best10kPace || record.paceSeconds < best10kPace.paceSeconds!)) {
          best10kPace = record;
        }
      }
    } else {
      walkDistanceKm += distanceKm;
      walkSessions += 1;
      if (!longestWalk || distanceKm > longestWalk.distanceKm) longestWalk = record;
      if (record.paceSeconds !== null) {
        if (!bestWalkPace || record.paceSeconds < bestWalkPace.paceSeconds!) bestWalkPace = record;
      }
    }

    if (record.durationMinutes > 0) {
      timedSessions += 1;
      totalDurationMinutes += record.durationMinutes;
      if (workout.activityType === "run") runDurationMinutes += record.durationMinutes;
      else walkDurationMinutes += record.durationMinutes;
    }
  }

  return {
    lifetimeDistanceKm: roundDistanceKm(runDistanceKm + walkDistanceKm),
    runDistanceKm: roundDistanceKm(runDistanceKm),
    walkDistanceKm: roundDistanceKm(walkDistanceKm),
    runSessions,
    walkSessions,
    timedSessions,
    totalDurationMinutes,
    longestRun,
    longestWalk,
    bestRunPace,
    bestWalkPace,
    best5kPace,
    best10kPace,
    averageRunPaceSeconds:
      runDurationMinutes > 0 && runDistanceKm > 0
        ? Math.round((runDurationMinutes * 60) / runDistanceKm)
        : null,
    averageWalkPaceSeconds:
      walkDurationMinutes > 0 && walkDistanceKm > 0
        ? Math.round((walkDurationMinutes * 60) / walkDistanceKm)
        : null,
  };
}

export interface PacePoint {
  id: string;
  date: string;
  label: string;
  activityType: DistanceActivityType;
  distanceKm: number;
  durationMinutes: number;
  paceSeconds: number;
  pace: string;
}

/** Chronological pace trend for workouts that recorded both distance and duration. */
export function buildPaceSeries(
  workouts: Workout[],
  activityType: DistanceActivityType,
  maxPoints = 40,
): PacePoint[] {
  const points: PacePoint[] = [];
  for (const workout of workouts) {
    if (workout.activityType !== activityType) continue;
    if (!isValidDateKey(workout.workoutDate)) continue;
    const distanceKm = Math.max(0, workout.distanceKm ?? 0);
    const durationMinutes = Math.max(0, workout.durationMinutes ?? 0);
    const seconds = paceSecondsFor(distanceKm, durationMinutes);
    if (seconds === null) continue;
    points.push({
      id: workout.id,
      date: workout.workoutDate,
      label: formatDateKeyShort(workout.workoutDate),
      activityType,
      distanceKm,
      durationMinutes,
      paceSeconds: seconds,
      pace: formatPaceSeconds(seconds),
    });
  }
  points.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return points.length > maxPoints ? points.slice(-maxPoints) : points;
}

export interface WeeklyDistancePoint {
  weekStart: string;
  label: string;
  runDistanceKm: number;
  walkDistanceKm: number;
  distanceKm: number;
  runSessions: number;
  walkSessions: number;
}

/** Last N Monday-based weeks, oldest first, with per-week distance totals. */
export function buildWeeklyDistanceSeries(
  workouts: Workout[],
  weeks = 12,
  endKey = todayKey(),
): WeeklyDistancePoint[] {
  const safeWeeks = Math.max(1, Math.floor(weeks));
  const currentStart = weekStartKey(endKey);
  const points: WeeklyDistancePoint[] = [];
  const index = new Map<string, WeeklyDistancePoint>();

  for (let i = safeWeeks - 1; i >= 0; i -= 1) {
    const start = addDaysKey(currentStart, -7 * i);
    const point: WeeklyDistancePoint = {
      weekStart: start,
      label: formatDateKeyShort(start),
      runDistanceKm: 0,
      walkDistanceKm: 0,
      distanceKm: 0,
      runSessions: 0,
      walkSessions: 0,
    };
    points.push(point);
    index.set(start, point);
  }

  for (const workout of workouts) {
    if (!isDistanceActivity(workout.activityType)) continue;
    if (!isValidDateKey(workout.workoutDate)) continue;
    const distanceKm = Math.max(0, workout.distanceKm ?? 0);
    if (distanceKm <= 0) continue;
    const point = index.get(weekStartKey(workout.workoutDate));
    if (!point) continue;
    if (workout.activityType === "run") {
      point.runDistanceKm += distanceKm;
      point.runSessions += 1;
    } else {
      point.walkDistanceKm += distanceKm;
      point.walkSessions += 1;
    }
  }

  for (const point of points) {
    point.runDistanceKm = roundDistanceKm(point.runDistanceKm);
    point.walkDistanceKm = roundDistanceKm(point.walkDistanceKm);
    point.distanceKm = roundDistanceKm(point.runDistanceKm + point.walkDistanceKm);
  }
  return points;
}
