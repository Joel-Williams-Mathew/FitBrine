import { addDaysKey, dateKey, daysBetweenKeys, isValidDateKey, monthKeyFromKey, todayKey } from "@/lib/dates";
import type { FitnessStats, Workout } from "./types";

export function createEmptyStats(): FitnessStats {
  return {
    totalPushups: 0,
    totalPullups: 0,
    totalGymDays: 0,
    totalActiveDays: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalWorkouts: 0,
    activeDates: [],
    gymDates: [],
    lastActiveDate: null,
    monthlyMaxActiveDays: 0,
  };
}

export function computeStats(workouts: Workout[]): FitnessStats {
  let totalPushups = 0;
  let totalPullups = 0;
  const activeDates = new Set<string>();
  const gymDates = new Set<string>();
  const monthCounts = new Map<string, number>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    activeDates.add(workout.workoutDate);
    if (workout.activityType === "gym") gymDates.add(workout.workoutDate);
    if (workout.activityType === "pushups") totalPushups += Math.max(0, workout.repetitions);
    if (workout.activityType === "pullups") totalPullups += Math.max(0, workout.repetitions);
  }

  const sortedActive = [...activeDates].sort();
  for (const date of sortedActive) {
    const month = monthKeyFromKey(date);
    monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
  }

  return {
    totalPushups,
    totalPullups,
    totalGymDays: gymDates.size,
    totalActiveDays: sortedActive.length,
    currentStreak: computeCurrentStreak(sortedActive),
    longestStreak: computeLongestStreak(sortedActive),
    totalWorkouts: workouts.length,
    activeDates: sortedActive,
    gymDates: [...gymDates].sort(),
    lastActiveDate: sortedActive.length > 0 ? sortedActive[sortedActive.length - 1]! : null,
    monthlyMaxActiveDays: monthCounts.size > 0 ? Math.max(...monthCounts.values()) : 0,
  };
}

export function computeCurrentStreak(activeDates: string[], today = todayKey()): number {
  if (activeDates.length === 0) return 0;
  const set = new Set(activeDates);
  let cursor = today;

  // Today is not "missed" until it ends, so a streak can still be alive from yesterday.
  if (!set.has(cursor)) {
    cursor = addDaysKey(today, -1);
    if (!set.has(cursor)) return 0;
  }

  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

export function computeLongestStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  let longest = 1;
  let run = 1;

  for (let i = 1; i < activeDates.length; i += 1) {
    const previous = activeDates[i - 1]!;
    const current = activeDates[i]!;
    if (daysBetweenKeys(previous, current) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
  }
  return longest;
}

/** Dates that contain at least one pushup, one pullup and one gym record. */
export function getTripleThreatDates(workouts: Workout[]): string[] {
  const byDate = new Map<string, Set<Workout["activityType"]>>();
  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    const set = byDate.get(workout.workoutDate) ?? new Set<Workout["activityType"]>();
    set.add(workout.activityType);
    byDate.set(workout.workoutDate, set);
  }
  return [...byDate.entries()]
    .filter(([, types]) => types.has("pushups") && types.has("pullups") && types.has("gym"))
    .map(([date]) => date)
    .sort();
}

export interface DailyPoint {
  date: string;
  label: string;
  weekday: string;
  pushups: number;
  pullups: number;
  gym: number;
  active: number;
  workouts: number;
}

export function buildDailySeries(
  workouts: Workout[],
  days: number,
  endKey = todayKey(),
): DailyPoint[] {
  const byDate = new Map<string, DailyPoint>();
  const result: DailyPoint[] = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDaysKey(endKey, -i);
    const dateObj = new Date(`${date}T12:00:00`);
    const point: DailyPoint = {
      date,
      label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(dateObj),
      weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(dateObj),
      pushups: 0,
      pullups: 0,
      gym: 0,
      active: 0,
      workouts: 0,
    };
    byDate.set(date, point);
    result.push(point);
  }

  for (const workout of workouts) {
    const point = byDate.get(workout.workoutDate);
    if (!point) continue;
    point.workouts += 1;
    point.active = 1;
    if (workout.activityType === "pushups") point.pushups += workout.repetitions;
    if (workout.activityType === "pullups") point.pullups += workout.repetitions;
    if (workout.activityType === "gym") point.gym += 1;
  }

  return result;
}

