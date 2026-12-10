import {
  addDaysKey,
  dateRangeKeys,
  daysBetweenKeys,
  isValidDateKey,
  todayKey,
  weekStartKey,
} from "@/lib/dates";
import {
  getRankProgress,
  type RankInput,
  type RankMetricKey,
  type RankMetricProgress,
  type RankProgress,
} from "./rankEngine";
import { roundDistanceKm } from "./stride";
import type { ActivityType, WeeklyTargets, Workout } from "./types";
import { activeWeeklyTargets, weekWindow, type WeeklyTargetKey } from "./weekly";

/**
 * On-device forecasting and load analytics.
 *
 * Everything in this module is deterministic and explainable. It deliberately
 * avoids medical claims and black-box models: the aim is to make the numbers
 * behind each estimate inspectable, and to let the UI show its own limitations.
 */

const MAX_FORECAST_WEEKS = 260;
const ANOMALY_THRESHOLD = 3.5;
const TARGET_BOOTSTRAP_SAMPLES = 2000;

// ---------------------------------------------------------------------------
// Small numeric helpers
// ---------------------------------------------------------------------------

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Sample standard deviation (n − 1). Returns 0 for fewer than two values. */
export function sampleSd(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = meanOf(values);
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(Math.max(0, variance));
}

/** Population standard deviation (n). Used for weekly monotony, as in Foster's model. */
function populationSd(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = meanOf(values);
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(Math.max(0, variance));
}

/** Two-sided 95% t critical value, with a compact lookup for small samples. */
const T95 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16,
  2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052,
  2.048, 2.045, 2.042,
];

export function tCritical95(degreesOfFreedom: number): number {
  const df = Math.floor(degreesOfFreedom);
  if (df <= 0) return T95[0]!;
  if (df > 30) return 1.96;
  return T95[df - 1] ?? 1.96;
}

/** Deterministic little PRNG so bootstrap results are stable across renders. */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// ---------------------------------------------------------------------------
// Training load
// ---------------------------------------------------------------------------

/**
 * Arbitrary external-load units. These are not calories: they only need to be
 * internally consistent so the acute:chronic ratio has meaning.
 */
export const LOAD_WEIGHTS = {
  pushups: 1,
  pullups: 1.5,
  gym: 35,
  run: 10,
  walk: 4,
} as const;

export function workoutLoad(workout: Workout): number {
  switch (workout.activityType) {
    case "pushups":
      return Math.max(0, workout.repetitions) * LOAD_WEIGHTS.pushups;
    case "pullups":
      return Math.max(0, workout.repetitions) * LOAD_WEIGHTS.pullups;
    case "gym":
      return LOAD_WEIGHTS.gym;
    case "run":
      return Math.max(0, workout.distanceKm ?? 0) * LOAD_WEIGHTS.run;
    case "walk":
      return Math.max(0, workout.distanceKm ?? 0) * LOAD_WEIGHTS.walk;
  }
}

export interface DailyLoadPoint {
  date: string;
  load: number;
}

export function buildDailyLoadSeries(
  workouts: Workout[],
  days = 28,
  endKey = todayKey(),
): DailyLoadPoint[] {
  const span = Math.max(1, Math.floor(days));
  const start = addDaysKey(endKey, -(span - 1));
  const byDate = new Map<string, number>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    if (workout.workoutDate < start || workout.workoutDate > endKey) continue;
    byDate.set(
      workout.workoutDate,
      (byDate.get(workout.workoutDate) ?? 0) + workoutLoad(workout),
    );
  }

  return dateRangeKeys(start, endKey).map((date) => ({
    date,
    load: round(byDate.get(date) ?? 0, 1),
  }));
}

/** Exponentially weighted moving average. */
export function ewma(values: number[], span: number): number[] {
  if (values.length === 0) return [];
  const alpha = 2 / (Math.max(1, span) + 1);
  const output: number[] = [values[0]!];
  for (let index = 1; index < values.length; index += 1) {
    output.push(alpha * (values[index] ?? 0) + (1 - alpha) * (output[index - 1] ?? 0));
  }
  return output;
}

