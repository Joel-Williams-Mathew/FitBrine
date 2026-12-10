import { describe, expect, it } from "vitest";
import { dateRangeKeys, weekStartKey } from "@/lib/dates";
import { computeStats } from "./stats";
import { getRankProgress, type RankProgress } from "./rankEngine";
import { getRankStage } from "./ranks";
import { DEFAULT_WEEKLY_TARGETS } from "./weekly";
import type { ActivityType, Workout } from "./types";
import {
  backtestMetric,
  buildDailyLoadSeries,
  buildForecastReport,
  buildLoadModel,
  buildRankForecast,
  buildTargetProbabilities,
  buildWeeklyMetricSeries,
  detectAnomalies,
  ewma,
  fitLinear,
  meanOf,
  median,
  sampleSd,
  tCritical95,
  workoutLoad,
} from "./forecast";

let sequence = 0;

function workout(
  activityType: ActivityType,
  workoutDate: string,
  overrides: Partial<Workout> = {},
): Workout {
  sequence += 1;
  return {
    id: `w-${sequence}`,
    userId: "u1",
    activityType,
    exerciseName: activityType === "gym" ? "Gym Session" : activityType,
    repetitions: 0,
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

function daily(
  activityType: ActivityType,
  start: string,
  end: string,
  overrides: Partial<Workout> = {},
): Workout[] {
  return dateRangeKeys(start, end).map((date) => workout(activityType, date, overrides));
}

describe("numeric helpers", () => {
  it("computes means and sample standard deviations", () => {
    expect(meanOf([])).toBe(0);
    expect(meanOf([1, 2, 3])).toBe(2);
    expect(sampleSd([1, 2, 3])).toBe(1);
    expect(sampleSd([5])).toBe(0);
  });

  it("computes medians for odd and even lengths", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBe(0);
  });

  it("looks up two-sided 95% t values", () => {
    expect(tCritical95(1)).toBeCloseTo(12.706, 3);
    expect(tCritical95(5)).toBeCloseTo(2.571, 3);
    expect(tCritical95(100)).toBe(1.96);
  });
});

describe("training load", () => {
  it("converts each activity into consistent load units", () => {
    expect(workoutLoad(workout("pushups", "2026-12-01", { repetitions: 20 }))).toBe(20);
    expect(workoutLoad(workout("pullups", "2026-12-01", { repetitions: 10 }))).toBe(15);
    expect(workoutLoad(workout("gym", "2026-12-01"))).toBe(35);
    expect(workoutLoad(workout("run", "2026-12-01", { distanceKm: 5 }))).toBe(50);
    expect(workoutLoad(workout("walk", "2026-12-01", { distanceKm: 5 }))).toBe(20);
  });

  it("applies an exponentially weighted moving average", () => {
    expect(ewma([0, 10], 7)).toEqual([0, 2.5]);
    expect(ewma([10, 10, 10], 7)).toEqual([10, 10, 10]);
    expect(ewma([], 7)).toEqual([]);
  });

  it("sums same-day sessions into a daily load series", () => {
    const records = [
      workout("pushups", "2026-12-09", { repetitions: 10 }),
      workout("pushups", "2026-12-09", { repetitions: 10 }),
      workout("run", "2026-12-10", { distanceKm: 5 }),
    ];
    expect(buildDailyLoadSeries(records, 3, "2026-12-10")).toEqual([
      { date: "2026-12-08", load: 0 },
      { date: "2026-12-09", load: 20 },
      { date: "2026-12-10", load: 50 },
    ]);
  });

  it("reports a balanced load for a stable four-week block", () => {
    const records = daily("pushups", "2026-11-13", "2026-12-10", { repetitions: 10 });
    const model = buildLoadModel(records, "2026-12-10");

    expect(model.activeDays).toBe(28);
    expect(model.historyDays).toBe(28);
    expect(model.totalLoad).toBe(280);
    expect(model.weeklyLoad).toBe(70);
    expect(model.acwr).toBe(1);
    expect(model.band).toBe("balanced");
    expect(model.balanceScore).toBe(100);
    expect(model.monotony).toBeNull();
  });

  it("refuses to score a load ratio without a baseline", () => {
    const records = daily("pushups", "2026-12-08", "2026-12-10", { repetitions: 10 });
    const model = buildLoadModel(records, "2026-12-10");

    expect(model.activeDays).toBe(3);
    expect(model.historyDays).toBe(3);
    expect(model.band).toBe("building");
    expect(model.balanceScore).toBeNull();
  });

  it("detects a detraining gap after a consistent block", () => {
    const records = daily("pushups", "2026-11-13", "2026-12-03", { repetitions: 10 });
    const model = buildLoadModel(records, "2026-12-10");

    expect(model.weeklyLoad).toBe(0);
    expect(model.acwr).not.toBeNull();
    expect(model.acwr!).toBeLessThan(0.8);
    expect(model.band).toBe("detraining");
    expect(model.balanceScore).not.toBeNull();
  });
});

describe("weekly metric series", () => {
  it("buckets Monday-based weeks and excludes the current partial week", () => {
    const mondays = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"];
    const records = [
      ...mondays.map((date) => workout("pushups", date, { repetitions: 50 })),
      workout("pushups", "2026-12-14", { repetitions: 50 }), // current week
    ];

    const series = buildWeeklyMetricSeries(records, "pushups", 8, "2026-12-14");
    expect(series.map((point) => point.weekStart)).toEqual(mondays.map((date) => weekStartKey(date)));
    expect(series.map((point) => point.value)).toEqual([50, 50, 50, 50, 50, 50]);
  });

  it("counts unique gym days inside each week", () => {
    const records = [
      workout("gym", "2026-12-01"),
      workout("gym", "2026-12-01"),
      workout("gym", "2026-12-03"),
      workout("gym", "2026-12-08"),
    ];
    const series = buildWeeklyMetricSeries(records, "gymDays", 8, "2026-12-14");
    // Two distinct gym dates in the first week, one in the second.
    expect(series.map((point) => point.value)).toEqual([2, 1]);
  });

  it("returns nothing when all records are in the current open week", () => {
    const records = [workout("pushups", "2026-12-14", { repetitions: 50 })];
    expect(buildWeeklyMetricSeries(records, "pushups", 8, "2026-12-14")).toEqual([]);
  });
});

describe("linear fit", () => {
  it("recovers a perfect line", () => {
    const fit = fitLinear([
      { x: 0, y: 5 },
      { x: 1, y: 7 },
      { x: 2, y: 9 },
    ]);
    expect(fit).not.toBeNull();
    expect(fit!.slope).toBe(2);
    expect(fit!.intercept).toBe(5);
    expect(fit!.residualSe).toBe(0);
    expect(fit!.r2).toBe(1);
  });

  it("returns null for a single point", () => {
    expect(fitLinear([{ x: 0, y: 5 }])).toBeNull();
  });
});

function manualProgress(remainingGym = 5): RankProgress {
  return {
    currentStage: getRankStage(0),
    currentIndex: 0,
    nextStage: getRankStage(1),
    metrics: [
      {
        key: "pushups",
        label: "Pushups",
        shortLabel: "PUSH",
        value: 300,
        target: 400,
        remaining: 100,
        percent: 75,
        met: false,
      },
      {
        key: "pullups",
        label: "Pullups",
        shortLabel: "PULL",
        value: 20,
        target: 20,
        remaining: 0,
        percent: 100,
        met: true,
      },
      {
        key: "gymDays",
        label: "Gym days",
        shortLabel: "GYM",
        value: 10 - remainingGym,
        target: 10,
        remaining: remainingGym,
        percent: 50,
        met: remainingGym === 0,
      },
    ],
    readiness: 50,
    isMax: false,
    isUnmeasurable: false,
  };
}

function steadyPushups(): Workout[] {
  return ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"].map(
    (date) => workout("pushups", date, { repetitions: 50 }),
  );
}

