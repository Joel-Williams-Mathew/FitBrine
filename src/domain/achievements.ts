export type AchievementCategory =
  | "awakening"
  | "strength"
  | "consistency"
  | "gym"
  | "rank"
  | "special";

export type AchievementRarity =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "secret";

export type AchievementCondition =
  | {
      type: "workouts" | "pushups" | "pullups" | "gymDays" | "streak" | "monthlyActive";
      target: number;
    }
  | { type: "rank"; target: number }
  | { type: "tripleThreat" }
  | { type: "perfectWeek" }
  | {
      type: "combo";
      pushups: number;
      pullups: number;
      gymDays: number;
    };

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  flavor: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  condition: AchievementCondition;
  secret?: boolean;
}

export interface AchievementCategoryMeta {
  key: AchievementCategory;
  label: string;
  short: string;
  description: string;
}

export const ACHIEVEMENT_CATEGORIES: AchievementCategoryMeta[] = [
  {
    key: "awakening",
    label: "Awakening",
    short: "AWAKEN",
    description: "The first steps taken by a new Hunter.",
  },
  {
    key: "strength",
    label: "Strength",
    short: "STRENGTH",
    description: "Raw output, built rep by rep.",
  },
  {
    key: "consistency",
    label: "Consistency",
    short: "DISCIPLINE",
    description: "Discipline is the true stat.",
  },
  {
    key: "gym",
    label: "Gym",
    short: "GYM",
    description: "Days under the iron, never wasted.",
  },
  {
    key: "rank",
    label: "Hunter Rank",
    short: "RANK",
    description: "Milestones in the official assessment.",
  },
  {
    key: "special",
    label: "Special",
    short: "SPECIAL",
    description: "Rare records outside the ordinary path.",
  },
];

export interface RarityMeta {
  key: AchievementRarity;
  label: string;
  color: string;
  glow: string;
  order: number;
}

export const RARITIES: Record<AchievementRarity, RarityMeta> = {
  common: {
    key: "common",
    label: "Common",
    color: "#9CA3AF",
    glow: "0 0 22px -8px rgba(156,163,175,0.55)",
    order: 0,
  },
  uncommon: {
    key: "uncommon",
    label: "Uncommon",
    color: "#22C55E",
    glow: "0 0 24px -6px rgba(34,197,94,0.55)",
    order: 1,
  },
  rare: {
    key: "rare",
    label: "Rare",
    color: "#38BDF8",
    glow: "0 0 26px -4px rgba(56,189,248,0.65)",
    order: 2,
  },
  epic: {
    key: "epic",
    label: "Epic",
    color: "#7C3AED",
    glow: "0 0 30px -4px rgba(124,58,237,0.7)",
    order: 3,
  },
  legendary: {
    key: "legendary",
    label: "Legendary",
    color: "#F97316",
    glow: "0 0 32px -2px rgba(249,115,22,0.65)",
    order: 4,
  },
  mythic: {
    key: "mythic",
    label: "Mythic",
    color: "#EAB308",
    glow: "0 0 36px 0 rgba(234,179,8,0.55)",
    order: 5,
  },
  secret: {
    key: "secret",
    label: "Secret",
    color: "#581C87",
    glow: "0 0 40px 2px rgba(88,28,135,0.8)",
    order: 6,
  },
};

export const RARITY_ORDER: AchievementRarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
  "secret",
];

const def = (achievement: AchievementDef): AchievementDef => achievement;

