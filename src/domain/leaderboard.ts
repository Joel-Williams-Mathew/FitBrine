import { MAX_STAGE_INDEX } from "./ranks";

/**
 * A single row on the global leaderboard. Deliberately limited to training
 * identifiers: no email, bio, age, body metrics or account internals.
 */
export interface LeaderboardEntry {
  username: string;
  avatarUrl: string | null;
  /** 0-based rank stage (0–23). */
  stageIndex: number;
  xp: number;
  pushups: number;
  pullups: number;
  gymDays: number;
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
  workouts: number;
  achievements: number;
}

export type LeaderboardMetric = "rank" | "xp" | "pushups" | "pullups" | "gym" | "streak";

export interface LeaderboardMetricMeta {
  key: LeaderboardMetric;
  label: string;
  short: string;
  color: string;
  description: string;
}

export const LEADERBOARD_METRICS: LeaderboardMetricMeta[] = [
  {
    key: "rank",
    label: "Hunter rank",
    short: "RANK",
    color: "#C4B5FD",
    description: "Highest classification first, then account XP as the tie-breaker.",
  },
  {
    key: "xp",
    label: "Account XP",
    short: "XP",
    color: "#38BDF8",
    description: "Total XP earned from workouts, achievements and promotions.",
  },
  {
    key: "pushups",
    label: "Pushups",
    short: "PUSH",
    color: "#38BDF8",
    description: "Lifetime pushup repetitions across every recorded session.",
  },
  {
    key: "pullups",
    label: "Pullups",
    short: "PULL",
    color: "#A78BFA",
    description: "Lifetime pullup repetitions across every recorded session.",
  },
  {
    key: "gym",
    label: "Gym days",
    short: "GYM",
    color: "#22C55E",
    description: "Unique calendar days with a qualifying gym session.",
  },
  {
    key: "streak",
    label: "Current streak",
    short: "STREAK",
    color: "#F97316",
    description: "Consecutive active days, counted up to today.",
  },
];

export function leaderboardValue(entry: LeaderboardEntry, metric: LeaderboardMetric): number {
  switch (metric) {
    case "rank":
      return entry.stageIndex;
    case "xp":
      return entry.xp;
    case "pushups":
      return entry.pushups;
    case "pullups":
      return entry.pullups;
    case "gym":
      return entry.gymDays;
    case "streak":
      return entry.currentStreak;
  }
}

function nameTieBreak(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return a.username.localeCompare(b.username, "en", { sensitivity: "base" });
}

function rankTieBreak(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return (
    b.stageIndex - a.stageIndex ||
    b.xp - a.xp ||
    b.pushups - a.pushups ||
    b.pullups - a.pullups ||
    b.gymDays - a.gymDays ||
    nameTieBreak(a, b)
  );
}

/**
 * Returns a new array ordered for the selected board. Ties always fall back to
 * the rank ladder, then XP and the core training totals, so ordering is stable
 * and a single inflated metric can never outrank a genuinely higher Hunter.
 */
export function sortLeaderboard(
  entries: LeaderboardEntry[],
  metric: LeaderboardMetric,
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (metric === "rank") return rankTieBreak(a, b);
    const primary = leaderboardValue(b, metric) - leaderboardValue(a, metric);
    return primary || rankTieBreak(a, b);
  });
}

function toCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : 0;
}

/** Defensive parser for the `get_leaderboard()` JSON payload. */
export function normaliseLeaderboard(payload: unknown): LeaderboardEntry[] {
  if (!Array.isArray(payload)) return [];

  const entries: LeaderboardEntry[] = [];
  for (const item of payload) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const username = typeof row.username === "string" ? row.username.trim() : "";
    if (username.length === 0) continue;
    entries.push({
      username,
      avatarUrl:
        typeof row.avatarUrl === "string" && row.avatarUrl.trim().length > 0
          ? row.avatarUrl
          : null,
      stageIndex: Math.min(MAX_STAGE_INDEX, toCount(row.stageIndex)),
      xp: toCount(row.xp),
      pushups: toCount(row.pushups),
      pullups: toCount(row.pullups),
      gymDays: toCount(row.gymDays),
      activeDays: toCount(row.activeDays),
      currentStreak: toCount(row.currentStreak),
      longestStreak: toCount(row.longestStreak),
      workouts: toCount(row.workouts),
      achievements: toCount(row.achievements),
    });
  }
  return entries;
}
