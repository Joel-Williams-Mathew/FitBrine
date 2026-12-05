import { describe, expect, it } from "vitest";
import { computeStats } from "./stats";
import { applyOptimisticWorkout, makeOptimisticWorkout } from "./optimistic";
import type { HunterProfile, HunterSnapshot, UserSettings, WorkoutInput } from "./types";

const PROFILE: HunterProfile = {
  id: "p1",
  userId: "u1",
  username: "Tester",
  avatarUrl: null,
  bio: "",
  age: null,
  heightCm: 175,
  weightKg: null,
  fitnessGoal: null,
  experienceLevel: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const SETTINGS: UserSettings = {
  userId: "u1",
  notificationsEnabled: true,
  rankUpNotifications: true,
  achievementNotifications: true,
  streakNotifications: true,
  weeklySummary: true,
  weeklyTargets: { pushups: 0, pullups: 0, gym: 0, run: 0, walk: 0 },
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function emptySnapshot(): HunterSnapshot {
  return {
    profile: PROFILE,
    workouts: [],
    stats: computeStats([]),
    rankHistory: [],
    userAchievements: [],
    xpRecords: [],
    settings: SETTINGS,
  };
}

const INPUT: WorkoutInput = {
  activityType: "run",
  exerciseName: "Morning Run",
  repetitions: 0,
  distanceKm: 5,
  steps: 6000,
  durationMinutes: 25,
  workoutDate: "2026-12-05",
  notes: "",
};

describe("optimistic workout patch", () => {
  it("builds a workout with the requested identity", () => {
    const workout = makeOptimisticWorkout(INPUT, "u1", {
      id: "offline_1",
      createdAt: "2026-12-05T10:00:00.000Z",
    });
    expect(workout.id).toBe("offline_1");
    expect(workout.userId).toBe("u1");
    expect(workout.activityType).toBe("run");
    expect(workout.distanceKm).toBe(5);
    expect(workout.createdAt).toBe("2026-12-05T10:00:00.000Z");
    expect(workout.updatedAt).toBe("2026-12-05T10:00:00.000Z");
  });

  it("adds the workout, recomputes stats and previews workout XP", () => {
    const next = applyOptimisticWorkout(emptySnapshot(), INPUT, {
      id: "offline_1",
      createdAt: "2026-12-05T10:00:00.000Z",
    });
    expect(next.workouts).toHaveLength(1);
    expect(next.workouts[0]!.id).toBe("offline_1");
    expect(next.stats.totalDistanceKm).toBe(5);
    expect(next.stats.totalRunDays).toBe(1);
    expect(next.stats.totalActiveDays).toBe(1);
    expect(next.xpRecords).toHaveLength(1);
    expect(next.xpRecords[0]!.amount).toBe(25);
    expect(next.xpRecords[0]!.reason).toContain("Morning Run");
  });

  it("does not mutate the source snapshot", () => {
    const before = emptySnapshot();
    applyOptimisticWorkout(before, INPUT, { id: "offline_1" });
    expect(before.workouts).toHaveLength(0);
    expect(before.xpRecords).toHaveLength(0);
    expect(before.stats.totalDistanceKm).toBe(0);
  });

  it("is idempotent for the same queued id", () => {
    const once = applyOptimisticWorkout(emptySnapshot(), INPUT, { id: "offline_1" });
    const twice = applyOptimisticWorkout(once, INPUT, { id: "offline_1" });
    expect(twice.workouts).toHaveLength(1);
    expect(twice.xpRecords).toHaveLength(1);
  });
});
