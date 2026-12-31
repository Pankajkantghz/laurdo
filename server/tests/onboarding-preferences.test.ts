import { describe, expect, it } from "vitest";
import { onboardingPreferencesSchema } from "../src/constants/onboarding-preferences.js";

const valid = {
  completed: true,
  goal: "muscle",
  units: { weight: "kg", height: "cm", distance: "km" },
  training: "both",
  equipment: "full",
  runningLevel: "5",
  trainingDays: 4,
};

describe("onboarding preferences", () => {
  it("accepts metric and custom units", () => {
    expect(onboardingPreferencesSchema.safeParse(valid).success).toBe(true);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, units: { weight: "lb", height: "cm", distance: "mi" } }).success).toBe(true);
  });
  it("rejects incomplete and invalid answers", () => {
    expect(onboardingPreferencesSchema.safeParse({ ...valid, completed: false }).success).toBe(false);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, trainingDays: 8 }).success).toBe(false);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, units: { weight: "stone" } }).success).toBe(false);
  });
});
