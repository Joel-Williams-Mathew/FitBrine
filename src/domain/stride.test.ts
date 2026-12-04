import { describe, expect, it } from "vitest";
import {
  DEFAULT_HEIGHT_CM,
  estimateDistanceKm,
  estimateSteps,
  formatDistanceKm,
  formatPace,
  isDistanceActivity,
  normaliseHeightCm,
  roundDistanceKm,
  stepLengthMetres,
} from "./stride";

describe("stride estimation", () => {
  it("identifies distance activities", () => {
    expect(isDistanceActivity("run")).toBe(true);
    expect(isDistanceActivity("walk")).toBe(true);
    expect(isDistanceActivity("pushups")).toBe(false);
    expect(isDistanceActivity("gym")).toBe(false);
  });

  it("falls back to a sane height when the profile has none", () => {
    expect(normaliseHeightCm(null)).toBe(DEFAULT_HEIGHT_CM);
    expect(normaliseHeightCm(undefined)).toBe(DEFAULT_HEIGHT_CM);
    expect(normaliseHeightCm(Number.NaN)).toBe(DEFAULT_HEIGHT_CM);
    expect(normaliseHeightCm(10)).toBe(80);
    expect(normaliseHeightCm(400)).toBe(260);
  });

  it("uses a longer stride for running than walking", () => {
    expect(stepLengthMetres("run", 180)).toBeGreaterThan(stepLengthMetres("walk", 180));
    expect(stepLengthMetres("walk", 170)).toBeCloseTo(0.7055, 3);
    expect(stepLengthMetres("run", 170)).toBeCloseTo(0.85, 3);
  });

  it("converts steps to kilometres", () => {
    // 10,000 walking steps at 170 cm ≈ 7.05 km.
    expect(estimateDistanceKm(10_000, "walk", 170)).toBeCloseTo(7.05, 2);
    // 10,000 running steps at 170 cm ≈ 8.5 km.
    expect(estimateDistanceKm(10_000, "run", 170)).toBeCloseTo(8.5, 2);
    expect(estimateDistanceKm(0, "run", 170)).toBe(0);
    expect(estimateDistanceKm(-500, "run", 170)).toBe(0);
  });

  it("round-trips steps and distance", () => {
    const km = estimateDistanceKm(8_000, "run", 175);
    expect(estimateSteps(km, "run", 175)).toBeGreaterThan(7_900);
    expect(estimateSteps(km, "run", 175)).toBeLessThan(8_100);
  });

  it("rounds distance to two decimals and guards invalid input", () => {
    expect(roundDistanceKm(5.6789)).toBe(5.68);
    expect(roundDistanceKm(-3)).toBe(0);
    expect(roundDistanceKm(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("formats distance for display", () => {
    expect(formatDistanceKm(0)).toBe("0 km");
    expect(formatDistanceKm(7.064)).toBe("7.06 km");
    expect(formatDistanceKm(12.4)).toBe("12.4 km");
  });

  it("formats pace from distance and duration", () => {
    expect(formatPace(5, 25)).toBe("5:00 /km");
    expect(formatPace(0, 25)).toBeNull();
    expect(formatPace(5, 0)).toBeNull();
  });
});
