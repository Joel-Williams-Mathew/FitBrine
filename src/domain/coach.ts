import {
  addDaysKey,
  formatDateKey,
  formatDateKeyShort,
  isValidDateKey,
  todayKey,
  weekStartKey,
} from "@/lib/dates";
import {
  buildForecastReport,
  workoutLoad,
  type ForecastConfidence,
  type ForecastReport,
} from "./forecast";
import { getRankProgress, type RankProgress } from "./rankEngine";
import { formatDistanceKm, roundDistanceKm } from "./stride";
import type { FitnessStats, WeeklyTargets, Workout } from "./types";
import {
  WEEKLY_TARGET_KEYS,
  WEEKLY_TARGET_META,
  normaliseWeeklyTargets,
  type WeeklyTargetKey,
} from "./weekly";

/**
 * The System Assistant.
 *
 * Two layers cooperate here:
 *  1. A deterministic engine that answers common questions directly from the
 *     same forecast/rank models the UI uses. This always works, offline, with
 *     no API key, and is fully unit-tested.
 *  2. A compact, redacted payload ({@link buildCoachPayload}) that an optional
 *     server-side LLM can use to answer free-form questions. Only aggregates are
 *     sent: never notes, ids or user identifiers.
 */

const amountFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function fmt(value: number): string {
  return amountFormat.format(value);
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm;
}

function formatDelta(value: number): string {
  if (value > 0) return `+${fmt(value)}`;
  return fmt(value);
}

// ---------------------------------------------------------------------------
// Weekly analysis
// ---------------------------------------------------------------------------

export interface WeekTargetResult {
  key: WeeklyTargetKey;
  label: string;
  unitShort: string;
  value: number;
  target: number;
  remaining: number;
  percent: number;
  met: boolean;
}

export interface CoachWeekSummary {
  start: string;
  end: string;
  label: string;
  isCurrent: boolean;
  activeDays: number;
  sessions: number;
  pushups: number;
  pullups: number;
  gymDays: number;
  runKm: number;
  walkKm: number;
  distanceKm: number;
  steps: number;
  load: number;
  bestDay: { date: string; load: number } | null;
  targets: WeekTargetResult[];
}

/**
 * Aggregates one Monday–Sunday week. Future days are ignored so an in-progress
 * week never counts sessions that have not happened yet.
 */
export function buildWeekSummary(
  workouts: Workout[],
  targets: WeeklyTargets | null | undefined,
  start: string,
  today = todayKey(),
): CoachWeekSummary {
  const end = addDaysKey(start, 6);
  const isCurrent = start === weekStartKey(today);
  const safeTargets = normaliseWeeklyTargets(targets);

  let sessions = 0;
  let pushups = 0;
  let pullups = 0;
  let runKm = 0;
  let walkKm = 0;
  let steps = 0;
  let load = 0;
  const activeDates = new Set<string>();
  const gymDates = new Set<string>();
  const loadByDate = new Map<string, number>();

  for (const workout of workouts) {
    if (!isValidDateKey(workout.workoutDate)) continue;
    if (workout.workoutDate < start || workout.workoutDate > end) continue;
    if (workout.workoutDate > today) continue;

    activeDates.add(workout.workoutDate);
    sessions += 1;

    const workoutLoadValue = workoutLoad(workout);
    load += workoutLoadValue;
    loadByDate.set(
      workout.workoutDate,
      (loadByDate.get(workout.workoutDate) ?? 0) + workoutLoadValue,
    );

    if (workout.activityType === "pushups") {
      pushups += Math.max(0, workout.repetitions);
    } else if (workout.activityType === "pullups") {
      pullups += Math.max(0, workout.repetitions);
    } else if (workout.activityType === "gym") {
      gymDates.add(workout.workoutDate);
    } else if (workout.activityType === "run") {
      runKm += Math.max(0, workout.distanceKm ?? 0);
      steps += Math.max(0, workout.steps ?? 0);
    } else if (workout.activityType === "walk") {
      walkKm += Math.max(0, workout.distanceKm ?? 0);
      steps += Math.max(0, workout.steps ?? 0);
    }
  }

  let bestDay: { date: string; load: number } | null = null;
  for (const [date, dayLoad] of loadByDate) {
    if (dayLoad <= 0) continue;
    if (bestDay === null || dayLoad > bestDay.load) bestDay = { date, load: dayLoad };
  }

  const values: Record<WeeklyTargetKey, number> = {
    pushups,
    pullups,
    gym: gymDates.size,
    run: roundDistanceKm(runKm),
    walk: roundDistanceKm(walkKm),
  };

  const targetResults: WeekTargetResult[] = WEEKLY_TARGET_KEYS.filter(
    (key) => (safeTargets[key] ?? 0) > 0,
  ).map((key) => {
    const meta = WEEKLY_TARGET_META[key];
    const target = Math.max(0, Math.round(safeTargets[key] ?? 0));
    const value = roundDistanceKm(values[key]);
    const remaining = Math.max(0, target - value);
    return {
      key,
      label: meta.label,
      unitShort: meta.unitShort,
      value,
      target,
      remaining,
      percent: target <= 0 ? 0 : Math.min(100, Number(((value / target) * 100).toFixed(1))),
      met: remaining === 0,
    };
  });

  return {
    start,
    end,
    label: `${formatDateKeyShort(start)} – ${formatDateKeyShort(end)}`,
    isCurrent,
    activeDays: activeDates.size,
    sessions,
    pushups: roundDistanceKm(pushups),
    pullups: roundDistanceKm(pullups),
    gymDays: gymDates.size,
    runKm: roundDistanceKm(runKm),
    walkKm: roundDistanceKm(walkKm),
    distanceKm: roundDistanceKm(runKm + walkKm),
    steps,
    load: Number(load.toFixed(1)),
    bestDay,
    targets: targetResults,
  };
}