export type LoadBand = "building" | "detraining" | "balanced" | "strained" | "high";

export interface LoadModel {
  daily: DailyLoadPoint[];
  activeDays: number;
  historyDays: number;
  totalLoad: number;
  weeklyLoad: number;
  acuteDaily: number;
  chronicDaily: number;
  chronicWeeklyLoad: number;
  /** Acute:chronic workload ratio using EWMA(7) / EWMA(28). */
  acwr: number | null;
  band: LoadBand;
  monotony: number | null;
  strain: number | null;
  /** 0–100 heuristic centred on an ACWR of 1.0. Not a medical readiness score. */
  balanceScore: number | null;
  status: string;
  insight: string;
}

const LOAD_COPY: Record<LoadBand, { status: string; insight: string }> = {
  building: {
    status: "Building baseline",
    insight: "Log at least two weeks of sessions before trusting the load ratio.",
  },
  detraining: {
    status: "Below baseline",
    insight: "Recent load is lighter than your four-week baseline.",
  },
  balanced: {
    status: "Sustainable load",
    insight: "Recent load is close to your four-week baseline.",
  },
  strained: {
    status: "Above baseline",
    insight: "Recent load is above baseline. Protect sleep and recovery.",
  },
  high: {
    status: "Sharply above baseline",
    insight: "Recent load is well above baseline. Consider an easier day.",
  },
};

export function buildLoadModel(workouts: Workout[], today = todayKey()): LoadModel {
  const daily = buildDailyLoadSeries(workouts, 28, today);
  const loads = daily.map((point) => point.load);
  const activeDays = loads.filter((load) => load > 0).length;
  const totalLoad = round(loads.reduce((sum, load) => sum + load, 0), 1);
  const weeklyLoad = round(loads.slice(-7).reduce((sum, load) => sum + load, 0), 1);

  let earliest: string | null = null;
  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate) || workout.workoutDate > today) continue;
    if (earliest === null || workout.workoutDate < earliest) earliest = workout.workoutDate;
  }
  const historyDays = earliest === null ? 0 : Math.max(0, daysBetweenKeys(earliest, today) + 1);

  const acuteDaily = round(ewma(loads, 7).at(-1) ?? 0, 2);
  const chronicDaily = round(ewma(loads, 28).at(-1) ?? 0, 2);
  const chronicWeeklyLoad = round(chronicDaily * 7, 1);
  const acwr = chronicDaily > 0 ? round(acuteDaily / chronicDaily, 2) : null;

  const last7 = loads.slice(-7);
  const weeklyMean = meanOf(last7);
  const weeklySd = populationSd(last7);
  const monotony = weeklyMean > 0 && weeklySd > 0 ? round(weeklyMean / weeklySd, 2) : null;
  const strain = monotony === null ? null : round(weeklyLoad * monotony, 0);

  const hasBaseline = historyDays >= 14 && activeDays >= 6;
  let band: LoadBand = "building";
  if (hasBaseline && acwr !== null) {
    if (acwr < 0.8) band = "detraining";
    else if (acwr <= 1.3) band = "balanced";
    else if (acwr <= 1.5) band = "strained";
    else band = "high";
  }

  let balanceScore: number | null = null;
  if (band !== "building" && acwr !== null) {
    const loadScore = 100 * Math.exp(-0.5 * ((acwr - 1) / 0.45) ** 2);
    const monotonyPenalty =
      monotony !== null && monotony > 2 ? Math.max(0.5, 1 - (monotony - 2) * 0.15) : 1;
    balanceScore = Math.round(Math.min(100, Math.max(0, loadScore * monotonyPenalty)));
  }

  const copy = LOAD_COPY[band];

  return {
    daily,
    activeDays,
    historyDays,
    totalLoad,
    weeklyLoad,
    acuteDaily,
    chronicDaily,
    chronicWeeklyLoad,
    acwr,
    band,
    monotony,
    strain,
    balanceScore,
    status: copy.status,
    insight: copy.insight,
  };
}

