import { describe, expect, it } from "vitest";
import { calculateTarget, estimateAdaptiveTdee, TargetError, type TargetInput } from "../src/features/nutrition/target-engine";
import { targetInputSchema } from "../src/features/nutrition/target-validation";

const base: TargetInput = {
  weightKg: 80, heightCm: 180, ageYears: 30, sexAtBirth: "male", activityLevel: "moderate",
  goalType: "maintain", unitSystem: "metric", pregnantOrBreastfeeding: false, clinicalReview: false,
};
const date = "2026-12-28";

describe("nutrition target engine", () => {
  it("calculates unrounded maintenance and allocates energy to macros", () => {
    const result = calculateTarget(base, date);
    expect(result.bmr).toBe(1780);
    expect(result.tdee).toBeCloseTo(2759);
    expect(result.dailyCalorieTarget).toBeCloseTo(result.tdee);
    expect(result.proteinG * 4 + result.fatG * 9 + result.carbsG * 4).toBeCloseTo(result.dailyCalorieTarget);
    expect(result.fiberG).toBeCloseTo(result.dailyCalorieTarget * .014);
  });
  it("supports cut and bulk with capped adjustments", () => {
    const cut = calculateTarget({ ...base, goalType: "cut", goalRateKgPerWeek: -2 }, date);
    const bulk = calculateTarget({ ...base, goalType: "bulk", goalRateKgPerWeek: 2 }, date);
    expect(cut.dailyCalorieTarget).toBeLessThan(cut.tdee);
    expect(cut.tdee - cut.dailyCalorieTarget).toBeLessThanOrEqual(750);
    expect(bulk.dailyCalorieTarget - bulk.tdee).toBeLessThanOrEqual(500);
    expect(cut.warnings.length).toBeGreaterThan(0);
    expect(bulk.warnings.length).toBeGreaterThan(0);
  });
  it("uses lean mass when body fat is provided", () => {
    expect(calculateTarget({ ...base, bodyFatPercent: 20 }, date).bmr).toBeCloseTo(370 + 21.6 * 64);
  });
  it("blocks unsafe flags, underweight cuts, and infeasible overrides", () => {
    expect(() => calculateTarget({ ...base, pregnantOrBreastfeeding: true }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, clinicalReview: true }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, ageYears: 17 }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, goalType: "cut", targetWeightKg: 50, deadline: "2027-12-28" }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, manualCalories: 1400 }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, manualCalories: 1500 }, date)).not.toThrow();
    expect(() => calculateTarget({ ...base, weightKg: 300, manualCalories: 1500 }, date)).toThrow(TargetError);
  });
  it("applies the calorie floor with a warning", () => {
    const result = calculateTarget({ ...base, weightKg: 45, heightCm: 150, ageYears: 80, sexAtBirth: "female", activityLevel: "sedentary" }, date);
    expect(result.dailyCalorieTarget).toBe(1200);
    expect(result.warnings.some(w => w.includes("guardrail"))).toBe(true);
  });
  it("validates goal modes and deadlines", () => {
    expect(targetInputSchema.safeParse({ ...base, goalType: "cut", goalRateKgPerWeek: 1 }).success).toBe(false);
    expect(targetInputSchema.safeParse({ ...base, targetWeightKg: 75 }).success).toBe(false);
    expect(targetInputSchema.safeParse({ ...base, weightKg: NaN }).success).toBe(false);
    expect(() => calculateTarget({ ...base, goalType: "cut", targetWeightKg: 75, deadline: "2026-12-27" }, date)).toThrow(TargetError);
    expect(() => calculateTarget({ ...base, goalType: "cut", targetWeightKg: 90, deadline: "2027-12-28" }, date)).toThrow(TargetError);
  });
});

describe("adaptive estimates", () => {
  const days = Array.from({ length: 14 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, "0")}`, intake: 2500, weightKg: i < 7 ? 80 : 79.9,
  }));
  it("subtracts weight change from intake and smooths the update", () => {
    const result = estimateAdaptiveTdee(days, 2500);
    expect(result).toBeGreaterThan(2500);
    expect(result).toBeLessThanOrEqual(2650);
  });
  it("requires complete intake and enough weigh-ins", () => {
    expect(() => estimateAdaptiveTdee(days.slice(0, 13), 2500)).toThrow(TargetError);
    expect(() => estimateAdaptiveTdee(days.map((d, i) => i === 2 ? { ...d, intake: 0 } : d), 2500)).toThrow(TargetError);
    expect(() => estimateAdaptiveTdee(days.map((d, i) => i < 5 ? { ...d, weightKg: undefined } : d), 2500)).toThrow(TargetError);
  });
  it("rejects implausible trends", () => {
    expect(() => estimateAdaptiveTdee(days.map((d, i) => ({ ...d, weightKg: i < 7 ? 80 : 70 })), 2500)).toThrow(TargetError);
  });
});
