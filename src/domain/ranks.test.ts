import { describe, expect, it } from "vitest";
import { MAIN_RANKS, RANK_STAGES, UNMEASURABLE, getRankStage, rankName } from "./ranks";

describe("rank ladder", () => {
  it("contains exactly 24 stages across six main ranks", () => {
    expect(RANK_STAGES).toHaveLength(24);
    for (const rank of ["E", "D", "C", "B", "A", "S"] as const) {
      expect(RANK_STAGES.filter((s) => s.mainRank === rank)).toHaveLength(4);
    }
  });

  it("matches the specified subrank order", () => {
    expect(RANK_STAGES.map((s) => s.subrank)).toEqual([
      "Recruit",
      "Trainee",
      "Apprentice",
      "Soldier",
      "Fighter",
      "Warrior",
      "Veteran",
      "Elite",
      "Specialist",
      "Champion",
      "Knight",
      "Captain",
      "Guardian",
      "Paladin",
      "Commander",
      "General",
      "Marshal",
      "Overlord",
      "Conqueror",
      "Sovereign",
      "Grandmaster",
      "Emperor",
      "Monarch",
      "Apex Monarch",
    ]);
  });

  it("matches the exact thresholds", () => {
    expect([RANK_STAGES[0]!.pushups, RANK_STAGES[0]!.pullups, RANK_STAGES[0]!.gymDays]).toEqual([
      0, 0, 0,
    ]);
    expect([RANK_STAGES[8]!.pushups, RANK_STAGES[8]!.pullups, RANK_STAGES[8]!.gymDays]).toEqual([
      2500, 100, 80,
    ]);
    expect([RANK_STAGES[15]!.pushups, RANK_STAGES[15]!.pullups, RANK_STAGES[15]!.gymDays]).toEqual([
      20000, 550, 300,
    ]);
    expect([RANK_STAGES[23]!.pushups, RANK_STAGES[23]!.pullups, RANK_STAGES[23]!.gymDays]).toEqual([
      85000, 2600, 900,
    ]);
  });

  it("never decreases requirements between stages", () => {
    for (let i = 1; i < RANK_STAGES.length; i += 1) {
      expect(RANK_STAGES[i]!.pushups).toBeGreaterThanOrEqual(RANK_STAGES[i - 1]!.pushups);
      expect(RANK_STAGES[i]!.pullups).toBeGreaterThanOrEqual(RANK_STAGES[i - 1]!.pullups);
      expect(RANK_STAGES[i]!.gymDays).toBeGreaterThanOrEqual(RANK_STAGES[i - 1]!.gymDays);
    }
  });

  it("applies main rank colours", () => {
    expect(MAIN_RANKS.E.color).toBe("#9CA3AF");
    expect(MAIN_RANKS.D.color).toBe("#22C55E");
    expect(MAIN_RANKS.C.color).toBe("#38BDF8");
    expect(MAIN_RANKS.B.color).toBe("#C4B5FD");
    expect(MAIN_RANKS.A.color).toBe("#F97316");
    expect(MAIN_RANKS.S.color).toBe("#EAB308");
  });

  it("increases glow intensity across subranks", () => {
    for (const rank of ["E", "D", "C", "B", "A", "S"] as const) {
      const stages = RANK_STAGES.filter((s) => s.mainRank === rank);
      expect(stages[1]!.glow).toBeGreaterThan(stages[0]!.glow);
      expect(stages[3]!.glow).toBeGreaterThan(stages[2]!.glow);
    }
  });

  it("exposes the unmeasurable classification without a stage", () => {
    expect(UNMEASURABLE.message).toBe(
      "ERROR 000: Hunter capabilities exceed system measurement parameters.",
    );
    expect(UNMEASURABLE.color).toBe("#581C87");
    expect(rankName(getRankStage(23))).toBe("S-Rank Apex Monarch");
  });

  it("clamps out-of-range stage lookups", () => {
    expect(getRankStage(-5).index).toBe(0);
    expect(getRankStage(200).index).toBe(23);
  });
});
