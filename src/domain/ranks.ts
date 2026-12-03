export type MainRank = "E" | "D" | "C" | "B" | "A" | "S";

export interface MainRankMeta {
  key: MainRank;
  color: string;
  division: string;
  shortDivision: string;
  description: string;
}

export interface RankStage {
  /** 0-based position in the full ladder. */
  index: number;
  id: string;
  mainRank: MainRank;
  division: string;
  subrank: string;
  /** 1–4 within the main rank. */
  subdivision: number;
  pushups: number;
  pullups: number;
  gymDays: number;
  color: string;
  /** 0–1, rises across the four subranks. */
  glow: number;
}

export const MAIN_RANK_ORDER: MainRank[] = ["E", "D", "C", "B", "A", "S"];

export const MAIN_RANKS: Record<MainRank, MainRankMeta> = {
  E: {
    key: "E",
    color: "#9CA3AF",
    division: "Novice Division",
    shortDivision: "NOVICE",
    description: "The beginning of your journey.",
  },
  D: {
    key: "D",
    color: "#22C55E",
    division: "Fighter Division",
    shortDivision: "FIGHTER",
    description: "Building strength and discipline.",
  },
  C: {
    key: "C",
    color: "#38BDF8",
    division: "Knight Division",
    shortDivision: "KNIGHT",
    description: "A well-developed and capable athlete.",
  },
  B: {
    key: "B",
    color: "#C4B5FD",
    division: "Commander Division",
    shortDivision: "COMMANDER",
    description: "Advanced strength, endurance and consistency.",
  },
  A: {
    key: "A",
    color: "#F97316",
    division: "Overlord Division",
    shortDivision: "OVERLORD",
    description: "Exceptional athletic performance.",
  },
  S: {
    key: "S",
    color: "#EAB308",
    division: "Monarch Division",
    shortDivision: "MONARCH",
    description: "The absolute pinnacle of fitness progression.",
  },
};

interface StageSeed {
  mainRank: MainRank;
  subrank: string;
  pushups: number;
  pullups: number;
  gymDays: number;
}

const SEEDS: StageSeed[] = [
  { mainRank: "E", subrank: "Recruit", pushups: 0, pullups: 0, gymDays: 0 },
  { mainRank: "E", subrank: "Trainee", pushups: 50, pullups: 5, gymDays: 3 },
  { mainRank: "E", subrank: "Apprentice", pushups: 150, pullups: 10, gymDays: 7 },
  { mainRank: "E", subrank: "Soldier", pushups: 300, pullups: 20, gymDays: 14 },
  { mainRank: "D", subrank: "Fighter", pushups: 500, pullups: 30, gymDays: 21 },
  { mainRank: "D", subrank: "Warrior", pushups: 800, pullups: 45, gymDays: 30 },
  { mainRank: "D", subrank: "Veteran", pushups: 1200, pullups: 60, gymDays: 45 },
  { mainRank: "D", subrank: "Elite", pushups: 1800, pullups: 80, gymDays: 60 },
  { mainRank: "C", subrank: "Specialist", pushups: 2500, pullups: 100, gymDays: 80 },
  { mainRank: "C", subrank: "Champion", pushups: 3500, pullups: 130, gymDays: 100 },
  { mainRank: "C", subrank: "Knight", pushups: 5000, pullups: 170, gymDays: 125 },
  { mainRank: "C", subrank: "Captain", pushups: 7000, pullups: 220, gymDays: 150 },
  { mainRank: "B", subrank: "Guardian", pushups: 9500, pullups: 280, gymDays: 180 },
  { mainRank: "B", subrank: "Paladin", pushups: 12500, pullups: 350, gymDays: 220 },
  { mainRank: "B", subrank: "Commander", pushups: 16000, pullups: 450, gymDays: 260 },
  { mainRank: "B", subrank: "General", pushups: 20000, pullups: 550, gymDays: 300 },
  { mainRank: "A", subrank: "Marshal", pushups: 25000, pullups: 700, gymDays: 350 },
  { mainRank: "A", subrank: "Overlord", pushups: 30000, pullups: 850, gymDays: 400 },
  { mainRank: "A", subrank: "Conqueror", pushups: 36000, pullups: 1000, gymDays: 450 },
  { mainRank: "A", subrank: "Sovereign", pushups: 43000, pullups: 1200, gymDays: 500 },
  { mainRank: "S", subrank: "Grandmaster", pushups: 50000, pullups: 1500, gymDays: 600 },
  { mainRank: "S", subrank: "Emperor", pushups: 60000, pullups: 1800, gymDays: 700 },
  { mainRank: "S", subrank: "Monarch", pushups: 72000, pullups: 2200, gymDays: 800 },
  { mainRank: "S", subrank: "Apex Monarch", pushups: 85000, pullups: 2600, gymDays: 900 },
];

export const RANK_STAGES: RankStage[] = SEEDS.map((seed, index, all) => {
  const meta = MAIN_RANKS[seed.mainRank];
  const divisionPosition = all.filter((s) => s.mainRank === seed.mainRank).findIndex((s) => s === seed);
  return {
    index,
    id: `${seed.mainRank.toLowerCase()}-${seed.subrank.toLowerCase().replace(/\s+/g, "-")}`,
    mainRank: seed.mainRank,
    division: meta.division,
    subrank: seed.subrank,
    subdivision: divisionPosition + 1,
    pushups: seed.pushups,
    pullups: seed.pullups,
    gymDays: seed.gymDays,
    color: meta.color,
    glow: 0.22 + divisionPosition * 0.16,
  };
});

export const MAX_STAGE_INDEX = RANK_STAGES.length - 1;

export const UNMEASURABLE = {
  key: "???" as const,
  label: "???",
  title: "THE UNMEASURABLE",
  division: "UNMEASURABLE",
  color: "#581C87",
  accent: "#A855F7",
  message: "ERROR 000: Hunter capabilities exceed system measurement parameters.",
  detail: "Physical capabilities exceed the system's measurable limits.",
  classification: "Beyond S-Rank",
  subdivisions: "None",
  progression: "None",
  status: "Unable to determine",
} as const;

export function getRankStage(index: number): RankStage {
  const safe = Math.max(0, Math.min(MAX_STAGE_INDEX, Math.floor(index)));
  return RANK_STAGES[safe]!;
}

export function rankName(stage: RankStage): string {
  return `${stage.mainRank}-Rank ${stage.subrank}`;
}

export function rankShort(stage: RankStage): string {
  return `${stage.mainRank}-${stage.subrank}`;
}

export function stageIdToIndex(id: string): number {
  return RANK_STAGES.findIndex((stage) => stage.id === id);
}