export interface WeekDelta {
  key: "activeDays" | "sessions" | "pushups" | "pullups" | "gymDays" | "distanceKm";
  label: string;
  current: number;
  previous: number;
  delta: number;
  percent: number | null;
  direction: "up" | "down" | "flat";
}

/** Compares two weeks across the metrics a trainee actually cares about. */
export function compareWeeks(
  current: CoachWeekSummary,
  previous: CoachWeekSummary,
): WeekDelta[] {
  const config: Array<{ key: WeekDelta["key"]; label: string; unit: number }> = [
    { key: "activeDays", label: "Active days", unit: 1 },
    { key: "sessions", label: "Sessions", unit: 1 },
    { key: "pushups", label: "Pushups", unit: 1 },
    { key: "pullups", label: "Pullups", unit: 1 },
    { key: "gymDays", label: "Gym days", unit: 1 },
    { key: "distanceKm", label: "Distance", unit: 0.01 },
  ];

  return config.map(({ key, label, unit }) => {
    const currentValue = current[key];
    const previousValue = previous[key];
    const raw = currentValue - previousValue;
    const delta = unit === 1 ? Math.round(raw) : Number(raw.toFixed(2));
    const percent =
      previousValue > 0 ? Number(((raw / previousValue) * 100).toFixed(1)) : null;
    return {
      key,
      label,
      current: currentValue,
      previous: previousValue,
      delta,
      percent,
      direction: Math.abs(delta) < unit ? "flat" : delta > 0 ? "up" : "down",
    };
  });
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

export interface CoachMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CoachContext {
  today: string;
  workouts: Workout[];
  stats: FitnessStats;
  targets: WeeklyTargets;
  progress: RankProgress;
  report: ForecastReport;
  currentWeek: CoachWeekSummary;
  lastWeek: CoachWeekSummary;
  previousWeek: CoachWeekSummary;
}

export function buildCoachContext(
  workouts: Workout[],
  stats: FitnessStats,
  targets: WeeklyTargets | null | undefined,
  today = todayKey(),
): CoachContext {
  const safeTargets = normaliseWeeklyTargets(targets);
  const currentStart = weekStartKey(today);
  const lastStart = addDaysKey(currentStart, -7);
  const previousStart = addDaysKey(currentStart, -14);

  return {
    today,
    workouts,
    stats,
    targets: safeTargets,
    progress: getRankProgress(stats),
    report: buildForecastReport(workouts, stats, safeTargets, today),
    currentWeek: buildWeekSummary(workouts, safeTargets, currentStart, today),
    lastWeek: buildWeekSummary(workouts, safeTargets, lastStart, today),
    previousWeek: buildWeekSummary(workouts, safeTargets, previousStart, today),
  };
}

// ---------------------------------------------------------------------------
// Redacted payload for the optional LLM layer
// ---------------------------------------------------------------------------

export interface CoachPayload {
  today: string;
  totals: {
    pushups: number;
    pullups: number;
    gymDays: number;
    runKm: number;
    walkKm: number;
    distanceKm: number;
    steps: number;
    activeDays: number;
    workouts: number;
    currentStreak: number;
    longestStreak: number;
    lastActiveDate: string | null;
  };
  rank: {
    stage: string;
    isMax: boolean;
    allMet: boolean;
    possible: boolean;
    bindingKey: string | null;
    projectedDate: string | null;
    earliestDate: string | null;
    latestDate: string | null;
    confidence: ForecastConfidence;
    readiness: number;
    metrics: Array<{
      label: string;
      value: number;
      target: number;
      remaining: number;
      met: boolean;
      weeklyRate: number;
      trend: string;
      historyWeeks: number;
      projectedDate: string | null;
      confidence: ForecastConfidence;
    }>;
  };
  load: {
    band: string;
    status: string;
    insight: string;
    acwr: number | null;
    weeklyLoad: number;
    chronicWeeklyLoad: number;
    monotonicity: number | null;
    balanceScore: number | null;
    historyDays: number;
    activeDays: number;
  };
  currentWeek: CoachWeekSummary;
  lastWeek: CoachWeekSummary;
  targetOdds: Array<{
    label: string;
    unitShort: string;
    value: number;
    target: number;
    remaining: number;
    daysLeft: number;
    probability: number;
    reliable: boolean;
  }>;
  anomalies: Array<{
    date: string;
    activityType: string;
    value: number;
    unit: string;
    score: number;
    direction: string;
  }>;
  backtests: Array<{
    label: string;
    mae: number;
    mape: number | null;
    coverage: number;
    holdout: number;
  }>;
}

/** Strips ids, notes and names so the remote model never receives raw records. */
export function buildCoachPayload(context: CoachContext): CoachPayload {
  const { stats, report, progress } = context;

  return {
    today: context.today,
    totals: {
      pushups: stats.totalPushups,
      pullups: stats.totalPullups,
      gymDays: stats.totalGymDays,
      runKm: stats.totalRunDistanceKm,
      walkKm: stats.totalWalkDistanceKm,
      distanceKm: stats.totalDistanceKm,
      steps: stats.totalSteps,
      activeDays: stats.totalActiveDays,
      workouts: stats.totalWorkouts,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      lastActiveDate: stats.lastActiveDate,
    },
    rank: {
      stage: `${progress.currentStage.mainRank}-Rank ${progress.currentStage.subrank}`,
      isMax: report.rank.isMax,
      allMet: report.rank.allMet,
      possible: report.rank.possible,
      bindingKey: report.rank.bindingKey,
      projectedDate: report.rank.projectedDate,
      earliestDate: report.rank.earliestDate,
      latestDate: report.rank.latestDate,
      confidence: report.rank.confidence,
      readiness: progress.readiness,
      metrics: report.rank.metrics.map((metric) => ({
        label: metric.label,
        value: metric.current,
        target: metric.target,
        remaining: metric.remaining,
        met: metric.met,
        weeklyRate: metric.weeklyRate,
        trend: metric.trend,
        historyWeeks: metric.historyWeeks,
        projectedDate: metric.projectedDate,
        confidence: metric.confidence,
      })),
    },
    load: {
      band: report.load.band,
      status: report.load.status,
      insight: report.load.insight,
      acwr: report.load.acwr,
      weeklyLoad: report.load.weeklyLoad,
      chronicWeeklyLoad: report.load.chronicWeeklyLoad,
      monotonicity: report.load.monotony,
      balanceScore: report.load.balanceScore,
      historyDays: report.load.historyDays,
      activeDays: report.load.activeDays,
    },
    currentWeek: context.currentWeek,
    lastWeek: context.lastWeek,
    targetOdds: report.targets.map((entry) => ({
      label: entry.label,
      unitShort: entry.unitShort,
      value: entry.value,
      target: entry.target,
      remaining: entry.remaining,
      daysLeft: entry.daysLeft,
      probability: entry.probability,
      reliable: entry.reliable,
    })),
    anomalies: report.anomalies.map((entry) => ({
      date: entry.date,
      activityType: entry.activityType,
      value: entry.value,
      unit: entry.unit,
      score: entry.score,
      direction: entry.direction,
    })),
    backtests: report.backtests.map((entry) => ({
      label: entry.label,
      mae: entry.mae,
      mape: entry.mape,
      coverage: entry.coverage,
      holdout: entry.holdout,
    })),
  };
}

// ---------------------------------------------------------------------------
// Intent routing
// ---------------------------------------------------------------------------

export type CoachIntent =
  | "lastWeek"
  | "currentWeek"
  | "rank"
  | "load"
  | "targets"
  | "streak"
  | "anomaly"
  | "progress"
  | "advice"
  | "programming"
  | "help"
  | "unknown";

function matches(question: string, phrases: string[]): boolean {
  return phrases.some((phrase) => question.includes(phrase));
}

export function detectIntent(rawQuestion: string): CoachIntent {
  const question = rawQuestion.toLowerCase();

  if (matches(question, ["what can you do", "who are you", "capabilities", "help me understand"])) {
    return "help";
  }
  if (
    matches(question, [
      "last week",
      "previous week",
      "past week",
      "week recap",
      "week analysis",
      "analyze my week",
      "analyse my week",
      "how did i do",
    ])
  ) {
    return "lastWeek";
  }
  if (
    matches(question, [
      "push day",
      "push workout",
      "pull day",
      "pull workout",
      "leg day",
      "legs day",
      "leg workout",
      "chest day",
      "chest workout",
      "chest session",
      "shoulder day",
      "shoulder workout",
      "arm day",
      "arms day",
      "arm workout",
      "back day",
      "back workout",
      "abs day",
      "abs workout",
      "ab workout",
      "upper body",
      "full body",
      "workout",
      "exercise",
      "routine",
      "training split",
      "workout split",
      "reps and sets",
      "how many sets",
      "what muscles",
    ])
  ) {
    return "programming";
  }
  if (
    matches(question, [
      "what should i",
      "should i train",
      "should i rest",
      "advice",
      "recommend",
      "guidance",
      "guide me",
      "plan",
      "focus",
      "what now",
      "next step",
      "where should i",
    ])
  ) {
    return "advice";
  }
  if (matches(question, ["this week", "current week", "so far", "today"])) {
    return "currentWeek";
  }
  if (
    matches(question, [
      "overtrain",
      "over train",
      "recovery",
      "recover",
      "acwr",
      "training load",
      "load balance",
      "rest day",
      "sore",
      "fatigue",
      "burnout",
    ])
  ) {
    return "load";
  }
  if (
    matches(question, [
      "rank",
      "promotion",
      "promote",
      "next stage",
      "eta",
      "how long",
      "ascend",
    ])
  ) {
    return "rank";
  }
  if (matches(question, ["target", "goal", "odds", "ring", "probability", "chance"])) {
    return "targets";
  }
  if (matches(question, ["streak", "consistency", "consecutive", "days in a row"])) {
    return "streak";
  }
  if (matches(question, ["anomaly", "anomalies", "unusual", "weird", "outlier", "typo", "duplicate"])) {
    return "anomaly";
  }
  if (
    matches(question, [
      "progress",
      "improving",
      "improve",
      "trend",
      "better",
      "worse",
      "summary",
      "overview",
      "analysis",
      "analyse",
      "analyze",
    ])
  ) {
    return "progress";
  }
  return "unknown";
}

// ---------------------------------------------------------------------------
// Answer builders
// ---------------------------------------------------------------------------

export interface CoachAnswer {
  intent: CoachIntent;
  text: string;
  suggestions: string[];
  /** True when the question needs a live model; the UI should offer connection. */
  needsAi?: boolean;
}

export const COACH_SUGGESTIONS = [
  "Analyze last week",
  "How is my rank trending?",
  "What should I train today?",
  "Am I overtraining?",
  "Weekly target odds",
];

const CONFIDENCE_TEXT: Record<ForecastConfidence, string> = {
  none: "no",
  low: "low",
  medium: "medium",
  high: "high",
};

function formatWeekDetails(
  week: CoachWeekSummary,
  previous: CoachWeekSummary | null,
): string {
  const lines: string[] = [];
  lines.push(`${week.label}${week.isCurrent ? " (in progress)" : ""}`);
  lines.push(
    `Training: ${week.activeDays} active ${plural(week.activeDays, "day")} · ` +
      `${week.sessions} ${plural(week.sessions, "session")} · load ${fmt(week.load)}`,
  );
  lines.push(
    `Pushups ${fmt(week.pushups)} · Pullups ${fmt(week.pullups)} · ` +
      `Gym ${week.gymDays} ${plural(week.gymDays, "day")}`,
  );
  if (week.distanceKm > 0) {
    lines.push(`Run ${formatDistanceKm(week.runKm)} · Walk ${formatDistanceKm(week.walkKm)}`);
  } else {
    lines.push("No run or walk distance logged.");
  }
  if (week.bestDay) {
    lines.push(
      `Best day: ${formatDateKeyShort(week.bestDay.date)} · load ${fmt(week.bestDay.load)}`,
    );
  }

  if (previous) {
    const deltas = compareWeeks(week, previous);
    const changed = deltas.filter((delta) => delta.direction !== "flat");
    lines.push("");
    if (changed.length === 0) {
      lines.push("Vs the previous week: identical across every metric.");
    } else {
      lines.push("Vs the previous week:");
      for (const delta of changed) {
        const percent =
          delta.percent === null
            ? ""
            : ` (${delta.percent > 0 ? "+" : ""}${fmt(delta.percent)}%)`;
        lines.push(`• ${delta.label}: ${formatDelta(delta.delta)}${percent}`);
      }
    }
  }

  if (week.targets.length > 0) {
    lines.push("");
    lines.push("Against your current weekly targets:");
    for (const target of week.targets) {
      lines.push(
        `• ${target.label}: ${fmt(target.value)} / ${fmt(target.target)} ${target.unitShort}` +
          (target.met ? " — met" : ` — ${fmt(target.remaining)} to go`),
      );
    }
  }

  return lines.join("\n");
}

function answerWeek(context: CoachContext, which: "lastWeek" | "currentWeek"): string {
  if (which === "lastWeek") {
    const previous = context.previousWeek;
    const hasData = context.lastWeek.sessions > 0;
    if (!hasData) {
      return (
        `Last week (${context.lastWeek.label}) has no recorded sessions, so there is nothing ` +
        "to analyse yet.\n\nLog a few workouts and ask again — or type \"this week\" for the current snapshot."
      );
    }
    return `Last week\n\n${formatWeekDetails(context.lastWeek, previous)}`;
  }

  const hasData = context.currentWeek.sessions > 0;
  if (!hasData) {
    return (
      `This week (${context.currentWeek.label}) has no recorded sessions yet.\n\n` +
      "Start with a short session and I can track it in real time."
    );
  }
  return `This week so far\n\n${formatWeekDetails(context.currentWeek, context.lastWeek)}`;
}

function answerRank(context: CoachContext): string {
  const { rank } = context.report;
  const stage = context.progress.currentStage;
  const lines: string[] = [];
  lines.push(`Current classification: ${stage.mainRank}-Rank ${stage.subrank}`);
  lines.push("");

  if (rank.isMax) {
    lines.push("You have reached the maximum stage. The ladder is complete.");
    return lines.join("\n");
  }

  for (const metric of rank.metrics) {
    if (metric.met) {
      lines.push(`• ${metric.label}: ${fmt(metric.current)} / ${fmt(metric.target)} — met`);
    } else {
      const rate =
        metric.weeklyRate > 0 ? `${fmt(metric.weeklyRate)}/week` : "no rate yet";
      lines.push(
        `• ${metric.label}: ${fmt(metric.current)} / ${fmt(metric.target)} — ` +
          `${fmt(metric.remaining)} to go (${rate})`,
      );
    }
  }

  lines.push("");
  const binding = rank.metrics.find((metric) => metric.key === rank.bindingKey) ?? null;

  if (rank.allMet) {
    lines.push("All requirements are met. The next promotion is ready.");
  } else if (rank.projectedDate) {
    lines.push(
      `Projected promotion: ${formatDateKey(rank.projectedDate)} ` +
        `(${CONFIDENCE_TEXT[rank.confidence]} confidence).`,
    );
    if (rank.earliestDate && rank.latestDate && rank.earliestDate !== rank.latestDate) {
      lines.push(
        `Realistic window: ${formatDateKey(rank.earliestDate)} – ${formatDateKey(rank.latestDate)}.`,
      );
    }
  } else if (binding) {
    if (binding.historyWeeks < 3) {
      lines.push(
        `Projected promotion: not yet predictable. ${binding.label} has only ` +
          `${binding.historyWeeks} completed ${plural(binding.historyWeeks, "week")} of history; ` +
          "3 are needed before a date can be estimated.",
      );
    } else {
      lines.push(
        `Projected promotion: not yet predictable. ${binding.label} has no positive recent ` +
          "output, so there is no weekly rate to project from.",
      );
    }
  }

  return lines.join("\n");
}

function answerLoad(context: CoachContext, question: string): string {
  const { load } = context.report;
  const lines: string[] = [];
  lines.push(`Load balance: ${load.status}`);
  lines.push(
    `Score ${load.balanceScore ?? "—"}/100 · ACWR ${load.acwr === null ? "—" : load.acwr.toFixed(2)} · ` +
      `7-day load ${fmt(load.weeklyLoad)} · 4-week avg ${fmt(load.chronicWeeklyLoad)}`,
  );
  if (load.monotony !== null) lines.push(`Monotony ${load.monotony.toFixed(2)}`);
  lines.push("");
  lines.push(load.insight);

  if (load.band === "building") {
    lines.push(
      `The ratio needs at least 14 days of history and 6 active days. You currently have ` +
        `${load.historyDays} days and ${load.activeDays} active days in the last 28.`,
    );
  } else if (load.acwr !== null) {
    if (load.acwr > 1.5) {
      lines.push("Keep the next session easy and prioritise sleep and food.");
    } else if (load.acwr < 0.8) {
      lines.push("A moderate session would bring you back toward your baseline.");
    } else {
      lines.push("Load is in a sustainable range. Progress gradually.");
    }
  }

  const painWords = ["pain", "injur", "hurt", "sharp", "swelling", "numb"];
  if (matches(question.toLowerCase(), painWords)) {
    lines.push("");
    lines.push(
      "I cannot diagnose pain. If it is sharp, persistent or worsening, stop and speak to a " +
        "medical professional.",
    );
  }

  return lines.join("\n");
}

function answerTargets(context: CoachContext): string {
  const targets = context.report.targets;
  if (targets.length === 0) {
    return (
      "You have no active weekly targets yet. Set pushups, pullups, gym days, run or walk " +
      "targets in Settings and I can estimate your completion odds from your last 28 days."
    );
  }

  const lines: string[] = ["Weekly target odds", ""];
  for (const entry of targets) {
    const percent = Math.round(entry.probability * 100);
    const status = entry.remaining <= 0 ? "complete" : `${percent}% chance`;
    lines.push(
      `• ${entry.label}: ${fmt(entry.value)} / ${fmt(entry.target)} ${entry.unitShort} — ${status}, ` +
        `${entry.daysLeft} ${plural(entry.daysLeft, "day")} left` +
        (entry.reliable ? "" : " (thin data)"),
    );
  }
  lines.push("");
  lines.push(
    "Odds resample your own daily output across the remaining days. They are estimates, not guarantees.",
  );
  return lines.join("\n");
}

function answerStreak(context: CoachContext): string {
  const { stats, report } = context;
  const lines = [
    `Current streak: ${stats.currentStreak} ${plural(stats.currentStreak, "day")}`,
    `Longest streak: ${stats.longestStreak} ${plural(stats.longestStreak, "day")}`,
    `Active days in the last 28: ${report.load.activeDays}`,
    stats.lastActiveDate
      ? `Last recorded session: ${formatDateKey(stats.lastActiveDate)}`
      : "No sessions recorded yet.",
  ];
  if (stats.currentStreak === 0) {
    lines.push("");
    lines.push("A single session today restarts the streak. Consistency beats volume.");
  }
  return lines.join("\n");
}

function answerAnomaly(context: CoachContext): string {
  const anomalies = context.report.anomalies;
  if (anomalies.length === 0) {
    return "Anomaly watch: no unusual entries in the last 30 days. Your recent data looks consistent.";
  }
  const lines = ["Anomaly watch — recent entries that stand out", ""];
  for (const entry of anomalies.slice(0, 5)) {
    lines.push(
      `• ${formatDateKey(entry.date)} · ${entry.activityType} ${fmt(entry.value)} ${entry.unit} ` +
        `(${entry.direction} z-score ${entry.score})`,
    );
  }
  lines.push("");
  lines.push("These are data-quality hints, not verdicts. A flagged entry may be genuine.");
  return lines.join("\n");
}

function answerProgress(context: CoachContext): string {
  const { stats, report, progress } = context;
  const lines: string[] = [];
  lines.push(`Progress snapshot — ${formatDateKey(context.today)}`);
  lines.push(
    `Lifetime: ${fmt(stats.totalPushups)} pushups · ${fmt(stats.totalPullups)} pullups · ` +
      `${stats.totalGymDays} gym days · ${formatDistanceKm(stats.totalDistanceKm)}`,
  );
  lines.push(
    `Streak: ${stats.currentStreak} ${plural(stats.currentStreak, "day")} ` +
      `(best ${stats.longestStreak}) · ${stats.totalActiveDays} active days total`,
  );
  lines.push(
    `Rank: ${progress.currentStage.mainRank}-Rank ${progress.currentStage.subrank} · ` +
      `${Math.floor(progress.readiness)}% ready for the next stage`,
  );
  lines.push("");
  lines.push("Last week");
  lines.push(
    `• ${context.lastWeek.activeDays} active days · load ${fmt(context.lastWeek.load)} · ` +
      `pushups ${fmt(context.lastWeek.pushups)} · gym ${context.lastWeek.gymDays}`,
  );
  lines.push("");
  lines.push("This week so far");
  lines.push(
    `• ${context.currentWeek.activeDays} active days · load ${fmt(context.currentWeek.load)} · ` +
      `pushups ${fmt(context.currentWeek.pushups)} · gym ${context.currentWeek.gymDays}`,
  );
  lines.push("");
  lines.push(`Load: ${report.load.status}${report.load.acwr === null ? "" : ` (ACWR ${report.load.acwr.toFixed(2)})`}`);

  const binding = report.rank.metrics.find(
    (metric) => metric.key === report.rank.bindingKey,
  );
  if (binding && !binding.met) {
    lines.push(`Binding requirement: ${binding.label} — ${fmt(binding.remaining)} remaining.`);
  }
  return lines.join("\n");
}

function answerAdvice(context: CoachContext): string {
  const { report, currentWeek } = context;
  const lines: string[] = ["Recommended focus", ""];

  const unmet = report.rank.metrics.filter((metric) => !metric.met);
  const binding =
    unmet.find((metric) => metric.key === report.rank.bindingKey) ?? unmet[0] ?? null;

  if (report.rank.isMax) {
    lines.push("• Rank: maximum stage reached. Maintain your current volume.");
  } else if (report.rank.allMet) {
    lines.push("• Rank: all requirements met — the next promotion is ready.");
  } else if (binding) {
    const rate =
      binding.weeklyRate > 0 ? ` Your recent rate is ${fmt(binding.weeklyRate)}/week.` : "";
    lines.push(
      `• Rank: ${binding.label} is the bottleneck — ${fmt(binding.remaining)} to go.${rate}`,
    );
  }

  const behind = [...currentWeek.targets]
    .filter((target) => !target.met)
    .sort((a, b) => b.remaining / b.target - a.remaining / a.target)[0];
  if (behind) {
    lines.push(
      `• Target: ${behind.label} is furthest behind — ${fmt(behind.remaining)} ` +
        `${behind.unitShort} left this week.`,
    );
  } else if (currentWeek.targets.length > 0) {
    lines.push("• Targets: every active weekly target is already met.");
  }

  if (report.load.band === "high" || report.load.band === "strained") {
    lines.push(
      "• Load: you are above your baseline. Choose a lighter session or a rest day, and protect sleep.",
    );
  } else if (report.load.band === "detraining") {
    lines.push("• Load: you are below baseline. One moderate session would restore the rhythm.");
  } else if (report.load.band === "building") {
    lines.push(
      `• Load: still building a baseline (${report.load.historyDays} days of history). Keep sessions regular.`,
    );
  } else {
    lines.push("• Load: sustainable. Progress one variable at a time — volume or intensity, not both.");
  }

  if (currentWeek.activeDays === 0) {
    lines.push("• Consistency: no sessions logged this week yet. A short session today restarts momentum.");
  } else {
    lines.push(
      `• Consistency: ${currentWeek.activeDays} active ${plural(currentWeek.activeDays, "day")} ` +
        `this week and a ${context.stats.currentStreak}-day streak.`,
    );
  }

  lines.push("");
  lines.push("Pick the smallest next action. The System rewards consistency, not heroics.");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Training-programming knowledge base (works fully offline)
// ---------------------------------------------------------------------------

type TemplateId =
  | "push"
  | "pull"
  | "legs"
  | "upper"
  | "full"
  | "core"
  | "arms"
  | "cardio"
  | "split";

interface ExerciseGuide {
  name: string;
  prescription: string;
}

interface TemplateGroup {
  label: string;
  exercises: ExerciseGuide[];
}

interface TrainingTemplate {
  title: string;
  summary: string;
  groups: TemplateGroup[];
  guidance: string[];
}

const TRAINING_TEMPLATES: Record<Exclude<TemplateId, "split">, TrainingTemplate> = {
  push: {
    title: "Push-day template",
    summary: "Chest, shoulders and triceps, with pressing as the priority.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Barbell bench press", prescription: "4 × 5–8" },
          { name: "Incline dumbbell press", prescription: "3 × 8–12" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Seated dumbbell shoulder press", prescription: "3 × 8–12" },
          { name: "Weighted or assisted dip", prescription: "3 × 6–10" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Cable or dumbbell lateral raise", prescription: "3 × 12–20" },
          { name: "Rope triceps pushdown", prescription: "3 × 10–15" },
          { name: "Overhead triceps extension", prescription: "3 × 10–15" },
        ],
      },
    ],
    guidance: [
      "Aim for roughly 10–20 hard sets per muscle group per week; this session covers chest, shoulders and triceps.",
      "Keep 1–3 reps in reserve on most sets and take the final set of each exercise close to failure.",
      "If chest size is the priority, bias incline pressing and use a 2–3 second lowering phase.",
      "Warm up with 5–10 minutes of light cardio and 2–3 ramp-up sets on the first press.",
      "Progress one variable at a time: add reps, then load, then a set.",
    ],
  },
  pull: {
    title: "Pull-day template",
    summary: "Back, rear delts and biceps, with pulling as the priority.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Pull-up or lat pulldown", prescription: "4 × 6–10" },
          { name: "Barbell or chest-supported row", prescription: "4 × 6–10" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Seated cable row", prescription: "3 × 8–12" },
          { name: "Face pull", prescription: "3 × 12–20" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Dumbbell curl", prescription: "3 × 8–12" },
          { name: "Hammer curl", prescription: "3 × 10–15" },
        ],
      },
    ],
    guidance: [
      "Start with the hardest vertical pull while you are fresh.",
      "Set the shoulder blades before each row and pull with the elbows, not the hands.",
      "10–20 hard sets per week across back and biceps is a solid growth range.",
      "If biceps are a priority, finish with one set taken close to failure.",
    ],
  },
  legs: {
    title: "Leg-day template",
    summary: "Quads, hamstrings, glutes and calves.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Back squat", prescription: "4 × 5–8" },
          { name: "Romanian deadlift", prescription: "3 × 6–10" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Leg press", prescription: "3 × 10–15" },
          { name: "Walking lunge", prescription: "3 × 10–12 per leg" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Leg curl", prescription: "3 × 10–15" },
          { name: "Standing calf raise", prescription: "4 × 10–15" },
        ],
      },
    ],
    guidance: [
      "Squat to a depth you can control without the lower back rounding.",
      "Keep the tension in the hamstrings during the hinge and push through the whole foot.",
      "Legs respond well to 12–20 hard sets per week per muscle group.",
      "Do not train heavy squats or deadlifts to absolute failure.",
    ],
  },
  upper: {
    title: "Upper-body template",
    summary: "A balanced push and pull session.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Bench press", prescription: "4 × 5–8" },
          { name: "Row", prescription: "4 × 6–10" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Overhead press", prescription: "3 × 6–10" },
          { name: "Lat pulldown or pull-up", prescription: "3 × 8–12" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Lateral raise", prescription: "3 × 12–20" },
          { name: "Curl + triceps superset", prescription: "3 × 10–15" },
        ],
      },
    ],
    guidance: [
      "Alternate a push and a pull movement to keep rest productive.",
      "Use 2–3 sets per exercise if you train upper body twice a week.",
      "Aim for 10–20 hard sets per muscle group per week.",
    ],
  },
  full: {
    title: "Full-body template",
    summary: "One efficient session covering the main movement patterns.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Back squat or leg press", prescription: "3 × 5–8" },
          { name: "Bench press", prescription: "3 × 5–8" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Row", prescription: "3 × 6–10" },
          { name: "Romanian deadlift", prescription: "3 × 6–10" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Overhead press", prescription: "3 × 8–12" },
          { name: "Plank", prescription: "3 × 30–45 s" },
        ],
      },
    ],
    guidance: [
      "Run this 2–3 times per week on non-consecutive days.",
      "Keep the session under about 60 minutes.",
      "Increase load only when all sets hit the top of the rep range.",
    ],
  },
  core: {
    title: "Core template",
    summary: "Anti-extension, anti-rotation and controlled flexion.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Hanging knee raise", prescription: "3 × 10–15" },
          { name: "Cable or weighted crunch", prescription: "3 × 10–15" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Pallof press", prescription: "3 × 10–12 per side" },
          { name: "Plank", prescription: "3 × 30–60 s" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Side plank", prescription: "3 × 20–30 s per side" },
          { name: "Dead bug", prescription: "3 × 10 per side" },
        ],
      },
    ],
    guidance: [
      "Train the core 2–3 times per week, not every day.",
      "Quality beats duration: stop a plank when the lower back starts to sag.",
      "Brace as if bracing for a punch on every rep.",
    ],
  },
  arms: {
    title: "Arm-day template",
    summary: "Direct biceps, triceps and forearm work.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Barbell or EZ-bar curl", prescription: "4 × 8–12" },
          { name: "Close-grip bench or dip", prescription: "4 × 6–10" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Incline dumbbell curl", prescription: "3 × 10–15" },
          { name: "Overhead cable triceps extension", prescription: "3 × 10–15" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Hammer curl", prescription: "3 × 10–15" },
          { name: "Rope pushdown", prescription: "3 × 12–20" },
          { name: "Wrist curl or farmer carry", prescription: "2–3 sets" },
        ],
      },
    ],
    guidance: [
      "Arms already receive indirect work from pressing and pulling; add 4–8 direct sets per muscle per week.",
      "Keep the elbows still on curls and let the triceps extend fully on overhead work.",
      "If elbows ache, reduce load and use higher reps rather than pushing through sharp pain.",
      "Finish the last set of each exercise close to failure, but not on every set.",
    ],
  },
  cardio: {
    title: "Conditioning template",
    summary: "Build an aerobic base and add one harder session.",
    groups: [
      {
        label: "Primary",
        exercises: [
          { name: "Zone 2 (conversational pace)", prescription: "30–45 min" },
          { name: "Tempo run", prescription: "20–30 min" },
        ],
      },
      {
        label: "Secondary",
        exercises: [
          { name: "Intervals", prescription: "4 × 4 min hard / 3 min easy" },
          { name: "Incline walk", prescription: "30–40 min" },
        ],
      },
      {
        label: "Accessories",
        exercises: [
          { name: "Mobility flow", prescription: "5–10 min" },
          { name: "Easy walking", prescription: "20–30 min" },
        ],
      },
    ],
    guidance: [
      "Aim for about 150 minutes of moderate or 75 minutes of vigorous cardio per week.",
      "Keep roughly 80% of cardio easy enough to hold a conversation.",
      "Add one hard session per week and leave 48 hours between hard efforts.",
    ],
  },
};