/**
 * First release collection: 31 visible records + 1 sealed record.
 * Add entries here to expand the System without touching app logic.
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  // ── AWAKENING ─────────────────────────────────────────────────────────────
  def({
    id: "first-awakening",
    name: "First Awakening",
    description: "Log your first workout.",
    flavor: "Every legend begins with a single rep.",
    category: "awakening",
    rarity: "common",
    icon: "sparkles",
    condition: { type: "workouts", target: 1 },
  }),
  def({
    id: "journey-begins",
    name: "The Journey Begins",
    description: "Complete 5 workouts.",
    flavor: "The path reveals itself to those who move.",
    category: "awakening",
    rarity: "common",
    icon: "footprints",
    condition: { type: "workouts", target: 5 },
  }),
  def({
    id: "no-turning-back",
    name: "No Turning Back",
    description: "Complete 50 workouts.",
    flavor: "The gate behind you has sealed.",
    category: "awakening",
    rarity: "rare",
    icon: "flame",
    condition: { type: "workouts", target: 50 },
  }),

  // ── STRENGTH · PUSHUPS ────────────────────────────────────────────────────
  def({
    id: "iron-will",
    name: "Iron Will",
    description: "Reach 100 total pushups.",
    flavor: "Your strength continues to grow, Hunter.",
    category: "strength",
    rarity: "common",
    icon: "shield",
    condition: { type: "pushups", target: 100 },
  }),
  def({
    id: "steel-arms",
    name: "Steel Arms",
    description: "Reach 500 total pushups.",
    flavor: "The ground remembers every rep.",
    category: "strength",
    rarity: "uncommon",
    icon: "swords",
    condition: { type: "pushups", target: 500 },
  }),
  def({
    id: "unbreakable",
    name: "Unbreakable",
    description: "Reach 1,000 total pushups.",
    flavor: "Pressure does not break what it cannot bend.",
    category: "strength",
    rarity: "rare",
    icon: "gem",
    condition: { type: "pushups", target: 1000 },
  }),
  def({
    id: "human-weapon",
    name: "Human Weapon",
    description: "Reach 5,000 total pushups.",
    flavor: "Your body has become the weapon.",
    category: "strength",
    rarity: "epic",
    icon: "zap",
    condition: { type: "pushups", target: 5000 },
  }),
  def({
    id: "limit-breaker",
    name: "Limit Breaker",
    description: "Reach 10,000 total pushups.",
    flavor: "The System has recalibrated your limits.",
    category: "strength",
    rarity: "legendary",
    icon: "arrow-up",
    condition: { type: "pushups", target: 10000 },
  }),

  // ── STRENGTH · PULLUPS ────────────────────────────────────────────────────
  def({
    id: "first-ascent",
    name: "First Ascent",
    description: "Reach 10 total pullups.",
    flavor: "Gravity is only a suggestion.",
    category: "strength",
    rarity: "common",
    icon: "trending-up",
    condition: { type: "pullups", target: 10 },
  }),
  def({
    id: "grip-of-steel",
    name: "Grip of Steel",
    description: "Reach 50 total pullups.",
    flavor: "What you hold, you do not release.",
    category: "strength",
    rarity: "uncommon",
    icon: "anchor",
    condition: { type: "pullups", target: 50 },
  }),
  def({
    id: "sky-reacher",
    name: "Sky Reacher",
    description: "Reach 100 total pullups.",
    flavor: "The bar is a horizon you keep crossing.",
    category: "strength",
    rarity: "rare",
    icon: "mountain",
    condition: { type: "pullups", target: 100 },
  }),
  def({
    id: "iron-grip",
    name: "Iron Grip",
    description: "Reach 500 total pullups.",
    flavor: "Steel bends before your hands do.",
    category: "strength",
    rarity: "epic",
    icon: "hand",
    condition: { type: "pullups", target: 500 },
  }),

  // ── CONSISTENCY ───────────────────────────────────────────────────────────
  def({
    id: "three-day-awakening",
    name: "Three-Day Awakening",
    description: "Reach a 3-day active streak.",
    flavor: "The System detects a pulse of discipline.",
    category: "consistency",
    rarity: "common",
    icon: "flame",
    condition: { type: "streak", target: 3 },
  }),
  def({
    id: "seven-day-resolve",
    name: "Seven-Day Resolve",
    description: "Reach a 7-day active streak.",
    flavor: "A week is no longer an accident.",
    category: "consistency",
    rarity: "uncommon",
    icon: "calendar-check",
    condition: { type: "streak", target: 7 },
  }),
  def({
    id: "iron-discipline",
    name: "Iron Discipline",
    description: "Reach a 14-day active streak.",
    flavor: "Discipline has become your second nature.",
    category: "consistency",
    rarity: "rare",
    icon: "medal",
    condition: { type: "streak", target: 14 },
  }),
  def({
    id: "relentless-hunter",
    name: "Relentless Hunter",
    description: "Reach a 30-day active streak.",
    flavor: "The System cannot find a gap in your resolve.",
    category: "consistency",
    rarity: "epic",
    icon: "infinity",
    condition: { type: "streak", target: 30 },
  }),
  def({
    id: "monthly-warrior",
    name: "Monthly Warrior",
    description: "Log 20 active days in one calendar month.",
    flavor: "A month of proof, not promises.",
    category: "consistency",
    rarity: "rare",
    icon: "calendar",
    condition: { type: "monthlyActive", target: 20 },
  }),

  // ── GYM ───────────────────────────────────────────────────────────────────
  def({
    id: "first-visit",
    name: "First Visit",
    description: "Log your first gym day.",
    flavor: "The dungeon doors open.",
    category: "gym",
    rarity: "common",
    icon: "dumbbell",
    condition: { type: "gymDays", target: 1 },
  }),
  def({
    id: "regular-hunter",
    name: "Regular Hunter",
    description: "Reach 10 gym days.",
    flavor: "Your presence is becoming expected.",
    category: "gym",
    rarity: "uncommon",
    icon: "dumbbell",
    condition: { type: "gymDays", target: 10 },
  }),
  def({
    id: "dedicated-warrior",
    name: "Dedicated Warrior",
    description: "Reach 30 gym days.",
    flavor: "Commitment has hardened into routine.",
    category: "gym",
    rarity: "rare",
    icon: "shield",
    condition: { type: "gymDays", target: 30 },
  }),
  def({
    id: "gym-veteran",
    name: "Gym Veteran",
    description: "Reach 50 gym days.",
    flavor: "You know the weight of every hour here.",
    category: "gym",
    rarity: "epic",
    icon: "medal",
    condition: { type: "gymDays", target: 50 },
  }),
  def({
    id: "fitness-addict",
    name: "Fitness Addict",
    description: "Reach 100 gym days.",
    flavor: "The System classifies this as devotion.",
    category: "gym",
    rarity: "legendary",
    icon: "activity",
    condition: { type: "gymDays", target: 100 },
  }),

  // ── RANK ──────────────────────────────────────────────────────────────────
  def({
    id: "novice-awakening",
    name: "Novice Awakening",
    description: "Reach E-Rank Trainee.",
    flavor: "The System acknowledges you.",
    category: "rank",
    rarity: "common",
    icon: "star",
    condition: { type: "rank", target: 1 },
  }),
  def({
    id: "fighters-spirit",
    name: "Fighter's Spirit",
    description: "Reach D-Rank Fighter.",
    flavor: "Novice chains have been broken.",
    category: "rank",
    rarity: "uncommon",
    icon: "swords",
    condition: { type: "rank", target: 4 },
  }),
  def({
    id: "knights-resolve",
    name: "Knight's Resolve",
    description: "Reach C-Rank Specialist.",
    flavor: "A capable Hunter stands before the gate.",
    category: "rank",
    rarity: "rare",
    icon: "shield",
    condition: { type: "rank", target: 8 },
  }),
  def({
    id: "commanding-presence",
    name: "Commanding Presence",
    description: "Reach B-Rank Guardian.",
    flavor: "Others begin to measure themselves against you.",
    category: "rank",
    rarity: "epic",
    icon: "crown",
    condition: { type: "rank", target: 12 },
  }),
  def({
    id: "overlords-arrival",
    name: "Overlord's Arrival",
    description: "Reach A-Rank Marshal.",
    flavor: "The air changes when you enter.",
    category: "rank",
    rarity: "legendary",
    icon: "trophy",
    condition: { type: "rank", target: 16 },
  }),
  def({
    id: "monarchs-path",
    name: "Monarch's Path",
    description: "Reach S-Rank Grandmaster.",
    flavor: "The throne recognizes its own.",
    category: "rank",
    rarity: "mythic",
    icon: "crown",
    condition: { type: "rank", target: 20 },
  }),

  // ── SPECIAL ───────────────────────────────────────────────────────────────
  def({
    id: "triple-threat",
    name: "Triple Threat",
    description: "Log pushups, pullups and a gym workout on the same date.",
    flavor: "A complete assault on your former self.",
    category: "special",
    rarity: "rare",
    icon: "layers",
    condition: { type: "tripleThreat" },
  }),
  def({
    id: "perfect-week",
    name: "The Perfect Week",
    description: "Log activity on all 7 days of a week.",
    flavor: "Seven days. Zero gaps. The System noticed.",
    category: "special",
    rarity: "epic",
    icon: "calendar-check",
    condition: { type: "perfectWeek" },
  }),
  def({
    id: "system-never-sleeps",
    name: "The System Never Sleeps",
    description: "Complete 100 workouts.",
    flavor: "Neither, apparently, do you.",
    category: "special",
    rarity: "legendary",
    icon: "bolt",
    condition: { type: "workouts", target: 100 },
  }),

  // ── SEALED ────────────────────────────────────────────────────────────────
  def({
    id: "hidden-potential",
    name: "Hidden Potential",
    description: "A record sealed by the System.",
    flavor: "Some thresholds are not meant to be seen.",
    category: "special",
    rarity: "secret",
    icon: "eye",
    secret: true,
    condition: { type: "combo", pushups: 25000, pullups: 1000, gymDays: 250 },
  }),
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export const VISIBLE_ACHIEVEMENT_COUNT = ACHIEVEMENTS.filter((a) => !a.secret).length;

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENT_MAP.get(id);
}

export function achievementsByCategory(category: AchievementCategory): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => a.category === category);
}

export function rarityRank(rarity: AchievementRarity): number {
  return RARITIES[rarity].order;
}
