import { describe, expect, it } from "vitest";
import { onboardingPreferencesSchema } from "../src/constants/onboarding-preferences.js";
import { legacyTraining } from "../../client/src/features/auth/onboarding-options";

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
  it("accepts home gym equipment", () => {
    expect(onboardingPreferencesSchema.parse({ ...valid, equipment: "home" }).equipment).toBe("home");
    expect(onboardingPreferencesSchema.parse({ ...valid, equipment: "home", homeEquipment: ["bands", "kettlebells"] }).homeEquipment).toEqual(["bands", "kettlebells"]);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, equipment: "none" }).success).toBe(true);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, equipment: "home", homeEquipment: ["bands", "bands"] }).success).toBe(false);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, equipment: "home", homeEquipment: ["unknown"] }).success).toBe(false);
  });
  it("saves the expanded setup choices and rejects invalid days", () => {
    const setup = { activities: ["gym", "running", "yoga"], energy: "kJ", weekStart: "sunday", areas: ["knee"],
      food: "eggetarian", sleep: "7-8", sessionMinutes: 45, trainingStyle: "upperLower", runFrequency: "3-4",
      race: "10k", runSurface: "trail", days: [0, 2, 6], time: "evening", reminder: "hour", missedDay: "ask" };
    expect(onboardingPreferencesSchema.parse({ ...valid, goal: "strength", setup }).setup).toEqual(setup);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, setup: { ...setup, days: [7] } }).success).toBe(false);
    expect(legacyTraining(["home", "running", "yoga"])).toBe("both");
    expect(legacyTraining(["walking", "yoga"])).toBe("activities");
    expect(legacyTraining(["nutrition"])).toBe("nutrition");
  });
  it("rejects incomplete and invalid answers", () => {
    expect(onboardingPreferencesSchema.safeParse({ ...valid, completed: false }).success).toBe(false);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, trainingDays: 8 }).success).toBe(false);
    expect(onboardingPreferencesSchema.safeParse({ ...valid, units: { weight: "stone" } }).success).toBe(false);
  });
});
