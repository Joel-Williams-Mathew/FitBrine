import { describe, expect, it } from "vitest";
import { addDaysKey, todayKey } from "@/lib/dates";
import type { ActivityType, Workout } from "./types";
import {
  computeCurrentStreak,
  computeLongestStreak,
  computeStats,
  getTripleThreatDates,
} from "./stats";

let sequence = 0;
function workout(
  activityType: ActivityType,
  repetitions: number,
  workoutDate: string,
  overrides: Partial<Workout> = {},
): Workout {
  sequence += 1;
  return {
    id: `w-${sequence}`,
    userId: "u1",
    activityType,
    exerciseName: activityType === "gym" ? "Gym Session" : activityType,
    repetitions,
    distanceKm: 0,
    steps: 0,
    durationMinutes: 0,
    workoutDate,
    notes: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("fitness statistics", () => {
  it("sums pushups and pullups and counts unique gym days", () => {
    const stats = computeStats([
      workout("pushups", 100, "2025-01-01"),
      workout("pushups", 50, "2025-01-01"),
      workout("pullups", 10, "2025-01-02"),
      workout("gym", 0, "2025-01-03"),
      workout("gym", 0, "2025-01-03"),
      workout("gym", 0, "2025-01-04"),
    ]);
    expect(stats.totalPushups).toBe(150);
    expect(stats.totalPullups).toBe(10);
    expect(stats.totalGymDays).toBe(2);
    expect(stats.totalActiveDays).toBe(4);
    expect(stats.totalWorkouts).toBe(6);
  });

  it("aggregates distance, steps and run/walk days without touching rank totals", () => {
    const stats = computeStats([
      workout("run", 0, "2025-01-01", { distanceKm: 5.2, steps: 5200, durationMinutes: 30 }),
      workout("run", 0, "2025-01-01", { distanceKm: 2.3, steps: 2300, durationMinutes: 15 }),
      workout("walk", 0, "2025-01-02", { distanceKm: 3.4, steps: 4800, durationMinutes: 45 }),
      workout("pushups", 40, "2025-01-03"),
    ]);
    expect(stats.totalRunDistanceKm).toBeCloseTo(7.5, 2);
    expect(stats.totalWalkDistanceKm).toBeCloseTo(3.4, 2);
    expect(stats.totalDistanceKm).toBeCloseTo(10.9, 2);
    expect(stats.totalSteps).toBe(12300);
    expect(stats.totalRunDays).toBe(1);
    expect(stats.totalWalkDays).toBe(1);
    expect(stats.totalActiveDays).toBe(3);
    // Distance work must never inflate the rank-gating strength totals.
    expect(stats.totalPushups).toBe(40);
    expect(stats.totalPullups).toBe(0);
    expect(stats.totalGymDays).toBe(0);
  });

  it("counts multiple activities on one date as one active day", () => {
    const stats = computeStats([
      workout("pushups", 20, "2025-02-01"),
      workout("pullups", 5, "2025-02-01"),
      workout("gym", 0, "2025-02-01"),
    ]);
    expect(stats.totalActiveDays).toBe(1);
    expect(stats.gymDates).toEqual(["2025-02-01"]);
  });

  it("computes current streak ending today", () => {
    const today = todayKey();
    const dates = [addDaysKey(today, -2), addDaysKey(today, -1), today];
    expect(computeCurrentStreak(dates, today)).toBe(3);
  });

  it("keeps a streak alive if yesterday was active but today is not over", () => {
    const today = todayKey();
    const dates = [addDaysKey(today, -3), addDaysKey(today, -2), addDaysKey(today, -1)];
    expect(computeCurrentStreak(dates, today)).toBe(3);
  });

  it("breaks the current streak after a missed day", () => {
    const today = todayKey();
    const dates = [addDaysKey(today, -5), addDaysKey(today, -4)];
    expect(computeCurrentStreak(dates, today)).toBe(0);
  });

  it("computes the longest historical streak", () => {
    expect(
      computeLongestStreak([
        "2025-01-01",
        "2025-01-02",
        "2025-01-03",
        "2025-01-05",
        "2025-01-06",
        "2025-01-07",
        "2025-01-08",
      ]),
    ).toBe(4);
  });

  it("finds the best calendar month", () => {
    const dates = [
      "2025-01-01",
      "2025-01-02",
      "2025-01-03",
      "2025-02-01",
      "2025-02-02",
    ];
    const stats = computeStats(dates.map((date) => workout("pushups", 10, date)));
    expect(stats.monthlyMaxActiveDays).toBe(3);
  });

  it("detects triple-threat dates", () => {
    const workouts = [
      workout("pushups", 20, "2025-03-01"),
      workout("pullups", 5, "2025-03-01"),
      workout("gym", 0, "2025-03-01"),
      workout("pushups", 30, "2025-03-02"),
      workout("pullups", 5, "2025-03-02"),
    ];
    expect(getTripleThreatDates(workouts)).toEqual(["2025-03-01"]);
  });

  it("ignores malformed dates instead of corrupting totals", () => {
    const stats = computeStats([workout("pushups", 50, "not-a-date")]);
    expect(stats.totalPushups).toBe(0);
    expect(stats.totalActiveDays).toBe(0);
  });
});
