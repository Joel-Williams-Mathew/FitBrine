import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, getAchievement } from "./achievements";
import {
  achievementConditionText,
  achievementTotals,
  evaluateAchievement,
  evaluateAllAchievements,
  getNewlyUnlocked,
} from "./achievementEngine";
import { createEmptyStats } from "./stats";
import type { FitnessStats } from "./types";

function stats(overrides: Partial<FitnessStats> = {}): FitnessStats {
  return { ...createEmptyStats(), activeDates: [], gymDates: [], ...overrides };
}

const context = (overrides: Partial<FitnessStats> = {}, rankIndex = 0) => ({
  stats: stats(overrides),
  rankIndex,
  tripleThreatDates: [] as string[],
});

describe("achievement configuration", () => {
  it("contains a sizeable first-release collection with unique ids", () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.some((a) => a.secret)).toBe(true);
  });

  it("has a visible name and description for every visible record", () => {
    for (const achievement of ACHIEVEMENTS.filter((a) => !a.secret)) {
      expect(achievement.name.length).toBeGreaterThan(2);
      expect(achievement.description.length).toBeGreaterThan(5);
      expect(achievementConditionText(achievement)).not.toContain("CLASSIFIED");
    }
  });
});

describe("achievement engine", () => {
  it("unlocks First Awakening with one workout", () => {
    const def = getAchievement("first-awakening")!;
    expect(evaluateAchievement(def, context({ totalWorkouts: 1 })).unlocked).toBe(true);
    expect(evaluateAchievement(def, context({ totalWorkouts: 0 })).unlocked).toBe(false);
  });

  it("reports partial numeric progress", () => {
    const def = getAchievement("iron-will")!;
    const state = evaluateAchievement(def, context({ totalPushups: 40 }));
    expect(state.percent).toBe(40);
    expect(state.primaryValue).toBe(40);
    expect(state.primaryTarget).toBe(100);
  });

  it("uses historical longest streak for consistency achievements", () => {
    const def = getAchievement("seven-day-resolve")!;
    expect(evaluateAchievement(def, context({ longestStreak: 7, currentStreak: 1 })).unlocked).toBe(
      true,
    );
  });

  it("uses the official rank index for rank achievements", () => {
    const def = getAchievement("fighters-spirit")!;
    expect(evaluateAchievement(def, context({}, 3)).unlocked).toBe(false);
    expect(evaluateAchievement(def, context({}, 4)).unlocked).toBe(true);
  });

  it("requires every combo threshold for Hidden Potential", () => {
    const def = getAchievement("hidden-potential")!;
    const state = evaluateAchievement(
      def,
      context({ totalPushups: 25_000, totalPullups: 1_000, totalGymDays: 249 }),
    );
    expect(state.unlocked).toBe(false);
    expect(state.percent).toBeLessThan(100);
    expect(
      evaluateAchievement(
        def,
        context({ totalPushups: 25_000, totalPullups: 1_000, totalGymDays: 250 }),
      ).unlocked,
    ).toBe(true);
  });

  it("keeps unlocked achievements permanent even if totals later fall", () => {
    const def = getAchievement("iron-will")!;
    const state = evaluateAchievement(def, context({ totalPushups: 0 }), "2025-01-01T00:00:00Z");
    expect(state.unlocked).toBe(true);
    expect(state.percent).toBe(100);
    expect(state.unlockedAt).toBe("2025-01-01T00:00:00Z");
  });

  it("hides secret conditions until revealed", () => {
    const def = getAchievement("hidden-potential")!;
    expect(achievementConditionText(def)).toBe("CLASSIFIED");
    expect(achievementConditionText(def, true)).toContain("25,000");
  });

  it("does not return already-unlocked achievements as new", () => {
    const newly = getNewlyUnlocked(ACHIEVEMENTS, context({ totalWorkouts: 10 }), new Set(["first-awakening"]));
    expect(newly.some((a) => a.id === "first-awakening")).toBe(false);
    expect(newly.some((a) => a.id === "journey-begins")).toBe(true);
  });

  it("computes collection totals", () => {
    const states = evaluateAllAchievements(ACHIEVEMENTS, context({ totalWorkouts: 1 }), new Map());
    const totals = achievementTotals(states);
    expect(totals.total).toBe(ACHIEVEMENTS.length);
    expect(totals.unlocked).toBeGreaterThanOrEqual(1);
    expect(totals.percent).toBeGreaterThan(0);
  });
});
