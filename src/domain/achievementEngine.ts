import { clamp, formatNumber } from "@/lib/utils";
import { RANK_STAGES } from "./ranks";
import type { AchievementCondition, AchievementDef } from "./achievements";
import type { FitnessStats } from "./types";

export interface AchievementContext {
  stats: FitnessStats;
  rankIndex: number;
  tripleThreatDates: string[];
}

export interface AchievementLine {
  label: string;
  value: number;
  target: number;
  met: boolean;
}

export interface AchievementState {
  def: AchievementDef;
  unlocked: boolean;
  unlockedAt: string | null;
  percent: number;
  lines: AchievementLine[];
  primaryValue: number;
  primaryTarget: number;
}

function line(label: string, value: number, target: number): AchievementLine {
  return { label, value, target, met: value >= target };
}

function fromStats(condition: AchievementCondition, ctx: AchievementContext): AchievementLine[] {
  switch (condition.type) {
    case "workouts":
      return [line("Workouts", ctx.stats.totalWorkouts, condition.target)];
    case "pushups":
      return [line("Pushups", ctx.stats.totalPushups, condition.target)];
    case "pullups":
      return [line("Pullups", ctx.stats.totalPullups, condition.target)];
    case "gymDays":
      return [line("Gym days", ctx.stats.totalGymDays, condition.target)];
    case "streak":
      return [line("Best streak", ctx.stats.longestStreak, condition.target)];
    case "monthlyActive":
      return [line("Best month", ctx.stats.monthlyMaxActiveDays, condition.target)];
    case "rank":
      return [line("Assessment", ctx.rankIndex, condition.target)];
    case "tripleThreat":
      return [line("Triple-threat days", ctx.tripleThreatDates.length, 1)];
    case "perfectWeek":
      return [line("Consecutive days", ctx.stats.longestStreak, 7)];
    case "combo":
      return [
        line("Pushups", ctx.stats.totalPushups, condition.pushups),
        line("Pullups", ctx.stats.totalPullups, condition.pullups),
        line("Gym days", ctx.stats.totalGymDays, condition.gymDays),
      ];
  }
}

function percentForLines(lines: AchievementLine[]): number {
  if (lines.length === 0) return 0;
  const percentages = lines.map((l) =>
    l.target <= 0 ? 100 : clamp((l.value / l.target) * 100, 0, 100),
  );
  return Number(Math.min(...percentages).toFixed(1));
}

export function evaluateAchievement(
  def: AchievementDef,
  ctx: AchievementContext,
  unlockedAt: string | null = null,
): AchievementState {
  const lines = fromStats(def.condition, ctx);
  const computedUnlocked = lines.every((l) => l.met);
  const unlocked = Boolean(unlockedAt) || computedUnlocked;
  const first = lines[0] ?? { value: 0, target: 1 };
  return {
    def,
    unlocked,
    unlockedAt,
    percent: unlocked ? 100 : percentForLines(lines),
    lines,
    primaryValue: first.value,
    primaryTarget: first.target,
  };
}

export function evaluateAllAchievements(
  definitions: AchievementDef[],
  ctx: AchievementContext,
  unlockedMap: Map<string, string> = new Map(),
): AchievementState[] {
  return definitions.map((def) => evaluateAchievement(def, ctx, unlockedMap.get(def.id) ?? null));
}

export function getNewlyUnlocked(
  definitions: AchievementDef[],
  ctx: AchievementContext,
  alreadyUnlocked: Set<string>,
): AchievementDef[] {
  return definitions.filter((def) => {
    if (alreadyUnlocked.has(def.id)) return false;
    const lines = fromStats(def.condition, ctx);
    return lines.length > 0 && lines.every((l) => l.met);
  });
}

export function achievementConditionText(def: AchievementDef, revealed = false): string {
  if (def.secret && !revealed) return "CLASSIFIED";
  const condition = def.condition;
  switch (condition.type) {
    case "workouts":
      return `Complete ${formatNumber(condition.target)} workouts`;
    case "pushups":
      return `Reach ${formatNumber(condition.target)} total pushups`;
    case "pullups":
      return `Reach ${formatNumber(condition.target)} total pullups`;
    case "gymDays":
      return `Reach ${formatNumber(condition.target)} gym days`;
    case "streak":
      return `Reach a ${formatNumber(condition.target)}-day active streak`;
    case "monthlyActive":
      return `Log ${formatNumber(condition.target)} active days in one calendar month`;
    case "rank": {
      const stage = RANK_STAGES[condition.target];
      return stage ? `Reach ${stage.mainRank}-Rank ${stage.subrank}` : "Reach a classified rank";
    }
    case "tripleThreat":
      return "Log pushups, pullups and a gym workout on the same date";
    case "perfectWeek":
      return "Log activity on all 7 days of a week";
    case "combo":
      return `Reach ${formatNumber(condition.pushups)} pushups, ${formatNumber(
        condition.pullups,
      )} pullups and ${formatNumber(condition.gymDays)} gym days`;
  }
}

export function achievementProgressLabel(state: AchievementState): string {
  if (state.unlocked) return "UNLOCKED";
  if (state.def.secret) return "SEALED";
  if (state.def.condition.type === "rank") {
    return `${formatNumber(state.primaryValue)} / ${formatNumber(state.primaryTarget)} stages`;
  }
  return `${formatNumber(state.primaryValue)} / ${formatNumber(state.primaryTarget)}`;
}

export function achievementTotals(states: AchievementState[]): {
  unlocked: number;
  total: number;
  percent: number;
  byRarity: Record<string, { unlocked: number; total: number }>;
} {
  const byRarity: Record<string, { unlocked: number; total: number }> = {};
  let unlocked = 0;
  for (const state of states) {
    const bucket = (byRarity[state.def.rarity] ??= { unlocked: 0, total: 0 });
    bucket.total += 1;
    if (state.unlocked) {
      bucket.unlocked += 1;
      unlocked += 1;
    }
  }
  return {
    unlocked,
    total: states.length,
    percent: states.length === 0 ? 0 : Number(((unlocked / states.length) * 100).toFixed(1)),
    byRarity,
  };
}