function detectTemplate(question: string): TemplateId {
  const q = question.toLowerCase();
  if (matches(q, ["push day", "push workout", "push session", "push-day"])) return "push";
  if (matches(q, ["pull day", "pull workout", "pull session", "pull-day"])) return "pull";
  if (matches(q, ["leg day", "leg workout", "leg session", "leg-day"])) return "legs";
  if (matches(q, ["upper body", "upper day", "upper-body"])) return "upper";
  if (matches(q, ["full body", "full-body", "fullbody"])) return "full";
  if (matches(q, ["core workout", "ab workout", "abs", "ab day", "core day"])) return "core";
  if (matches(q, ["arm day", "arms day", "arm workout", "arms workout", "arms"])) return "arms";
  if (matches(q, ["cardio", "conditioning", "endurance"])) return "cardio";
  if (matches(q, ["chest", "pec", "shoulder", "triceps", "bench press"])) return "push";
  if (matches(q, ["back", "lats", "biceps", " row "])) return "pull";
  if (matches(q, ["leg", "quad", "hamstring", "glute", "squat", "calf", "calves"])) return "legs";
  return "split";
}

function answerSplit(): string {
  return [
    "A simple split that works",
    "",
    "Option A — Push / Pull / Legs (3–6 days per week)",
    "• Push: chest, shoulders, triceps",
    "• Pull: back, rear delts, biceps",
    "• Legs: quads, hamstrings, glutes, calves",
    "",
    "Option B — Upper / Lower (4 days per week)",
    "• Upper: one push and one pull movement plus accessories",
    "• Lower: squat or hinge plus accessories",
    "",
    "Weekly targets",
    "• 10–20 hard sets per muscle group per week",
    "• Train each muscle about twice per week when recovery allows",
    "• Keep 1–3 reps in reserve on most sets",
    "• Progress one variable at a time: reps, then load, then sets",
    "",
    'Ask for a specific day — for example "design a push day" or "leg-day exercises" — for a full template.',
    "",
    "General programming guidance, not medical advice.",
  ].join("\n");
}

