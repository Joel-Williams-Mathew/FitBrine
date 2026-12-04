import { describe, expect, it } from "vitest";
import { MAX_IMPORT_WORKOUTS, parseHunterArchive, workoutKey } from "./archive";

function pushup(overrides: Record<string, unknown> = {}) {
  return {
    activityType: "pushups",
    exerciseName: "Standard Pushups",
    repetitions: 100,
    workoutDate: "2026-01-01",
    notes: "",
    ...overrides,
  };
}

describe("parseHunterArchive", () => {
  it("accepts a valid archive and keeps portable fields", () => {
    const parsed = parseHunterArchive({
      exportedAt: "2026-01-05T10:00:00.000Z",
      profile: { username: "Hunter_1", bio: "Rising", age: 24 },
      settings: { weeklySummary: true, streakNotifications: false },
      workouts: [pushup()],
      stats: { totalPushups: 999_999 },
      xpRecords: [{ amount: 99_999 }],
    });

    expect(parsed.workouts).toHaveLength(1);
    expect(parsed.workouts[0]).toEqual({
      activityType: "pushups",
      exerciseName: "Standard Pushups",
      repetitions: 100,
      distanceKm: 0,
      steps: 0,
      durationMinutes: 0,
      workoutDate: "2026-01-01",
      notes: "",
    });
    expect(parsed.profile).toEqual({ username: "Hunter_1", bio: "Rising", age: 24 });
    expect(parsed.settings).toEqual({ weeklySummary: true, streakNotifications: false });
    expect(parsed.skipped).toBe(0);
  });

  it("parses a JSON string and ignores duplicate workouts", () => {
    const parsed = parseHunterArchive(
      JSON.stringify({ workouts: [pushup(), pushup(), pushup({ repetitions: 120 })] }),
    );

    expect(parsed.workouts).toHaveLength(2);
    expect(parsed.skipped).toBe(1);
  });

  it("skips invalid workout records instead of failing the whole import", () => {
    const parsed = parseHunterArchive({
      workouts: [
        pushup(),
        pushup({ repetitions: 0 }),
        pushup({ workoutDate: "not-a-date", exerciseName: "Incline Pushups" }),
        { activityType: "gym", exerciseName: "Full Body Session", repetitions: 0, workoutDate: "2026-01-02", notes: "" },
      ],
    });

    expect(parsed.workouts).toHaveLength(2);
    expect(parsed.skipped).toBe(2);
  });

  it("rejects files that are not FITBRINE archives", () => {
    expect(() => parseHunterArchive({ hello: "world" })).toThrow(/not a FITBRINE/i);
    expect(() => parseHunterArchive("not json")).toThrow(/valid JSON/i);
    expect(() => parseHunterArchive(null)).toThrow(/not a FITBRINE/i);
  });

  it("rejects archives above the import cap", () => {
    const workouts = Array.from({ length: MAX_IMPORT_WORKOUTS + 1 }, (_, index) =>
      pushup({ repetitions: index + 1 }),
    );
    expect(() => parseHunterArchive({ workouts })).toThrow(/too many workouts/i);
  });

  it("builds a stable duplicate key", () => {
    expect(workoutKey(pushup())).toBe(workoutKey(pushup({ exerciseName: "  standard PUSHUPS " })));
    expect(workoutKey(pushup())).not.toBe(workoutKey(pushup({ repetitions: 101 })));
  });
});
