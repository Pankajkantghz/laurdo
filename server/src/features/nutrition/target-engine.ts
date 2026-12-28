export type GoalType = "cut" | "maintain" | "bulk";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type TargetInput = {
  weightKg: number; heightCm: number; ageYears: number; sexAtBirth: "male" | "female";
  bodyFatPercent?: number; activityLevel: ActivityLevel; goalType: GoalType;
  goalRateKgPerWeek?: number; targetWeightKg?: number; deadline?: string;
  unitSystem: "metric" | "imperial"; pregnantOrBreastfeeding: boolean; clinicalReview: boolean;
  manualCalories?: number;
};
export type TargetResult = {
  formulaVersion: string; bmr: number; tdee: number; activityMultiplier: number;
  dailyCalorieTarget: number; proteinG: number; carbsG: number; fatG: number; fiberG: number;
  goalRateKgPerWeek: number; warnings: string[]; confidence: "estimated" | "adapted"; confidenceScore: number;
  calculation: { bmrFormula: string; adjustmentKcal: number; requestedRateKgPerWeek: number; effectiveRateKgPerWeek: number; calibratedTdee: number | null; dataCoverage: DataCoverage | null };
};

export const FORMULA_VERSION = "laurdo-1.0";
export const activityMultipliers: Record<ActivityLevel, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9,
};
const dayMs = 86_400_000;
export class TargetError extends Error {}