function answerProgramming(question: string): string {
  const templateId = detectTemplate(question);
  if (templateId === "split") return answerSplit();

  const template = TRAINING_TEMPLATES[templateId];
  const lines: string[] = [template.title, "", template.summary, ""];

  for (const group of template.groups) {
    lines.push(group.label);
    for (const exercise of group.exercises) {
      lines.push(`• ${exercise.name} — ${exercise.prescription}`);
    }
    lines.push("");
  }

  lines.push("How to run it");
  for (const item of template.guidance) lines.push(`• ${item}`);
  lines.push("");
  lines.push("General programming guidance from FITBRINE, not medical advice.");
  return lines.join("\n");
}

/** System prompt shared by the direct provider call. */
export function buildCoachSystemPrompt(payload: CoachPayload): string {
  return [
    "You are The System, the training assistant inside FITBRINE, a personal fitness progression app.",
    "You speak with calm, precise, slightly clinical confidence.",
    "",
    "Rules — follow all of them:",
    "1. Use the JSON context below, which is the user's real training data, for anything about their progress.",
    "2. Never invent numbers, dates or history that are not in the context.",
    "3. For general training questions, use established exercise-science principles and label them general guidance.",
    "4. Be concise: 1–3 short sections, bullet points where useful, under about 220 words.",
    "5. Frame everything as estimates from self-reported data, not medical advice.",
    "6. Never diagnose pain or injury. For pain, advise stopping and consulting a qualified professional.",
    "7. Do not mention JSON, prompts, tools, tokens or that you are a language model.",
    "",
    "User data (JSON):",
    JSON.stringify(payload),
  ].join("\n");
}

