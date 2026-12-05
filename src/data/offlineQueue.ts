import { uid } from "@/lib/utils";
import type { ActivityType, WorkoutInput } from "@/domain/types";

const QUEUE_VERSION = 1;
const KEY_PREFIX = "fitbrine.offline.queue.v1";
const ACTIVITY_TYPES = new Set<ActivityType>(["pushups", "pullups", "gym", "run", "walk"]);

export interface QueuedWorkout {
  id: string;
  userId: string;
  input: WorkoutInput;
  createdAt: string;
}

interface QueueEnvelope {
  version: number;
  items: QueuedWorkout[];
}

function storageKey(userId: string): string {
  return `${KEY_PREFIX}.${userId}`;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asInput(value: unknown): WorkoutInput | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const activityType = source.activityType;
  if (typeof activityType !== "string" || !ACTIVITY_TYPES.has(activityType as ActivityType)) {
    return null;
  }
  if (typeof source.workoutDate !== "string" || source.workoutDate.length === 0) return null;
  return {
    activityType: activityType as ActivityType,
    exerciseName: typeof source.exerciseName === "string" ? source.exerciseName : "",
    repetitions: asNumber(source.repetitions),
    distanceKm: asNumber(source.distanceKm),
    steps: asNumber(source.steps),
    durationMinutes: asNumber(source.durationMinutes),
    workoutDate: source.workoutDate,
    notes: typeof source.notes === "string" ? source.notes : "",
  };
}

function asQueued(value: unknown, userId: string): QueuedWorkout | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  if (typeof source.id !== "string" || source.id.length === 0) return null;
  const input = asInput(source.input);
  if (!input) return null;
  return {
    id: source.id,
    userId: typeof source.userId === "string" ? source.userId : userId,
    input,
    createdAt:
      typeof source.createdAt === "string" ? source.createdAt : new Date().toISOString(),
  };
}

/** Reads and repairs the queue. Never throws on corrupt storage. */
export function readQueue(userId: string): QueuedWorkout[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    const items = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as QueueEnvelope | null)?.items)
        ? (parsed as QueueEnvelope).items
        : [];
    return items
      .map((item) => asQueued(item, userId))
      .filter((item): item is QueuedWorkout => item !== null);
  } catch {
    return [];
  }
}

export function writeQueue(userId: string, items: QueuedWorkout[]): void {
  const store = storage();
  if (!store) {
    throw new Error("Offline storage is unavailable in this browser.");
  }
  const envelope: QueueEnvelope = { version: QUEUE_VERSION, items };
  try {
    if (items.length === 0) {
      store.removeItem(storageKey(userId));
    } else {
      store.setItem(storageKey(userId), JSON.stringify(envelope));
    }
  } catch {
    throw new Error("Offline storage is full. Connect and sync before logging more workouts.");
  }
}

export function enqueueWorkout(userId: string, input: WorkoutInput): QueuedWorkout {
  const queued: QueuedWorkout = {
    id: uid("offline"),
    userId,
    input,
    createdAt: new Date().toISOString(),
  };
  writeQueue(userId, [...readQueue(userId), queued]);
  return queued;
}

export function removeQueuedWorkout(userId: string, id: string): QueuedWorkout[] {
  const remaining = readQueue(userId).filter((item) => item.id !== id);
  writeQueue(userId, remaining);
  return remaining;
}

export function clearQueue(userId: string): void {
  writeQueue(userId, []);
}
