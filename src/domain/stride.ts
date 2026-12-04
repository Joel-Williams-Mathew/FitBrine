import type { ActivityType, DistanceActivityType } from "./types";

/**
 * Step-based distance estimation.
 *
 * FITBRINE never claims to read the phone's hardware pedometer — the browser
 * cannot do that. Instead the Hunter enters a step count (from a watch, phone
 * health app or manual count) and the System converts it to kilometres using
 * the Hunter's height. The estimate is deliberately transparent and editable.
 */

/** Fallback height when the profile has no height on record. */
export const DEFAULT_HEIGHT_CM = 170;

/**
 * Step length as a fraction of standing height. Walking steps are shorter than
 * running steps; both figures are population averages, not medical measurements.
 */
const STEP_LENGTH_RATIO: Record<DistanceActivityType, number> = {
  walk: 0.415,
  run: 0.5,
};

export function isDistanceActivity(type: ActivityType): type is DistanceActivityType {
  return type === "run" || type === "walk";
}

export function normaliseHeightCm(heightCm: number | null | undefined): number {
  if (typeof heightCm !== "number" || !Number.isFinite(heightCm)) return DEFAULT_HEIGHT_CM;
  return Math.min(260, Math.max(80, heightCm));
}

/** Average step length in metres for the given activity and height. */
export function stepLengthMetres(
  activityType: DistanceActivityType,
  heightCm?: number | null,
): number {
  return (normaliseHeightCm(heightCm) / 100) * STEP_LENGTH_RATIO[activityType];
}

export function roundDistanceKm(km: number): number {
  if (!Number.isFinite(km)) return 0;
  return Math.round(Math.max(0, km) * 100) / 100;
}

/** Converts a step count into kilometres, rounded to 2 decimals. */
export function estimateDistanceKm(
  steps: number,
  activityType: DistanceActivityType,
  heightCm?: number | null,
): number {
  const safeSteps = Number.isFinite(steps) ? Math.max(0, Math.trunc(steps)) : 0;
  return roundDistanceKm((safeSteps * stepLengthMetres(activityType, heightCm)) / 1000);
}

/** Inverse of {@link estimateDistanceKm}, useful for previews and tests. */
export function estimateSteps(
  distanceKm: number,
  activityType: DistanceActivityType,
  heightCm?: number | null,
): number {
  const stepLength = stepLengthMetres(activityType, heightCm);
  if (stepLength <= 0 || !Number.isFinite(distanceKm)) return 0;
  return Math.max(0, Math.round((distanceKm * 1000) / stepLength));
}

export function formatDistanceKm(km: number): string {
  const safe = Number.isFinite(km) ? Math.max(0, km) : 0;
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: safe > 0 && safe < 10 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe)} km`;
}

/** Minutes per kilometre, or null when pace cannot be derived. */
export function formatPace(distanceKm: number, durationMinutes: number): string | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(durationMinutes)) return null;
  if (distanceKm <= 0 || durationMinutes <= 0) return null;
  const totalSeconds = Math.round((durationMinutes * 60) / distanceKm);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")} /km`;
}