// ---------------------------------------------------------------------------
// Rank timeline forecast
// ---------------------------------------------------------------------------

export interface WeeklyMetricPoint {
  weekStart: string;
  value: number;
}

function weeklyMetricValue(
  workouts: Workout[],
  key: RankMetricKey,
  start: string,
  end: string,
): number {
  const gymDates = new Set<string>();
  let total = 0;

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    if (workout.workoutDate < start || workout.workoutDate > end) continue;

    if (key === "pushups" && workout.activityType === "pushups") {
      total += Math.max(0, workout.repetitions);
    } else if (key === "pullups" && workout.activityType === "pullups") {
      total += Math.max(0, workout.repetitions);
    } else if (key === "gymDays" && workout.activityType === "gym") {
      gymDates.add(workout.workoutDate);
    }
  }

  return key === "gymDays" ? gymDates.size : total;
}

/**
 * Monday-based weekly totals for completed weeks only. The current partial week
 * is excluded so it cannot bias the rate downward.
 */
export function buildWeeklyMetricSeries(
  workouts: Workout[],
  key: RankMetricKey,
  weeks = 8,
  today = todayKey(),
): WeeklyMetricPoint[] {
  const currentWeekStart = weekStartKey(today);
  let earliest: string | null = null;

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate) || workout.workoutDate > today) continue;
    if (earliest === null || workout.workoutDate < earliest) earliest = workout.workoutDate;
  }
  if (earliest === null) return [];

  const earliestWeek = weekStartKey(earliest);
  const requestedStart = addDaysKey(
    currentWeekStart,
    -7 * Math.max(1, Math.floor(weeks)),
  );
  const start = requestedStart > earliestWeek ? requestedStart : earliestWeek;
  const count = Math.floor(daysBetweenKeys(start, currentWeekStart) / 7);
  if (count < 1) return [];

  const points: WeeklyMetricPoint[] = [];
  for (let index = 0; index < count; index += 1) {
    const weekStart = addDaysKey(start, index * 7);
    points.push({
      weekStart,
      value: weeklyMetricValue(workouts, key, weekStart, addDaysKey(weekStart, 6)),
    });
  }
  return points;
}

export interface LinearFit {
  slope: number;
  intercept: number;
  n: number;
  meanX: number;
  sxx: number;
  residualSe: number;
  slopeSe: number;
  r2: number;
}

export function fitLinear(points: Array<{ x: number; y: number }>): LinearFit | null {
  const n = points.length;
  if (n < 2) return null;

  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let sst = 0;
  for (const point of points) {
    const dx = point.x - meanX;
    const dy = point.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    sst += dy * dy;
  }
  if (sxx <= 0) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let sse = 0;
  for (const point of points) {
    const residual = point.y - (intercept + slope * point.x);
    sse += residual * residual;
  }

  const degreesOfFreedom = n - 2;
  const residualSe = degreesOfFreedom > 0 ? Math.sqrt(sse / degreesOfFreedom) : 0;
  const slopeSe = degreesOfFreedom > 0 ? residualSe / Math.sqrt(sxx) : 0;
  const r2 = sst > 0 ? Math.max(0, Math.min(1, 1 - sse / sst)) : 0;

  return { slope, intercept, n, meanX, sxx, residualSe, slopeSe, r2 };
}

export type ForecastConfidence = "none" | "low" | "medium" | "high";
export type VolumeTrend = "rising" | "steady" | "falling";

export interface RankMetricForecast {
  key: RankMetricKey;
  label: string;
  shortLabel: string;
  current: number;
  target: number;
  remaining: number;
  /** Average weekly volume across the completed-week window. */
  weeklyRate: number;
  rateLow: number;
  rateHigh: number;
  /** Slope of weekly volume, used only to describe whether the habit is growing. */
  trendPerWeek: number;
  trend: VolumeTrend;
  weeks: number | null;
  projectedDate: string | null;
  earliestDate: string | null;
  latestDate: string | null;
  confidence: ForecastConfidence;
  stalled: boolean;
  historyWeeks: number;
  met: boolean;
}

