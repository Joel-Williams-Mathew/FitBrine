import { describe, expect, it } from "vitest";
import type { ActivityType, WeeklyTargets, Workout } from "./types";
import {
  DEFAULT_WEEKLY_TARGETS,
  activeWeeklyTargets,
  getWeeklyProgress,
  hasWeeklyTargets,
  normaliseWeeklyTargets,
  weekWindow,
  weeklyDistanceKm,
} from "./weekly";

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
    exerciseName: activityType,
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

function targets(overrides: Partial<WeeklyTargets> = {}): WeeklyTargets {
  return { ...DEFAULT_WEEKLY_TARGETS, ...overrides };
}

// Saturday. Its Monday–Sunday week is 2026-11-30 → 2026-12-06.
const TODAY = "2026-12-05";

describe("normaliseWeeklyTargets", () => {
  it("returns an all-disabled set for untrusted input", () => {
    expect(normaliseWeeklyTargets(null)).toEqual(DEFAULT_WEEKLY_TARGETS);
    expect(normaliseWeeklyTargets(undefined)).toEqual(DEFAULT_WEEKLY_TARGETS);
    expect(normaliseWeeklyTargets("nonsense")).toEqual(DEFAULT_WEEKLY_TARGETS);
  });

  it("rounds, clamps and fills missing keys", () => {
    expect(
      normaliseWeeklyTargets({
        pushups: 499.6,
        pullups: -20,
        gym: 99,
        run: 12.4,
        walk: Number.NaN,
      }),
    ).toEqual({ pushups: 500, pullups: 0, gym: 7, run: 12, walk: 0 });
  });
});

describe("weekly window", () => {
  it("starts on Monday and ends on Sunday", () => {
    expect(weekWindow(TODAY)).toEqual({ start: "2026-11-30", end: "2026-12-06" });
  });

  it("keeps Sunday in the same Monday-based week", () => {
    expect(weekWindow("2026-12-06").start).toBe("2026-11-30");
  });
});

describe("getWeeklyProgress", () => {
  it("aggregates reps, unique gym days and distance inside the week only", () => {
    const entries = getWeeklyProgress(
      [
        workout("pushups", 120, "2026-11-30"),
        workout("pushups", 80, "2026-12-04"),
        workout("pushups", 500, "2026-11-29"), // previous week
        workout("pullups", 25, "2026-12-01"),
        workout("gym", 0, "2026-12-01"),
        workout("gym", 0, "2026-12-01"),
        workout("gym", 0, "2026-12-03"),
        workout("run", 0, "2026-12-02", { distanceKm: 5.4 }),
        workout("run", 0, "2026-12-04", { distanceKm: 3.2 }),
        workout("walk", 0, "2026-12-05", { distanceKm: 4.1 }),
      ],
      targets({ pushups: 200, pullups: 30, gym: 3, run: 10, walk: 5 }),
      TODAY,
    );

    const byKey = Object.fromEntries(entries.map((entry) => [entry.key, entry]));
    expect(byKey.pushups!.value).toBe(200);
    expect(byKey.pushups!.met).toBe(true);
    expect(byKey.pullups!.value).toBe(25);
    expect(byKey.pullups!.remaining).toBe(5);
    expect(byKey.gym!.value).toBe(2);
    expect(byKey.run!.value).toBe(8.6);
    expect(byKey.run!.percent).toBe(86);
    expect(byKey.walk!.value).toBe(4.1);
    expect(byKey.walk!.met).toBe(false);
  });

  it("marks disabled targets without progress or completion", () => {
    const entries = getWeeklyProgress(
      [workout("pushups", 100, TODAY)],
      targets({ pushups: 0 }),
      TODAY,
    );
    const pushups = entries.find((entry) => entry.key === "pushups")!;
    expect(pushups.target).toBe(0);
    expect(pushups.remaining).toBe(0);
    expect(pushups.percent).toBe(0);
    expect(pushups.met).toBe(false);
  });

  it("does not count records dated in the future of the week", () => {
    const entries = getWeeklyProgress(
      [workout("pushups", 100, "2026-12-07")],
      targets({ pushups: 100 }),
      TODAY,
    );
    expect(entries.find((entry) => entry.key === "pushups")!.value).toBe(0);
  });

  it("resets automatically when the week rolls over", () => {
    const records = [workout("pushups", 100, "2026-12-04")];
    const before = getWeeklyProgress(records, targets({ pushups: 100 }), TODAY);
    const after = getWeeklyProgress(records, targets({ pushups: 100 }), "2026-12-07");
    expect(before.find((entry) => entry.key === "pushups")!.value).toBe(100);
    expect(after.find((entry) => entry.key === "pushups")!.value).toBe(0);
  });

  it("ignores malformed dates", () => {
    const entries = getWeeklyProgress(
      [workout("pushups", 100, "not-a-date")],
      targets({ pushups: 100 }),
      TODAY,
    );
    expect(entries.find((entry) => entry.key === "pushups")!.value).toBe(0);
  });
});

describe("weekly helpers", () => {
  it("filters to configured targets", () => {
    const active = activeWeeklyTargets([], targets({ gym: 3, run: 5 }), TODAY);
    expect(active.map((entry) => entry.key)).toEqual(["gym", "run"]);
  });

  it("reports whether any target is enabled", () => {
    expect(hasWeeklyTargets(targets())).toBe(false);
    expect(hasWeeklyTargets(targets({ walk: 1 }))).toBe(true);
  });

  it("computes weekly distance for one activity", () => {
    const records = [
      workout("run", 0, "2026-11-30", { distanceKm: 2.5 }),
      workout("run", 0, "2026-12-06", { distanceKm: 2.5 }),
      workout("run", 0, "2026-12-07", { distanceKm: 50 }),
      workout("walk", 0, "2026-12-01", { distanceKm: 3 }),
    ];
    expect(weeklyDistanceKm(records, "run", TODAY)).toBe(5);
    expect(weeklyDistanceKm(records, "walk", TODAY)).toBe(3);
  });
});
