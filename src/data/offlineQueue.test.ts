import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearQueue,
  enqueueWorkout,
  readQueue,
  removeQueuedWorkout,
  writeQueue,
} from "./offlineQueue";
import type { WorkoutInput } from "@/domain/types";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

const INPUT: WorkoutInput = {
  activityType: "pushups",
  exerciseName: "Standard Pushups",
  repetitions: 40,
  distanceKm: 0,
  steps: 0,
  durationMinutes: 0,
  workoutDate: "2026-12-05",
  notes: "",
};

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal("localStorage", storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("offline workout queue", () => {
  it("enqueues and reads records per user", () => {
    const first = enqueueWorkout("u1", INPUT);
    enqueueWorkout("u2", { ...INPUT, exerciseName: "Other" });

    expect(first.id).toMatch(/^offline_/);
    expect(readQueue("u1")).toHaveLength(1);
    expect(readQueue("u2")).toHaveLength(1);
    expect(readQueue("u1")[0]!.input.exerciseName).toBe("Standard Pushups");
    expect(readQueue("u3")).toHaveLength(0);
  });

  it("removes one queued record and clears cleanly", () => {
    const first = enqueueWorkout("u1", INPUT);
    const second = enqueueWorkout("u1", INPUT);

    const remaining = removeQueuedWorkout("u1", first.id);
    expect(remaining.map((item) => item.id)).toEqual([second.id]);
    expect(readQueue("u1")).toHaveLength(1);

    clearQueue("u1");
    expect(readQueue("u1")).toHaveLength(0);
  });

  it("repairs corrupt storage instead of throwing", () => {
    storage.setItem("fitbrine.offline.queue.v1.u1", "{not json");
    expect(readQueue("u1")).toEqual([]);
  });

  it("filters malformed entries but keeps valid ones", () => {
    const valid = enqueueWorkout("u1", INPUT);
    storage.setItem(
      "fitbrine.offline.queue.v1.u1",
      JSON.stringify({
        version: 1,
        items: [
          valid,
          { id: "broken" },
          { id: "bad-type", userId: "u1", input: { activityType: "swim" }, createdAt: "x" },
        ],
      }),
    );
    const queue = readQueue("u1");
    expect(queue).toHaveLength(1);
    expect(queue[0]!.id).toBe(valid.id);
  });

  it("persists the envelope and can be written directly", () => {
    writeQueue("u1", [
      {
        id: "offline_direct",
        userId: "u1",
        input: INPUT,
        createdAt: "2026-12-05T10:00:00.000Z",
      },
    ]);
    const queue = readQueue("u1");
    expect(queue).toHaveLength(1);
    expect(queue[0]!.id).toBe("offline_direct");
  });
});
