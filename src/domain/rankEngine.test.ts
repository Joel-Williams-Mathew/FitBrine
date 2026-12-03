import { describe, expect, it } from "vitest";
import { RANK_STAGES } from "./ranks";
import { calculateRankIndex, getRankProgress } from "./rankEngine";

describe("rank engine", () => {
  it("starts every Hunter at E-Rank Recruit", () => {
    expect(calculateRankIndex({ totalPushups: 0, totalPullups: 0, totalGymDays: 0 })).toBe(0);
  });

  it("promotes only when all three requirements are met", () => {
    const target = RANK_STAGES[4]!; // D Fighter: 500 / 30 / 21
    expect(
      calculateRankIndex({
        totalPushups: target.pushups,
        totalPullups: target.pullups,
        totalGymDays: target.gymDays,
      }),
    ).toBe(4);

    // With D-level pushups/pullups but only 20 gym days, the highest fully-complete
    // stage is E-Rank Soldier (300 / 20 / 14) — never D-Rank Fighter.
    expect(
      calculateRankIndex({
        totalPushups: target.pushups,
        totalPullups: target.pullups,
        totalGymDays: target.gymDays - 1,
      }),
    ).toBe(3);

    expect(
      calculateRankIndex({
        totalPushups: target.pushups - 1,
        totalPullups: target.pullups,
        totalGymDays: target.gymDays,
      }),
    ).toBe(3);
  });

  it("supports multiple promotions when all totals jump", () => {
    const target = RANK_STAGES[12]!; // B Guardian
    expect(
      calculateRankIndex({
        totalPushups: target.pushups,
        totalPullups: target.pullups,
        totalGymDays: target.gymDays,
      }),
    ).toBe(12);
  });

  it("never promotes from over-performing a single metric", () => {
    expect(
      calculateRankIndex({ totalPushups: 1_000_000, totalPullups: 0, totalGymDays: 0 }),
    ).toBe(0);
  });

  it("reports per-metric progress with correct remaining values", () => {
    const progress = getRankProgress({
      totalPushups: 25,
      totalPullups: 0,
      totalGymDays: 1,
    });
    expect(progress.currentIndex).toBe(0);
    expect(progress.nextStage?.subrank).toBe("Trainee");
    expect(progress.metrics.map((m) => m.target)).toEqual([50, 5, 3]);
    expect(progress.metrics.map((m) => m.remaining)).toEqual([25, 5, 2]);
    expect(progress.metrics.map((m) => m.percent)).toEqual([50, 0, 33.33]);
    expect(progress.readiness).toBe(0);
  });

  it("resets the progress bars toward the following stage after promotion", () => {
    const target = RANK_STAGES[1]!;
    const progress = getRankProgress({
      totalPushups: target.pushups,
      totalPullups: target.pullups,
      totalGymDays: target.gymDays,
    });
    expect(progress.currentStage.subrank).toBe("Trainee");
    expect(progress.nextStage?.subrank).toBe("Apprentice");
    expect(progress.metrics.every((metric) => metric.percent < 100)).toBe(true);
  });

  it("does not promote while one requirement is incomplete", () => {
    const target = RANK_STAGES[1]!;
    const progress = getRankProgress({
      totalPushups: target.pushups,
      totalPullups: target.pullups,
      totalGymDays: target.gymDays - 1,
    });
    expect(progress.currentStage.subrank).toBe("Recruit");
    expect(progress.readiness).toBeLessThan(100);
  });

  it("caps at S-Rank Apex Monarch", () => {
    const progress = getRankProgress({
      totalPushups: 100_000,
      totalPullups: 3_000,
      totalGymDays: 1_000,
    });
    expect(progress.currentIndex).toBe(23);
    expect(progress.isMax).toBe(true);
    expect(progress.nextStage).toBeNull();
    expect(progress.readiness).toBe(100);
  });

  it("clamps progress percentages at 100", () => {
    const progress = getRankProgress({
      totalPushups: 10_000,
      totalPullups: 0,
      totalGymDays: 0,
    });
    expect(progress.metrics[0]!.percent).toBe(100);
    expect(progress.metrics[1]!.percent).toBe(0);
  });
});
