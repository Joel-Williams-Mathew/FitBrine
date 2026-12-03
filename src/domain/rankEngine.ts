import { getRankStage, MAX_STAGE_INDEX, RANK_STAGES, type RankStage } from "./ranks";

export interface RankInput {
  totalPushups: number;
  totalPullups: number;
  totalGymDays: number;
}

export type RankMetricKey = "pushups" | "pullups" | "gymDays";

export interface RankMetricProgress {
  key: RankMetricKey;
  label: string;
  shortLabel: string;
  value: number;
  target: number;
  remaining: number;
  percent: number;
  met: boolean;
}

export interface RankProgress {
  currentStage: RankStage;
  currentIndex: number;
  nextStage: RankStage | null;
  metrics: RankMetricProgress[];
  /** Gated readiness: the weakest of the three requirements (100 = promotion ready). */
  readiness: number;
  isMax: boolean;
  isUnmeasurable: false;
}

const METRIC_CONFIG: Array<{
  key: RankMetricKey;
  label: string;
  shortLabel: string;
  fromStage: (stage: RankStage) => number;
  fromStats: (stats: RankInput) => number;
}> = [
  {
    key: "pushups",
    label: "Pushups",
    shortLabel: "PUSH",
    fromStage: (s) => s.pushups,
    fromStats: (s) => s.totalPushups,
  },
  {
    key: "pullups",
    label: "Pullups",
    shortLabel: "PULL",
    fromStage: (s) => s.pullups,
    fromStats: (s) => s.totalPullups,
  },
  {
    key: "gymDays",
    label: "Gym days",
    shortLabel: "GYM",
    fromStage: (s) => s.gymDays,
    fromStats: (s) => s.totalGymDays,
  },
];

/**
 * The highest stage whose pushup, pullup AND gym-day requirements are all met.
 * Thresholds are cumulative. A user cannot skip a stage by over-performing one metric.
 */
export function calculateRankIndex(stats: RankInput): number {
  let achieved = 0;
  for (const stage of RANK_STAGES) {
    if (
      stats.totalPushups >= stage.pushups &&
      stats.totalPullups >= stage.pullups &&
      stats.totalGymDays >= stage.gymDays
    ) {
      achieved = stage.index;
    }
  }
  return achieved;
}

export function calculateRank(stats: RankInput): RankStage {
  return getRankStage(calculateRankIndex(stats));
}

export function getRankProgress(stats: RankInput): RankProgress {
  const currentIndex = calculateRankIndex(stats);
  const currentStage = getRankStage(currentIndex);
  const isMax = currentIndex >= MAX_STAGE_INDEX;
  const nextStage = isMax ? null : getRankStage(currentIndex + 1);

  const metrics: RankMetricProgress[] = METRIC_CONFIG.map((metric) => {
    const value = Math.max(0, metric.fromStats(stats));
    // At the top of the ladder every bar is complete.
    const target = nextStage ? metric.fromStage(nextStage) : value;
    const remaining = Math.max(0, target - value);
    const percent = target <= 0 ? 100 : Math.min(100, (value / target) * 100);
    return {
      key: metric.key,
      label: metric.label,
      shortLabel: metric.shortLabel,
      value,
      target,
      remaining,
      percent: Number(percent.toFixed(2)),
      met: remaining === 0,
    };
  });

  return {
    currentStage,
    currentIndex,
    nextStage,
    metrics,
    readiness: Number(Math.min(...metrics.map((m) => m.percent)).toFixed(2)),
    isMax,
    isUnmeasurable: false,
  };
}

export interface RankRequirement {
  key: RankMetricKey;
  label: string;
  value: number;
}

export function requirementsFor(stage: RankStage): RankRequirement[] {
  return METRIC_CONFIG.map((metric) => ({
    key: metric.key,
    label: metric.label,
    value: metric.fromStage(stage),
  }));
}

export function previousStage(index: number): RankStage | null {
  return index > 0 ? getRankStage(index - 1) : null;
}
