import { WorkoutError } from "../workouts/workout-error.js";

// MET values are representative efforts from the 2024 Adult Compendium.
// https://pacompendium.com/
export const gpsSports = {
  ROWING: { name: "row", title: "Rowing", maxMetersPerSecond: 12, variants: { outdoor: 7.0 } },
  RUN: { name: "run", title: "Running", maxMetersPerSecond: 12, variants: { outdoor: 8.5, trail: 9.3 } },
  WALK: { name: "walk", title: "Walking", maxMetersPerSecond: 12, variants: { outdoor: 3.8 } },
  CYCLING: { name: "ride", title: "Cycling", maxMetersPerSecond: 30, variants: { road: 7.0, mountain: 8.5, indoor: 6.8 } },
  HIKING: { name: "hike", title: "Hiking", maxMetersPerSecond: 12, variants: { trail: 6.0 } },
  SKATING: { name: "skate", title: "Skating", maxMetersPerSecond: 20, variants: { roller: 7.0, inline: 7.5 } },
  SWIMMING: { name: "swim", title: "Swimming", maxMetersPerSecond: 4, variants: { "open-water": 6.0 } },
} as const;

export type GpsSport = keyof typeof gpsSports;

export function isGpsSport(value: unknown): value is GpsSport {
  return typeof value === "string" && Object.hasOwn(gpsSports, value);
}

export function validateActivityVariant(activity: string, variant: string | null | undefined) {
  if (variant == null) return;
  if (!isGpsSport(activity) || !Object.hasOwn(gpsSports[activity].variants, variant)) {
    throw new WorkoutError("This variant is unavailable for the selected activity.");
  }
}

export function estimateActivityCalories(activity: string, variant: string | null | undefined, durationSeconds: number | null | undefined, weightKg: number | null | undefined) {
  if (!isGpsSport(activity) || !durationSeconds || !weightKg || weightKg <= 0) return null;
  const variants: Record<string, number> = gpsSports[activity].variants;
  const met = variant ? variants[variant] : Object.values(variants)[0];
  return met == null ? null : Math.round(met * 3.5 * weightKg * durationSeconds / 12_000);
}