function answerHelp(): string {
  return [
    "I am the System Assistant. I read your own training record and answer directly from it.",
    "",
    "Try asking:",
    "• \"Analyze last week\" — full weekly breakdown and week-over-week change",
    "• \"How is my rank trending?\" — requirements, rate and projected promotion",
    "• \"What should I train today?\" — the bottleneck and the next best action",
    "• \"Am I overtraining?\" — load balance and recovery guidance",
    "• \"Weekly target odds\" — completion probability per target",
    "• \"Any unusual entries?\" — data-quality anomalies",
    "• \"Design a push day\" — a full exercise template",
    "",
    "The local engine answers from your record and a built-in programming library. For open-ended " +
      "questions, connect an AI model with the Connect AI button. When AI is connected, only " +
      "aggregate numbers are sent — never your notes.",
  ].join("\n");
}

function suggestionsFor(intent: CoachIntent): string[] {
  switch (intent) {
    case "lastWeek":
    case "currentWeek":
      return ["How is my rank trending?", "What should I train next?", "Am I overtraining?"];
    case "rank":
      return ["Analyze last week", "Weekly target odds", "What should I train today?"];
    case "load":
      return ["What should I train today?", "Analyze last week", "How is my rank trending?"];
    case "targets":
      return ["Analyze last week", "How is my rank trending?", "What should I train today?"];
    case "streak":
      return ["Analyze last week", "What should I train today?", "Weekly target odds"];
    case "anomaly":
      return ["Analyze last week", "How is my rank trending?", "Am I overtraining?"];
    case "progress":
      return ["How is my rank trending?", "What should I train today?", "Am I overtraining?"];
    case "advice":
      return ["Analyze last week", "Weekly target odds", "How is my rank trending?"];
    case "programming":
      return ["Design a pull day", "Design a leg day", "Analyze last week"];
    case "help":
    case "unknown":
    default:
      return COACH_SUGGESTIONS;
  }
}