function addWeeksKey(start: string, weeks: number): string {
  return addDaysKey(start, Math.ceil(weeks * 7));
}

function describeTrend(trendPerWeek: number, mean: number): VolumeTrend {
  const threshold = Math.max(0.5, mean * 0.2);
  if (trendPerWeek > threshold) return "rising";
  if (trendPerWeek < -threshold) return "falling";
  return "steady";
}

function buildMetricForecast(
  metric: RankMetricProgress,
  series: WeeklyMetricPoint[],
  today: string,
): RankMetricForecast {
  const base = {
    key: metric.key,
    label: metric.label,
    shortLabel: metric.shortLabel,
    current: metric.value,
    target: metric.target,
    remaining: metric.remaining,
    historyWeeks: series.length,
    met: metric.remaining <= 0,
  };

  if (metric.remaining <= 0) {
    return {
      ...base,
      weeklyRate: 0,
      rateLow: 0,
      rateHigh: 0,
      trendPerWeek: 0,
      trend: "steady",
      weeks: 0,
      projectedDate: null,
      earliestDate: null,
      latestDate: null,
      confidence: "high",
      stalled: false,
    };
  }

  if (series.length < 3) {
    return {
      ...base,
      weeklyRate: 0,
      rateLow: 0,
      rateHigh: 0,
      trendPerWeek: 0,
      trend: "steady",
      weeks: null,
      projectedDate: null,
      earliestDate: null,
      latestDate: null,
      confidence: "none",
      stalled: false,
    };
  }

  const values = series.map((point) => point.value);
  const mean = meanOf(values);
  const sd = sampleSd(values);
  const trendFit = fitLinear(series.map((point, index) => ({ x: index, y: point.value })));
  const trendPerWeek = trendFit?.slope ?? 0;
  const trend = describeTrend(trendPerWeek, mean);

  if (mean <= 0) {
    return {
      ...base,
      weeklyRate: 0,
      rateLow: 0,
      rateHigh: 0,
      trendPerWeek,
      trend,
      weeks: null,
      projectedDate: null,
      earliestDate: null,
      latestDate: null,
      confidence: "none",
      stalled: true,
    };
  }

  const t = tCritical95(values.length - 1);
  const standardError = sd / Math.sqrt(values.length);
  const rateLow = Math.max(0, mean - t * standardError);
  const rateHigh = mean + t * standardError;
  const weeks = metric.remaining / mean;
  const cv = sd / mean;

  let confidence: ForecastConfidence = "low";
  if (values.length >= 6 && cv <= 0.5) confidence = "high";
  else if (values.length >= 4 && cv <= 0.8) confidence = "medium";

  const withinHorizon = (value: number): boolean => value <= MAX_FORECAST_WEEKS;
  const projectedDate =
    weeks > 0 && withinHorizon(weeks) ? addWeeksKey(today, weeks) : null;
  const earliestDate =
    rateHigh > 0 && withinHorizon(metric.remaining / rateHigh)
      ? addWeeksKey(today, metric.remaining / rateHigh)
      : null;
  const latestDate =
    rateLow > 0 && withinHorizon(metric.remaining / rateLow)
      ? addWeeksKey(today, metric.remaining / rateLow)
      : null;

  return {
    ...base,
    weeklyRate: round(mean, 1),
    rateLow: round(rateLow, 1),
    rateHigh: round(rateHigh, 1),
    trendPerWeek: round(trendPerWeek, 1),
    trend,
    weeks: round(weeks, 1),
    projectedDate,
    earliestDate,
    latestDate,
    confidence,
    stalled: projectedDate === null,
  };
}

export interface RankForecast {
  isMax: boolean;
  allMet: boolean;
  possible: boolean;
  metrics: RankMetricForecast[];
  /** The requirement that determines the overall promotion date. */
  bindingKey: RankMetricKey | null;
  projectedDate: string | null;
  earliestDate: string | null;
  latestDate: string | null;
  confidence: ForecastConfidence;
}

