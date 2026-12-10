import { describe, expect, it } from "vitest";
import { addDaysKey, weekStartKey } from "@/lib/dates";
import { computeStats } from "./stats";
import { DEFAULT_WEEKLY_TARGETS } from "./weekly";
import type { ActivityType, Workout } from "./types";
import {
  answerLocally,
  buildCoachContext,
  buildCoachPayload,
  buildCoachSystemPrompt,
  buildWeekSummary,
  compareWeeks,
  detectIntent,
} from "./coach";

let sequence = 0;

function workout(
  activityType: ActivityType,
  workoutDate: string,
  overrides: Partial<Workout> = {},
): Workout {
  sequence += 1;
  return {
    id: `w-${sequence}`,
    userId: "user-secret-id",
    activityType,
    exerciseName: "Bench Press",
    repetitions: 0,
    distanceKm: 0,
    steps: 0,
    durationMinutes: 0,
    workoutDate,
    notes: "private note text",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const TODAY = "2026-12-16";
const CURRENT_START = weekStartKey(TODAY);
const LAST_START = addDaysKey(CURRENT_START, -7);
const PREVIOUS_START = addDaysKey(CURRENT_START, -14);

function sampleWorkouts(): Workout[] {
  return [
    // Previous week
    workout("pushups", PREVIOUS_START, { repetitions: 30 }),
    workout("gym", addDaysKey(PREVIOUS_START, 1)),
    workout("gym", addDaysKey(PREVIOUS_START, 2)),
    // Last week
    workout("pushups", LAST_START, { repetitions: 50 }),
    workout("gym", addDaysKey(LAST_START, 1)),
    workout("run", addDaysKey(LAST_START, 2), { distanceKm: 5, steps: 6000 }),
    workout("pullups", addDaysKey(LAST_START, 3), { repetitions: 20 }),
    // Current week
    workout("pushups", CURRENT_START, { repetitions: 100 }),
    workout("gym", addDaysKey(CURRENT_START, 1)),
  ];
}

const TARGETS = { ...DEFAULT_WEEKLY_TARGETS, pushups: 100, gym: 3 };

describe("week summary", () => {
  it("aggregates a single Monday–Sunday week", () => {
    const summary = buildWeekSummary(sampleWorkouts(), TARGETS, LAST_START, TODAY);

    expect(summary.activeDays).toBe(4);
    expect(summary.sessions).toBe(4);
    expect(summary.pushups).toBe(50);
    expect(summary.pullups).toBe(20);
    expect(summary.gymDays).toBe(1);
    expect(summary.runKm).toBe(5);
    expect(summary.distanceKm).toBe(5);
    expect(summary.load).toBe(165); // 50 + 35 + 50 + 30
    expect(summary.bestDay).not.toBeNull();
  });

  it("resolves active weekly targets for the week", () => {
    const summary = buildWeekSummary(sampleWorkouts(), TARGETS, LAST_START, TODAY);
    const pushups = summary.targets.find((target) => target.key === "pushups");
    const gym = summary.targets.find((target) => target.key === "gym");

    expect(pushups).toMatchObject({ value: 50, target: 100, remaining: 50, met: false });
    expect(gym).toMatchObject({ value: 1, target: 3, remaining: 2, met: false });
  });

  it("ignores future days in the current week", () => {
    const future = addDaysKey(CURRENT_START, 6);
    const workouts = [...sampleWorkouts(), workout("pushups", future, { repetitions: 999 })];
    const summary = buildWeekSummary(workouts, TARGETS, CURRENT_START, TODAY);

    expect(summary.pushups).toBe(100);
  });
});

describe("week comparison", () => {
  it("reports deltas and percentage change", () => {
    const current = buildWeekSummary(sampleWorkouts(), TARGETS, CURRENT_START, TODAY);
    const previous = buildWeekSummary(sampleWorkouts(), TARGETS, LAST_START, TODAY);
    const deltas = compareWeeks(current, previous);

    const pushups = deltas.find((delta) => delta.key === "pushups")!;
    expect(pushups.current).toBe(100);
    expect(pushups.previous).toBe(50);
    expect(pushups.delta).toBe(50);
    expect(pushups.percent).toBe(100);
    expect(pushups.direction).toBe("up");

    const gym = deltas.find((delta) => delta.key === "gymDays")!;
    expect(gym.delta).toBe(0);
    expect(gym.direction).toBe("flat");
  });
});

describe("intent detection", () => {
  it("routes natural questions to the right intent", () => {
    expect(detectIntent("Analyze last week")).toBe("lastWeek");
    expect(detectIntent("How did I do last week?")).toBe("lastWeek");
    expect(detectIntent("Analyze this week")).toBe("currentWeek");
    expect(detectIntent("How is my rank trending?")).toBe("rank");
    expect(detectIntent("When is my next promotion?")).toBe("rank");
    expect(detectIntent("What should I train today?")).toBe("advice");
    expect(detectIntent("Am I overtraining?")).toBe("load");
    expect(detectIntent("Weekly target odds")).toBe("targets");
    expect(detectIntent("Show my streak")).toBe("streak");
    expect(detectIntent("Any unusual entries?")).toBe("anomaly");
    expect(detectIntent("Give me an overview")).toBe("progress");
    expect(detectIntent("What can you do?")).toBe("help");
    expect(detectIntent("hello there")).toBe("unknown");
  });
});

describe("local answers", () => {
  const context = buildCoachContext(sampleWorkouts(), computeStats(sampleWorkouts()), TARGETS, TODAY);

  it("answers a last-week analysis with real figures", () => {
    const answer = answerLocally("Analyze last week", context);
    expect(answer.intent).toBe("lastWeek");
    expect(answer.text).toContain("Last week");
    expect(answer.text).toContain("Pushups 50");
    expect(answer.text).toContain("4 active days");
    expect(answer.text).toContain("Vs the previous week");
  });

  it("answers this-week and rank questions", () => {
    expect(answerLocally("this week", context).text).toContain("This week so far");

    const rank = answerLocally("How is my rank trending?", context);
    expect(rank.intent).toBe("rank");
    expect(rank.text).toContain("Current classification");
    expect(rank.text).toContain("Pushups");
  });

  it("answers load, targets, streak and anomaly questions", () => {
    expect(answerLocally("Am I overtraining?", context).text).toContain("Load balance");

    const targets = answerLocally("weekly target odds", context);
    expect(targets.text).toContain("Weekly target odds");
    expect(targets.text).toContain("Pushups");

    expect(answerLocally("show my streak", context).text).toContain("Current streak");
    expect(answerLocally("any unusual entries", context).text).toContain("Anomaly watch");
  });

  it("gives actionable guidance", () => {
    const advice = answerLocally("What should I train today?", context);
    expect(advice.intent).toBe("advice");
    expect(advice.text).toContain("Recommended focus");
    expect(advice.text).toContain("Consistency");
  });

  it("falls back gracefully for unknown questions and empty data", () => {
    const unknown = answerLocally("hello there", context);
    expect(unknown.intent).toBe("unknown");
    expect(unknown.needsAi).toBe(true);
    expect(unknown.text).toContain("couldn't reach a live model");

    const empty = buildCoachContext([], computeStats([]), DEFAULT_WEEKLY_TARGETS, TODAY);
    expect(answerLocally("analyze last week", empty).text).toContain("no recorded sessions");
    expect(answerLocally("weekly target odds", empty).text).toContain("no active weekly targets");
  });

  it("is deterministic", () => {
    expect(answerLocally("analyze last week", context).text).toBe(
      answerLocally("analyze last week", context).text,
    );
  });
});

describe("redacted AI payload", () => {
  it("contains aggregates but never notes, ids or names", () => {
    const context = buildCoachContext(sampleWorkouts(), computeStats(sampleWorkouts()), TARGETS, TODAY);
    const serialized = JSON.stringify(buildCoachPayload(context));

    expect(serialized).not.toContain("private note text");
    expect(serialized).not.toContain("user-secret-id");
    expect(serialized).not.toContain("Bench Press");
    expect(serialized).not.toContain("w-1");

    const payload = buildCoachPayload(context);
    expect(payload.totals.pushups).toBe(180);
    expect(payload.lastWeek.pushups).toBe(50);
    expect(payload.rank.metrics).toHaveLength(3);
  });
});

describe("training programming", () => {
  const context = buildCoachContext([], computeStats([]), DEFAULT_WEEKLY_TARGETS, TODAY);

  it("routes push, pull and leg questions to the programming intent", () => {
    expect(
      detectIntent(
        "i have developed chest muscles so what all workouts should i include in push day",
      ),
    ).toBe("programming");
    expect(detectIntent("design a pull day")).toBe("programming");
    expect(detectIntent("what should i do on leg day")).toBe("programming");
    expect(detectIntent("what will i do for my chest day")).toBe("programming");
    expect(detectIntent("give me an arm day")).toBe("programming");
  });

  it("answers a push-day question with a concrete template", () => {
    const answer = answerLocally(
      "i have developed chest muscles so what all workouts should i include in push day",
      context,
    );
    expect(answer.intent).toBe("programming");
    expect(answer.text).toContain("Push-day template");
    expect(answer.text).toContain("Barbell bench press");
    expect(answer.text).toContain("Overhead triceps extension");
    expect(answer.text).toContain("not medical advice");
    expect(answer.needsAi).toBeUndefined();
  });

  it("answers a chest-day question even without the word push", () => {
    const answer = answerLocally("what will i do for my chest day", context);
    expect(answer.intent).toBe("programming");
    expect(answer.text).toContain("Push-day template");
    expect(answer.text).toContain("Incline dumbbell press");
  });

  it("answers an arm-day question", () => {
    const answer = answerLocally("give me an arm day", context);
    expect(answer.intent).toBe("programming");
    expect(answer.text).toContain("Arm-day template");
  });

  it("falls back to a general split for open routine questions", () => {
    const answer = answerLocally("give me a workout routine", context);
    expect(answer.intent).toBe("programming");
    expect(answer.text).toContain("A simple split");
  });

  it("flags genuinely unknown questions as needing AI", () => {
    const answer = answerLocally("explain the offside rule in football", context);
    expect(answer.intent).toBe("unknown");
    expect(answer.needsAi).toBe(true);
    expect(answer.text).toContain("Connect AI");
  });
});

describe("AI system prompt", () => {
  it("states the guardrails and carries only redacted aggregates", () => {
    const context = buildCoachContext(sampleWorkouts(), computeStats(sampleWorkouts()), TARGETS, TODAY);
    const prompt = buildCoachSystemPrompt(buildCoachPayload(context));

    expect(prompt).toContain("Never invent numbers");
    expect(prompt).toContain("not medical advice");
    expect(prompt).toContain("User data (JSON):");
    expect(prompt).not.toContain("private note text");
    expect(prompt).not.toContain("user-secret-id");
  });
});
