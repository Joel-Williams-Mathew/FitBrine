import { describe, expect, it } from "vitest";
import {
  leaderboardValue,
  normaliseLeaderboard,
  sortLeaderboard,
  type LeaderboardEntry,
} from "./leaderboard";

function entry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
  return {
    username: "Hunter_One",
    avatarUrl: null,
    stageIndex: 5,
    xp: 1000,
    pushups: 5000,
    pullups: 200,
    gymDays: 100,
    activeDays: 120,
    currentStreak: 4,
    longestStreak: 20,
    workouts: 180,
    achievements: 10,
    ...overrides,
  };
}

describe("leaderboardValue", () => {
  it("maps each board metric to its stored field", () => {
    const row = entry();
    expect(leaderboardValue(row, "rank")).toBe(5);
    expect(leaderboardValue(row, "xp")).toBe(1000);
    expect(leaderboardValue(row, "pushups")).toBe(5000);
    expect(leaderboardValue(row, "pullups")).toBe(200);
    expect(leaderboardValue(row, "gym")).toBe(100);
    expect(leaderboardValue(row, "streak")).toBe(4);
  });
});

describe("sortLeaderboard", () => {
  it("orders the default board by rank, then XP", () => {
    const sorted = sortLeaderboard(
      [
        entry({ username: "C", stageIndex: 4, xp: 9000 }),
        entry({ username: "A", stageIndex: 8, xp: 1000 }),
        entry({ username: "B", stageIndex: 8, xp: 2000 }),
      ],
      "rank",
    );
    expect(sorted.map((row) => row.username)).toEqual(["B", "A", "C"]);
  });

  it("orders by the selected metric and falls back to rank on ties", () => {
    const sorted = sortLeaderboard(
      [
        entry({ username: "High", pushups: 900, stageIndex: 2 }),
        entry({ username: "TieHighRank", pushups: 900, stageIndex: 7 }),
        entry({ username: "Low", pushups: 100, stageIndex: 9 }),
      ],
      "pushups",
    );
    expect(sorted.map((row) => row.username)).toEqual(["TieHighRank", "High", "Low"]);
  });

  it("does not mutate the source array", () => {
    const source = [entry({ username: "B", xp: 10 }), entry({ username: "A", xp: 20 })];
    const copy = [...source];
    sortLeaderboard(source, "xp");
    expect(source).toEqual(copy);
  });
});

describe("normaliseLeaderboard", () => {
  it("parses the JSON payload and clamps rank stages", () => {
    const parsed = normaliseLeaderboard([
      { username: " Kael ", avatarUrl: "https://x/y.png", stageIndex: 13, xp: 12000, pushups: 1 },
      { username: "Broken", stageIndex: 999 },
      null,
      { username: "   " },
    ]);

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      username: "Kael",
      avatarUrl: "https://x/y.png",
      stageIndex: 13,
      xp: 12000,
      pushups: 1,
      pullups: 0,
    });
    expect(parsed[1].stageIndex).toBe(23);
  });

  it("rejects non-array payloads", () => {
    expect(normaliseLeaderboard(null)).toEqual([]);
    expect(normaliseLeaderboard({ hunters: 2 })).toEqual([]);
  });
});