const CONFIDENCE_ORDER: Record<ForecastConfidence, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function latestOf(dates: Array<string | null>): string | null {
  let latest: string | null = null;
  for (const date of dates) {
    if (date === null) return null;
    if (latest === null || date > latest) latest = date;
  }
  return latest;
}

export function buildRankForecast(
  progress: RankProgress,
  workouts: Workout[],
  weeks = 8,
  today = todayKey(),
): RankForecast {
  const metrics = progress.metrics.map((metric) =>
    buildMetricForecast(
      metric,
      buildWeeklyMetricSeries(workouts, metric.key, weeks, today),
      today,
    ),
  );

  const unmet = metrics.filter((metric) => !metric.met);
  if (unmet.length === 0) {
    return {
      isMax: progress.isMax,
      allMet: true,
      possible: true,
      metrics,
      bindingKey: null,
      projectedDate: null,
      earliestDate: null,
      latestDate: null,
      confidence: "high",
    };
  }

  const blocker = unmet.find((metric) => metric.projectedDate === null) ?? null;
  if (blocker) {
    return {
      isMax: progress.isMax,
      allMet: false,
      possible: false,
      metrics,
      bindingKey: blocker.key,
      projectedDate: null,
      earliestDate: null,
      latestDate: null,
      confidence: blocker.confidence === "none" ? "none" : "low",
    };
  }

  const binding = unmet.reduce((slowest, metric) =>
    (metric.projectedDate ?? "") > (slowest.projectedDate ?? "") ? metric : slowest,
  );

  const confidence = unmet.reduce<ForecastConfidence>(
    (worst, metric) =>
      CONFIDENCE_ORDER[metric.confidence] < CONFIDENCE_ORDER[worst]
        ? metric.confidence
        : worst,
    "high",
  );

  return {
    isMax: progress.isMax,
    allMet: false,
    possible: true,
    metrics,
    bindingKey: binding.key,
    projectedDate: latestOf(unmet.map((metric) => metric.projectedDate)),
    earliestDate: latestOf(unmet.map((metric) => metric.earliestDate)),
    latestDate: latestOf(unmet.map((metric) => metric.latestDate)),
    confidence,
  };
}

// ---------------------------------------------------------------------------
// Backtest: how well did the weekly-rate model do on recent weeks?
// ---------------------------------------------------------------------------

export interface BacktestPoint {
  weekStart: string;
  actual: number;
  predicted: number;
  lower: number;
  upper: number;
}

export interface BacktestResult {
  key: RankMetricKey;
  label: string;
  points: BacktestPoint[];
  mae: number;
  mape: number | null;
  /** Share of held-out weeks inside the 95% prediction interval. */
  coverage: number;
  holdout: number;
}

export function backtestMetric(
  workouts: Workout[],
  key: RankMetricKey,
  label: string,
  holdout = 4,
  weeks = 12,
  today = todayKey(),
): BacktestResult | null {
  const series = buildWeeklyMetricSeries(workouts, key, weeks, today);
  if (series.length < 5) return null;
  // A backtest over an all-zero metric has no signal to evaluate.
  if (!series.some((point) => point.value > 0)) return null;

  const h = Math.min(Math.max(1, holdout), series.length - 4);
  if (h < 1) return null;

  const points: BacktestPoint[] = [];
  for (let index = series.length - h; index < series.length; index += 1) {
    const train = series.slice(0, index);
    if (train.length < 4) continue;

    const trainValues = train.map((point) => point.value);
    const mean = meanOf(trainValues);
    const sd = sampleSd(trainValues);
    const t = tCritical95(trainValues.length - 1);
    const sePrediction = sd * Math.sqrt(1 + 1 / trainValues.length);
    const actual = series[index]!.value;

    points.push({
      weekStart: series[index]!.weekStart,
      actual,
      predicted: round(mean, 1),
      lower: Math.max(0, round(mean - t * sePrediction, 1)),
      upper: round(mean + t * sePrediction, 1),
    });
  }

  if (points.length === 0) return null;

  const mae =
    points.reduce((sum, point) => sum + Math.abs(point.actual - point.predicted), 0) /
    points.length;
  const percentageErrors = points
    .filter((point) => point.actual > 0)
    .map((point) => Math.abs(point.actual - point.predicted) / point.actual);
  const mape =
    percentageErrors.length > 0 ? meanOf(percentageErrors) * 100 : null;
  const hits = points.filter(
    (point) => point.actual >= point.lower && point.actual <= point.upper,
  ).length;

  return {
    key,
    label,
    points,
    mae: round(mae, 1),
    mape: mape === null ? null : round(mape, 1),
    coverage: round((hits / points.length) * 100, 0),
    holdout: points.length,
  };
}

