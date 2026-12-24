import { describe, expect, it } from "vitest";
import { CM_PER_INCH, KG_PER_LB, convertMeasurement, metricMeasurement, validOptionalNumber } from "../../client/src/features/auth/onboarding-values";
import { trainingPreferencesSchema } from "../src/constants/training-preferences";
import { recommendedPrograms } from "../../client/src/features/workouts/programs/program-recommendations";

describe("first-time setup", () => {
  it("converts measurements for entry and stores metric values", () => {
    expect(convertMeasurement("", 1 / KG_PER_LB)).toBe("");
    expect(metricMeasurement("154.324", KG_PER_LB)).toBe(70);
    expect(metricMeasurement("66.929", CM_PER_INCH)).toBe(170);
    expect(metricMeasurement(convertMeasurement("70", 1 / KG_PER_LB), KG_PER_LB)).toBe(70);
    expect(metricMeasurement(convertMeasurement("170", 1 / CM_PER_INCH), CM_PER_INCH)).toBe(170);
  });

  it("accepts skipped measurements but rejects invalid values", () => {
    expect(validOptionalNumber(null, 20, 400)).toBe(true);
    expect(validOptionalNumber(NaN, 20, 400)).toBe(false);
    expect(validOptionalNumber(19.9, 20, 400)).toBe(false);
    expect(validOptionalNumber(120.5, 1, 120, true)).toBe(false);
  });

  it("stores an optional gender without using it to recommend programs", () => {
    const preferences = { goal: "MUSCLE", experience: "BEGINNER", workoutType: "GYM" } as const;
    const parsed = trainingPreferencesSchema.parse({ ...preferences, gender: "NON_BINARY" });
    expect(parsed.gender).toBe("NON_BINARY");
    expect(trainingPreferencesSchema.safeParse({ ...preferences, gender: "INVALID" }).success).toBe(false);
    expect(recommendedPrograms(parsed).map(program => program.id)).toEqual(recommendedPrograms(preferences).map(program => program.id));
  });
});
