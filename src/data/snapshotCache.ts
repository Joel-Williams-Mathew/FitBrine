import type { HunterSnapshot } from "@/domain/types";

const KEY_PREFIX = "fitbrine.snapshot.cache.v1";

interface CachedSnapshot {
  version: 1;
  savedAt: string;
  snapshot: HunterSnapshot;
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

function looksLikeSnapshot(value: unknown): value is HunterSnapshot {
  if (!value || typeof value !== "object") return false;
  const source = value as Partial<HunterSnapshot>;
  return Boolean(
    source.profile &&
      typeof source.profile === "object" &&
      Array.isArray(source.workouts) &&
      source.stats &&
      typeof source.stats === "object" &&
      Array.isArray(source.xpRecords) &&
      Array.isArray(source.rankHistory) &&
      Array.isArray(source.userAchievements) &&
      source.settings &&
      typeof source.settings === "object",
  );
}

/** Caches the last authoritative snapshot so the shell can open offline. */
export function cacheSnapshot(userId: string, snapshot: HunterSnapshot): void {
  const store = storage();
  if (!store) return;
  try {
    const payload: CachedSnapshot = {
      version: 1,
      savedAt: new Date().toISOString(),
      snapshot,
    };
    store.setItem(storageKey(userId), JSON.stringify(payload));
  } catch {
    /* A full cache must never block normal operation. */
  }
}

export function readCachedSnapshot(userId: string): HunterSnapshot | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSnapshot> | null;
    if (!parsed || parsed.version !== 1 || !looksLikeSnapshot(parsed.snapshot)) return null;
    return parsed.snapshot;
  } catch {
    return null;
  }
}

export function clearCachedSnapshot(userId: string): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(storageKey(userId));
  } catch {
    /* Ignore unavailable storage. */
  }
}