// ---------------------------------------------------------------------------
// Weekly target probability
// ---------------------------------------------------------------------------

function dailyTargetValues(
  workouts: Workout[],
  key: WeeklyTargetKey,
  start: string,
  end: string,
): number[] {
  const dates = dateRangeKeys(start, end);
  const index = new Map(dates.map((date, position) => [date, position]));
  const values = dates.map(() => 0);
  const gymDates = new Set<string>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    const position = index.get(workout.workoutDate);
    if (position === undefined) continue;

    if (key === "pushups" && workout.activityType === "pushups") {
      values[position] = (values[position] ?? 0) + Math.max(0, workout.repetitions);
    } else if (key === "pullups" && workout.activityType === "pullups") {
      values[position] = (values[position] ?? 0) + Math.max(0, workout.repetitions);
    } else if (key === "run" && workout.activityType === "run") {
      values[position] = (values[position] ?? 0) + Math.max(0, workout.distanceKm ?? 0);
    } else if (key === "walk" && workout.activityType === "walk") {
      values[position] = (values[position] ?? 0) + Math.max(0, workout.distanceKm ?? 0);
    } else if (key === "gym" && workout.activityType === "gym") {
      gymDates.add(workout.workoutDate);
    }
  }

  if (key === "gym") return dates.map((date) => (gymDates.has(date) ? 1 : 0));
  if (key === "run" || key === "walk") return values.map((value) => roundDistanceKm(value));
  return values;
}

export interface TargetProbability {
  key: WeeklyTargetKey;
  label: string;
  short: string;
  unit: string;
  unitShort: string;
  color: string;
  value: number;
  target: number;
  remaining: number;
  daysLeft: number;
  /** Empirical bootstrap estimate, 0–1. */
  probability: number;
  basisDays: number;
  reliable: boolean;
}

/**
 * Bootstrap the remaining days of the current week from the last 28 days of
 * daily output. For gym days the daily variable is 0/1, which matches the
 * "unique gym days" target semantics.
 */
export function buildTargetProbabilities(
  workouts: Workout[],
  targets: WeeklyTargets | null | undefined,
  today = todayKey(),
  samples = TARGET_BOOTSTRAP_SAMPLES,
): TargetProbability[] {
  const entries = activeWeeklyTargets(workouts, targets, today);
  if (entries.length === 0) return [];

  const week = weekWindow(today);
  const daysLeft = Math.max(0, daysBetweenKeys(today, week.end) + 1);
  const historyStart = addDaysKey(today, -27);
  const draws = Math.max(1, Math.floor(samples));

  return entries.map((entry) => {
    const daily = dailyTargetValues(workouts, entry.key, historyStart, today);
    const basisDays = daily.filter((value) => value > 0).length;

    let probability: number;
    if (entry.remaining <= 0) {
      probability = 1;
    } else if (daysLeft <= 0 || basisDays === 0) {
      probability = 0;
    } else {
      const rng = mulberry32(hashSeed(`${entry.key}:${today}:${entry.target}`));
      let hits = 0;
      for (let sample = 0; sample < draws; sample += 1) {
        let total = 0;
        for (let day = 0; day < daysLeft; day += 1) {
          total += daily[Math.floor(rng() * daily.length)] ?? 0;
        }
        if (total >= entry.remaining) hits += 1;
      }
      probability = hits / draws;
    }

    return {
      key: entry.key,
      label: entry.label,
      short: entry.short,
      unit: entry.unit,
      unitShort: entry.unitShort,
      color: entry.color,
      value: entry.value,
      target: entry.target,
      remaining: entry.remaining,
      daysLeft,
      probability: round(probability, 3),
      basisDays,
      reliable: basisDays >= 4,
    };
  });
}