// All results retain full precision. The caller supplies the calendar date for reproducibility.
export type DataCoverage = { days: number; weightDays: number };
export const calculateTarget = (input: TargetInput, asOf: string, calibratedTdee?: number, coverage?: DataCoverage): TargetResult => {
  const { weightKg, heightCm, ageYears, sexAtBirth, goalType } = input;
  if (ageYears < 19 || input.pregnantOrBreastfeeding || input.clinicalReview)
    throw new TargetError("Automatic targets require an adult without pregnancy, breastfeeding or a clinical review flag. Please consult a qualified clinician.");
  const bmi = weightKg / (heightCm / 100) ** 2;
  if (goalType === "cut" && (bmi < 18.5 || (input.targetWeightKg !== undefined && input.targetWeightKg / (heightCm / 100) ** 2 < 18.5)))
    throw new TargetError("This weight goal needs professional review before a calorie deficit can be recommended.");
  const activityMultiplier = activityMultipliers[input.activityLevel];
  const bmr = input.bodyFatPercent === undefined
    ? 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sexAtBirth === "male" ? 5 : -161)
    : 370 + 21.6 * weightKg * (1 - input.bodyFatPercent / 100);
  const tdee = calibratedTdee ?? bmr * activityMultiplier;
  if (!Number.isFinite(tdee) || tdee <= 0 || !Number.isFinite(bmr) || bmr <= 0)
    throw new TargetError("The supplied measurements do not produce a valid energy estimate.");
  const warnings: string[] = [];
  let requestedRate = input.goalRateKgPerWeek ?? 0;
  if (input.targetWeightKg !== undefined && input.deadline) {
    const days = (Date.parse(input.deadline) - Date.parse(asOf)) / dayMs;
    if (!(days > 0)) throw new TargetError("Choose a deadline after the calculation date.");
    requestedRate = (input.targetWeightKg - weightKg) * 7 / days;
    if (requestedRate === 0) throw new TargetError("Your target weight has been reached. Choose maintenance or a new target.");
  }
  if ((goalType === "cut" && requestedRate > 0) || (goalType === "bulk" && requestedRate < 0) ||
      (goalType === "maintain" && requestedRate !== 0))
    throw new TargetError("The requested rate or target weight must match the selected goal.");
  if (goalType !== "maintain" && requestedRate === 0) {
    requestedRate = weightKg * (goalType === "cut" ? -0.005 : 0.0025);
  }
  const rateLimit = weightKg * (goalType === "cut" ? 0.0075 : 0.0025);
  const limitedRate = Math.sign(requestedRate) * Math.min(Math.abs(requestedRate), rateLimit);
  if (Math.abs(requestedRate) > rateLimit) warnings.push("Requested pace was capped. Allow more time for your goal.");
  const requestedAdjustment = limitedRate * 7700 / 7;
  const adjustment = goalType === "cut" ? -Math.min(Math.abs(requestedAdjustment), 750, tdee * 0.20)
    : goalType === "bulk" ? Math.min(Math.abs(requestedAdjustment), 500, tdee * 0.10) : 0;
  if (Math.abs(adjustment) + 1e-8 < Math.abs(requestedAdjustment))
    warnings.push("Calorie adjustment was capped. Your goal may take longer.");
  const floor = sexAtBirth === "male" ? 1500 : 1200;
  let calories = tdee + adjustment;
  if (calories < floor) {
    calories = floor;
    warnings.push("A minimum calorie guardrail was applied. Review this estimate with a qualified professional.");
  }
  if (input.manualCalories !== undefined) {
    if (input.manualCalories < floor) throw new TargetError("Manual calories are below the minimum guardrail. Consult a qualified professional.");
    calories = input.manualCalories;
    warnings.push("Manual calorie target selected. Review whether it fits your goal.");
  }
  const proteinRate = goalType === "cut" ? 2 : 1.6;
  const fatG = weightKg * 0.8;
  const proteinG = weightKg * proteinRate;
  const remaining = calories - proteinG * 4 - fatG * 9;
  if (remaining < 0) throw new TargetError("This calorie target cannot support the proposed protein and fat amounts. Review your inputs with a qualified professional.");
  return {
    formulaVersion: FORMULA_VERSION, bmr, tdee, activityMultiplier, dailyCalorieTarget: calories,
    proteinG, fatG, carbsG: remaining / 4, fiberG: calories * 14 / 1000,
    goalRateKgPerWeek: requestedRate, warnings, confidence: calibratedTdee === undefined ? "estimated" : "adapted",
    // A heuristic data-coverage score, not a statistical probability of accuracy.
    confidenceScore: calibratedTdee === undefined ? 40 : coverage
      ? Math.min(100, Math.round(40 + 40 * Math.min(1, coverage.days / 28) + 20 * Math.min(1, coverage.weightDays / coverage.days))) : 70,
    calculation: { bmrFormula: input.bodyFatPercent === undefined ? "Mifflin–St Jeor" : "Katch–McArdle",
      adjustmentKcal: calories - tdee, requestedRateKgPerWeek: requestedRate,
      effectiveRateKgPerWeek: (calories - tdee) * 7 / 7700, calibratedTdee: calibratedTdee ?? null, dataCoverage: coverage ?? null },
  };
};

export type AdaptiveDay = { date: string; intake: number; weightKg?: number };
export const estimateAdaptiveTdee = (days: AdaptiveDay[], previousTdee: number): number => {
  if (days.length < 14 || days.length > 28 || days.some(day => !Number.isFinite(day.intake) || day.intake <= 0))
    throw new TargetError("Recalibration requires 14–28 complete days of food logs.");
  const first = days.slice(0, 7).flatMap(day => day.weightKg === undefined ? [] : [day.weightKg]);
  const last = days.slice(-7).flatMap(day => day.weightKg === undefined ? [] : [day.weightKg]);
  if (first.length < 4 || last.length < 4)
    throw new TargetError("Log at least four weights in each of the first and last seven days.");
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const delta = mean(last) - mean(first);
  const raw = mean(days.map(day => day.intake)) - delta * 7700 / (days.length - 7);
  if (!Number.isFinite(raw) || raw < previousTdee * 0.65 || raw > previousTdee * 1.35)
    throw new TargetError("The intake and weight trends differ too much from the current estimate. Review the logs first.");
  const smoothed = previousTdee * 0.75 + raw * 0.25;
  return Math.max(previousTdee - 150, Math.min(previousTdee + 150, smoothed));
};
