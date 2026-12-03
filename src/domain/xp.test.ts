import { describe, expect, it } from "vitest";
import {
  XP_CONFIG,
  accountLevel,
  totalXp,
  xpForWorkout,
  xpRequiredForLevel,
} from "./xp";

function gymXp(sessions: number) {
  return Array.from({ length: sessions }, (_, index) => ({
    id: `xp-${index}`,
    userId: "hunter",
    amount: xpForWorkout("gym"),
    reason: `Workout recorded: Gym session ${index + 1}`,
    createdAt: "2026-01-01T00:00:00.000Z",
  }));
}

describe("gym contribution to account level", () => {
  it("awards gym sessions the highest workout XP value", () => {
    expect(xpForWorkout("gym")).toBe(30);
    expect(xpForWorkout("gym")).toBeGreaterThan(xpForWorkout("pushups"));
    expect(xpForWorkout("gym")).toBeGreaterThan(xpForWorkout("pullups"));
  });

  it("turns gym sessions into account XP and levels", () => {
    const records = gymXp(20);
    expect(totalXp(records)).toBe(600);

    const level = accountLevel(records);
    expect(level.totalXp).toBe(600);
    expect(level.level).toBe(2);
    expect(level.xpIntoLevel).toBe(600 - xpRequiredForLevel(1));
    expect(level.percent).toBeGreaterThan(0);
  });

  it("keeps gym XP separate from the rank engine configuration", () => {
    expect(XP_CONFIG.workout.gym).toBe(30);
    expect(XP_CONFIG.promotion).toBeGreaterThan(0);
  });
});