export interface MonthlyPoint {
  month: string;
  label: string;
  pushups: number;
  pullups: number;
  gymDays: number;
  activeDays: number;
}

export function buildMonthlySeries(workouts: Workout[], months = 6): MonthlyPoint[] {
  const now = new Date();
  const points: MonthlyPoint[] = [];
  const index = new Map<string, MonthlyPoint>();

  for (let i = months - 1; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const point: MonthlyPoint = {
      month: key,
      label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(date),
      pushups: 0,
      pullups: 0,
      gymDays: 0,
      activeDays: 0,
    };
    points.push(point);
    index.set(key, point);
  }

  const gymDatesByMonth = new Map<string, Set<string>>();
  const activeDatesByMonth = new Map<string, Set<string>>();

  for (const workout of workouts) {
    const month = monthKeyFromKey(workout.workoutDate);
    const point = index.get(month);
    if (!point) continue;

    const active = activeDatesByMonth.get(month) ?? new Set<string>();
    active.add(workout.workoutDate);
    activeDatesByMonth.set(month, active);

    if (workout.activityType === "pushups") point.pushups += workout.repetitions;
    if (workout.activityType === "pullups") point.pullups += workout.repetitions;
    if (workout.activityType === "gym") {
      const gymDates = gymDatesByMonth.get(month) ?? new Set<string>();
      gymDates.add(workout.workoutDate);
      gymDatesByMonth.set(month, gymDates);
    }
  }

  for (const point of points) {
    point.activeDays = activeDatesByMonth.get(point.month)?.size ?? 0;
    point.gymDays = gymDatesByMonth.get(point.month)?.size ?? 0;
  }
  return points;
}

export interface HeatmapCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
}

export function buildHeatmap(workouts: Workout[], weeks = 17, endKey = todayKey()): HeatmapCell[] {
  const totals = new Map<string, number>();
  for (const workout of workouts) {
    const weight =
      workout.activityType === "gym" ? 40 : Math.max(1, workout.repetitions);
    totals.set(workout.workoutDate, (totals.get(workout.workoutDate) ?? 0) + weight);
  }

  const cells: HeatmapCell[] = [];
  for (let i = weeks * 7 - 1; i >= 0; i -= 1) {
    const date = addDaysKey(endKey, -i);
    const count = totals.get(date) ?? 0;
    const level: HeatmapCell["level"] =
      count === 0 ? 0 : count < 30 ? 1 : count < 80 ? 2 : count < 150 ? 3 : 4;
    cells.push({
      date,
      count,
      level,
      label: `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
        new Date(`${date}T12:00:00`),
      )} · ${count} volume`,
    });
  }
  return cells;
}

export function getTodaySummary(workouts: Workout[], today = todayKey()) {
  const todays = workouts.filter((w) => w.workoutDate === today);
  const types = new Set(todays.map((w) => w.activityType));
  return {
    date: today,
    workouts: todays.length,
    pushups: todays
      .filter((w) => w.activityType === "pushups")
      .reduce((sum, w) => sum + w.repetitions, 0),
    pullups: todays
      .filter((w) => w.activityType === "pullups")
      .reduce((sum, w) => sum + w.repetitions, 0),
    gymSessions: todays.filter((w) => w.activityType === "gym").length,
    active: todays.length > 0,
    completeTrio: types.has("pushups") && types.has("pullups") && types.has("gym"),
  };
}

export function sortWorkoutsNewest(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => {
    if (a.workoutDate !== b.workoutDate) return b.workoutDate.localeCompare(a.workoutDate);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function getWorkoutsInRange(workouts: Workout[], start: string, end: string): Workout[] {
  return workouts.filter((w) => w.workoutDate >= start && w.workoutDate <= end);
}

export function getMonthActiveDays(stats: FitnessStats, month: string): number {
  return stats.activeDates.filter((date) => date.startsWith(month)).length;
}

export function activityVolume(workout: Workout): number {
  return workout.activityType === "gym" ? 1 : workout.repetitions;
}

export function currentWeekStart(today = todayKey()): string {
  const date = new Date(`${today}T12:00:00`);
  const day = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - day);
  return dateKey(date);
}
