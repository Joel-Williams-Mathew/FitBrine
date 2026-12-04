import type { AchievementRarity } from "./achievements";
import type { ActivityType, XpRecord } from "./types";

/**
 * Cosmetic account progression — deliberately separate from Hunter Rank.
 * These values are configuration, not lore. Tune them freely.
 * Rank is never calculated from XP.
 */
export const XP_CONFIG = {
  workout: {
    pushups: 10,
    pullups: 12,
    gym: 30,
    run: 25,
    walk: 15,
  } satisfies Record<ActivityType, number>,
  achievement: {
    common: 50,
    uncommon: 75,
    rare: 100,
    epic: 150,
    legendary: 250,
    mythic: 400,
    secret: 500,
  } satisfies Record<AchievementRarity, number>,
  promotion: 120,
  level: {
    base: 500,
    growth: 1.18,
    maxLevel: 100,
  },
} as const;

export function xpForWorkout(activityType: ActivityType): number {
  return XP_CONFIG.workout[activityType];
}

export function xpForAchievement(rarity: AchievementRarity): number {
  return XP_CONFIG.achievement[rarity];
}

export function totalXp(records: XpRecord[]): number {
  return records.reduce((sum, record) => sum + record.amount, 0);
}

export function xpRequiredForLevel(level: number): number {
  const normalized = Math.max(1, level - 1);
  return Math.round(XP_CONFIG.level.base * Math.pow(XP_CONFIG.level.growth, normalized));
}

export interface AccountLevel {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  percent: number;
}

export function accountLevel(records: XpRecord[]): AccountLevel {
  const xp = totalXp(records);
  let level = 1;
  let remaining = xp;

  while (level < XP_CONFIG.level.maxLevel) {
    const required = xpRequiredForLevel(level);
    if (remaining < required) break;
    remaining -= required;
    level += 1;
  }

  const nextRequirement =
    level >= XP_CONFIG.level.maxLevel ? 0 : xpRequiredForLevel(level);

  return {
    level,
    totalXp: xp,
    xpIntoLevel: remaining,
    xpForNextLevel: nextRequirement,
    percent:
      nextRequirement === 0
        ? 100
        : Number(Math.min(100, (remaining / nextRequirement) * 100).toFixed(1)),
  };
}

export function makeXpRecord(
  userId: string,
  amount: number,
  reason: string,
  id: string,
  createdAt: string,
): XpRecord {
  return { id, userId, amount, reason, createdAt };
}