describe("rank forecast", () => {
  it("projects a steady weekly rate and flags the blocking requirement", () => {
    const rank = buildRankForecast(manualProgress(5), steadyPushups(), 8, "2026-12-14");

    const pushups = rank.metrics.find((metric) => metric.key === "pushups")!;
    expect(pushups.weeklyRate).toBe(50);
    expect(pushups.weeks).toBe(2);
    expect(pushups.projectedDate).toBe("2026-12-28");
    expect(pushups.confidence).toBe("high");

    expect(rank.possible).toBe(false);
    expect(rank.bindingKey).toBe("gymDays");
    expect(rank.projectedDate).toBeNull();
  });

  it("combines all requirements into one promotion date", () => {
    const gyms = ["2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09"].map(
      (date) => workout("gym", date),
    );
    const rank = buildRankForecast(manualProgress(5), [...steadyPushups(), ...gyms], 8, "2026-12-14");

    expect(rank.possible).toBe(true);
    expect(rank.bindingKey).toBe("gymDays");
    expect(rank.projectedDate).toBe("2027-01-18");
    expect(rank.earliestDate).toBe("2027-01-18");
    expect(rank.latestDate).toBe("2027-01-18");
    expect(rank.confidence).toBe("high");
  });

  it("does not invent a date from fewer than three weeks of history", () => {
    const records = [workout("pushups", "2026-12-07", { repetitions: 50 })];
    const rank = buildRankForecast(manualProgress(5), records, 8, "2026-12-14");
    const pushups = rank.metrics.find((metric) => metric.key === "pushups")!;
    expect(pushups.projectedDate).toBeNull();
    expect(pushups.confidence).toBe("none");
  });
});