// ---------------------------------------------------------------------------
// Anomaly detection
// ---------------------------------------------------------------------------

export interface WorkoutAnomaly {
  id: string;
  date: string;
  activityType: ActivityType;
  exerciseName: string;
  value: number;
  unit: "reps" | "km";
  score: number;
  direction: "high" | "low";
}

function anomalyValue(workout: Workout): number | null {
  if (workout.activityType === "pushups" || workout.activityType === "pullups") {
    return Math.max(0, workout.repetitions);
  }
  if (workout.activityType === "run" || workout.activityType === "walk") {
    return Math.max(0, workout.distanceKm ?? 0);
  }
  return null;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  }
  return sorted[middle] ?? 0;
}

function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const base = Math.floor(position);
  const rest = position - base;
  if (base + 1 >= sorted.length) return sorted[base] ?? 0;
  return (sorted[base] ?? 0) + rest * ((sorted[base + 1] ?? 0) - (sorted[base] ?? 0));
}

/**
 * Robust modified z-scores per activity. MAD is used first; IQR is the fallback
 * when more than half the entries are identical. Flags only recent records.
 */
export function detectAnomalies(
  workouts: Workout[],
  today = todayKey(),
  lookbackDays = 30,
): WorkoutAnomaly[] {
  const byType = new Map<ActivityType, Array<{ workout: Workout; value: number }>>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate) || workout.workoutDate > today) continue;
    const value = anomalyValue(workout);
    if (value === null || value <= 0) continue;
    const entries = byType.get(workout.activityType) ?? [];
    entries.push({ workout, value });
    byType.set(workout.activityType, entries);
  }

  const cutoff = addDaysKey(today, -(Math.max(1, lookbackDays) - 1));
  const anomalies: WorkoutAnomaly[] = [];

  for (const [activityType, entries] of byType) {
    if (entries.length < 8) continue;

    const values = entries.map((entry) => entry.value);
    const center = median(values);
    const mad = median(values.map((value) => Math.abs(value - center)));

    let scale = mad;
    if (scale <= 0) {
      const iqr = quantile(values, 0.75) - quantile(values, 0.25);
      scale = iqr / 1.349;
    }
    if (scale <= 0) continue;

    for (const entry of entries) {
      if (entry.workout.workoutDate < cutoff) continue;
      const score = (0.6745 * (entry.value - center)) / scale;
      if (Math.abs(score) < ANOMALY_THRESHOLD) continue;

      anomalies.push({
        id: entry.workout.id,
        date: entry.workout.workoutDate,
        activityType,
        exerciseName: entry.workout.exerciseName,
        value: entry.value,
        unit: activityType === "run" || activityType === "walk" ? "km" : "reps",
        score: round(score, 1),
        direction: score > 0 ? "high" : "low",
      });
    }
  }

  anomalies.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
  return anomalies.slice(0, 5);
}

// ---------------------------------------------------------------------------
// Combined report
// ---------------------------------------------------------------------------

export interface ForecastReport {
  load: LoadModel;
  rank: RankForecast;
  targets: TargetProbability[];
  anomalies: WorkoutAnomaly[];
  backtests: BacktestResult[];
}

export function buildForecastReport(
  workouts: Workout[],
  stats: RankInput,
  targets: WeeklyTargets | null | undefined,
  today = todayKey(),
): ForecastReport {
  const progress = getRankProgress(stats);
  const backtests = progress.metrics
    .map((metric) => backtestMetric(workouts, metric.key, metric.label, 4, 12, today))
    .filter((result): result is BacktestResult => result !== null);

  return {
    load: buildLoadModel(workouts, today),
    rank: buildRankForecast(progress, workouts, 8, today),
    targets: buildTargetProbabilities(workouts, targets, today),
    anomalies: detectAnomalies(workouts, today),
    backtests,
  };
}
