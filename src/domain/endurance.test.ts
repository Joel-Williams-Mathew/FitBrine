import { describe, expect, it } from "vitest";
import type { ActivityType, Workout } from "./types";
import {
  buildEnduranceSummary,
  buildPaceSeries,
  buildWeeklyDistanceSeries,
  formatPaceSeconds,
  paceSecondsFor,
} from "./endurance";

let sequence = 0;

function workout(
  activityType: ActivityType,
  workoutDate: string,
  distanceKm: number,
  durationMinutes = 0,
  overrides: Partial<Workout> = {},
): Workout {
  sequence += 1;
  return {
    id: `w-${sequence}`,
    userId: "u1",
    activityType,
    exerciseName: activityType,
    repetitions: 0,
    distanceKm,
    steps: Math.round(distanceKm * 1200),
    durationMinutes,
    workoutDate,
    notes: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("pace helpers", () => {
  it("derives seconds per kilometre", () => {
    expect(paceSecondsFor(5, 25)).toBe(300);
    expect(paceSecondsFor(7.5, 30)).toBe(240);
    expect(paceSecondsFor(0, 30)).toBeNull();
    expect(paceSecondsFor(5, 0)).toBeNull();
    expect(paceSecondsFor(Number.NaN, 30)).toBeNull();
  });

  it("formats pace with padded seconds", () => {
    expect(formatPaceSeconds(300)).toBe("5:00 /km");
    expect(formatPaceSeconds(245)).toBe("4:05 /km");
    expect(formatPaceSeconds(3725)).toBe("1:02:05 /km");
  });
});

describe("endurance summary", () => {
  const records = [
    workout("run", "2026-11-24", 5, 25),
    workout("run", "2026-11-30", 3, 18),
    workout("run", "2026-12-06", 2, 12),
    workout("run", "2026-12-07", 10, 45),
    workout("walk", "2026-12-01", 4, 50),
    workout("walk", "2026-12-02", 6.2, 0),
    workout("pushups", "2026-12-02", 0, 0, { repetitions: 40 }),
  ];

  it("totals distance and sessions without mixing in strength work", () => {
    const summary = buildEnduranceSummary(records);
    expect(summary.runDistanceKm).toBe(20);
    expect(summary.walkDistanceKm).toBe(10.2);
    expect(summary.lifetimeDistanceKm).toBe(30.2);
    expect(summary.runSessions).toBe(4);
    expect(summary.walkSessions).toBe(2);
    expect(summary.timedSessions).toBe(5);
  });

  it("finds the longest run and walk", () => {
    const summary = buildEnduranceSummary(records);
    expect(summary.longestRun?.distanceKm).toBe(10);
    expect(summary.longestRun?.date).toBe("2026-12-07");
    expect(summary.longestWalk?.distanceKm).toBe(6.2);
    expect(summary.longestWalk?.pace).toBeNull();
  });

  it("finds the fastest timed pace and ignores untimed records", () => {
    const summary = buildEnduranceSummary(records);
    expect(summary.bestRunPace?.date).toBe("2026-12-07");
    expect(summary.bestRunPace?.pace).toBe("4:30 /km");
    expect(summary.bestWalkPace?.pace).toBe("12:30 /km");
  });

  it("frames 5K and 10K bests as average pace of qualifying runs", () => {
    const summary = buildEnduranceSummary(records);
    expect(summary.best5kPace?.distanceKm).toBe(10);
    expect(summary.best5kPace?.paceSeconds).toBe(270);
    expect(summary.best10kPace?.distanceKm).toBe(10);
  });

  it("returns null records when only untimed distance exists", () => {
    const summary = buildEnduranceSummary([
      workout("run", "2026-12-01", 3, 0),
      workout("walk", "2026-12-01", 2, 0),
    ]);
    expect(summary.longestRun?.distanceKm).toBe(3);
    expect(summary.bestRunPace).toBeNull();
    expect(summary.best5kPace).toBeNull();
    expect(summary.averageRunPaceSeconds).toBeNull();
  });

  it("averages timed pace across the whole activity type", () => {
    const summary = buildEnduranceSummary([
      workout("run", "2026-12-01", 5, 25),
      workout("run", "2026-12-02", 5, 35),
    ]);
    expect(summary.averageRunPaceSeconds).toBe(360);
  });
});

describe("pace series", () => {
  it("returns timed workouts in chronological order and filters the rest", () => {
    const series = buildPaceSeries(
      [
        workout("run", "2026-12-02", 4, 24),
        workout("run", "2026-11-30", 3, 21),
        workout("walk", "2026-12-01", 5, 50),
        workout("run", "2026-12-03", 2, 0),
        workout("run", "not-a-date", 2, 12),
      ],
      "run",
    );
    expect(series.map((point) => point.date)).toEqual(["2026-11-30", "2026-12-02"]);
    expect(series[0]!.pace).toBe("7:00 /km");
    expect(series[1]!.pace).toBe("6:00 /km");
  });

  it("limits the trend to the most recent points", () => {
    const records = Array.from({ length: 6 }, (_, index) =>
      workout("run", `2026-11-${String(index + 1).padStart(2, "0")}`, 1, 6),
    );
    const series = buildPaceSeries(records, "run", 3);
    expect(series).toHaveLength(3);
    expect(series[0]!.date).toBe("2026-11-04");
  });
});

describe("weekly distance series", () => {
  it("buckets Monday-based weeks and ignores records outside the window", () => {
    const series = buildWeeklyDistanceSeries(
      [
        workout("run", "2026-11-24", 5),
        workout("run", "2026-11-30", 3),
        workout("run", "2026-12-06", 2),
        workout("walk", "2026-12-01", 4),
        workout("run", "2026-12-07", 10),
        workout("run", "2026-11-01", 50),
      ],
      3,
      "2026-12-05",
    );

    expect(series.map((point) => point.weekStart)).toEqual([
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
    ]);
    expect(series[0]!.distanceKm).toBe(0);
    expect(series[1]!.runDistanceKm).toBe(5);
    expect(series[2]!.runDistanceKm).toBe(5);
    expect(series[2]!.walkDistanceKm).toBe(4);
    expect(series[2]!.distanceKm).toBe(9);
    expect(series[2]!.runSessions).toBe(2);
    expect(series[2]!.walkSessions).toBe(1);
  });
});