describe("weekly target probabilities", () => {
  const records = daily("pushups", "2026-11-10", "2026-12-07", { repetitions: 10 });
  const targets = { ...DEFAULT_WEEKLY_TARGETS, pushups: 80 };

  it("is certain when the remaining target is inside the historical maximum", () => {
    const [entry] = buildTargetProbabilities(records, targets, "2026-12-07", 500);
    // Today contributes 10, leaving 70. Seven remaining days at 10 reps each always reach it.
    expect(entry!.value).toBe(10);
    expect(entry!.remaining).toBe(70);
    expect(entry!.daysLeft).toBe(7);
    expect(entry!.probability).toBe(1);
    expect(entry!.reliable).toBe(true);
  });

  it("is zero when the remaining target exceeds every bootstrap path", () => {
    const [entry] = buildTargetProbabilities(
      records,
      { ...targets, pushups: 100 },
      "2026-12-07",
      500,
    );
    expect(entry!.remaining).toBe(90);
    expect(entry!.probability).toBe(0);
  });

  it("returns certainty for an already completed target", () => {
    const [entry] = buildTargetProbabilities(
      records,
      { ...targets, pushups: 5 },
      "2026-12-07",
      500,
    );
    expect(entry!.remaining).toBe(0);
    expect(entry!.probability).toBe(1);
  });

  it("returns zero odds when there is no qualifying history", () => {
    const [entry] = buildTargetProbabilities([], targets, "2026-12-07", 500);
    expect(entry!.probability).toBe(0);
    expect(entry!.basisDays).toBe(0);
    expect(entry!.reliable).toBe(false);
  });

  it("skips disabled targets", () => {
    expect(buildTargetProbabilities(records, DEFAULT_WEEKLY_TARGETS, "2026-12-07", 100)).toEqual([]);
  });
});

describe("anomaly detection", () => {
  it("flags a robust high outlier among pushup sessions", () => {
    const values = [10, 12, 9, 11, 10, 13, 8, 12, 60];
    const records = values.map((value, index) =>
      workout("pushups", `2026-12-0${index + 1}`, { repetitions: value }),
    );
    const anomalies = detectAnomalies(records, "2026-12-10");

    expect(anomalies).toHaveLength(1);
    expect(anomalies[0]!.value).toBe(60);
    expect(anomalies[0]!.direction).toBe("high");
    expect(anomalies[0]!.unit).toBe("reps");
  });

  it("uses kilometres for distance outliers", () => {
    const values = [5, 5.2, 4.8, 5.1, 5, 5.3, 4.9, 5.2, 15];
    const records = values.map((value, index) =>
      workout("run", `2026-12-0${index + 1}`, { distanceKm: value }),
    );
    const anomalies = detectAnomalies(records, "2026-12-10");

    expect(anomalies).toHaveLength(1);
    expect(anomalies[0]!.unit).toBe("km");
    expect(anomalies[0]!.value).toBe(15);
  });

  it("does not flag tiny samples", () => {
    const records = [10, 12, 9, 11, 10, 13, 8].map((value, index) =>
      workout("pushups", `2026-12-0${index + 1}`, { repetitions: value }),
    );
    expect(detectAnomalies(records, "2026-12-10")).toEqual([]);
  });
});

describe("backtest", () => {
  it("scores the weekly-rate model on held-out weeks", () => {
    const result = backtestMetric(
      steadyPushups(),
      "pushups",
      "Pushups",
      4,
      12,
      "2026-12-14",
    );

    expect(result).not.toBeNull();
    expect(result!.holdout).toBe(2);
    expect(result!.mae).toBe(0);
    expect(result!.mape).toBe(0);
    expect(result!.coverage).toBe(100);
  });

  it("returns null before there is enough completed history", () => {
    // Four completed weeks is still below the five-week backtest minimum.
    const records = ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"].map((date) =>
      workout("pushups", date, { repetitions: 50 }),
    );
    expect(backtestMetric(records, "pushups", "Pushups", 4, 12, "2026-12-14")).toBeNull();
  });

  it("does not backtest a metric with no signal", () => {
    const gyms = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"].map(
      (date) => workout("gym", date),
    );
    expect(backtestMetric(gyms, "pushups", "Pushups", 4, 12, "2026-12-14")).toBeNull();
  });
});

describe("combined report", () => {
  it("wires load, rank, targets, anomalies and backtests together", () => {
    const gyms = ["2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25", "2026-12-02", "2026-12-09"].map(
      (date) => workout("gym", date),
    );
    const pullups = ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08"].map(
      (date) => workout("pullups", date, { repetitions: 10 }),
    );
    const records = [...steadyPushups(), ...gyms, ...pullups];
    const stats = computeStats(records);
    const report = buildForecastReport(
      records,
      stats,
      { ...DEFAULT_WEEKLY_TARGETS, pushups: 100 },
      "2026-12-14",
    );

    expect(report.load.historyDays).toBeGreaterThan(0);
    expect(report.rank.metrics).toHaveLength(3);
    expect(report.targets).toHaveLength(1);
    expect(report.targets[0]!.key).toBe("pushups");
    expect(report.backtests).toHaveLength(3);
    expect(getRankProgress(stats).metrics).toHaveLength(3);
  });
});