/** Deterministic answer used directly, and as a fallback when AI is unavailable. */
export function answerLocally(question: string, context: CoachContext): CoachAnswer {
  const intent = detectIntent(question);
  let text: string;

  switch (intent) {
    case "lastWeek":
      text = answerWeek(context, "lastWeek");
      break;
    case "currentWeek":
      text = answerWeek(context, "currentWeek");
      break;
    case "rank":
      text = answerRank(context);
      break;
    case "load":
      text = answerLoad(context, question);
      break;
    case "targets":
      text = answerTargets(context);
      break;
    case "streak":
      text = answerStreak(context);
      break;
    case "anomaly":
      text = answerAnomaly(context);
      break;
    case "progress":
      text = answerProgress(context);
      break;
    case "advice":
      text = answerAdvice(context);
      break;
    case "programming":
      text = answerProgramming(question);
      break;
    case "help":
      text = answerHelp();
      break;
    default:
      text =
        "I couldn't reach a live model just now. The local engine can analyse your logged training " +
        "and answer standard workout-programming questions, but it cannot reason about arbitrary topics.\n\n" +
        "Try again in a moment. If it keeps failing, open Connect AI (the brain icon) and add your " +
        "own OpenAI, OpenRouter, Gemini or Groq key for a reliable connection. You can also try:\n" +
        "• \"Design a push day\"\n" +
        "• \"Analyze last week\"\n" +
        "• \"What should I train today?\"";
  }

  return {
    intent,
    text,
    suggestions: suggestionsFor(intent),
    ...(intent === "unknown" ? { needsAi: true } : {}),
  };
}
