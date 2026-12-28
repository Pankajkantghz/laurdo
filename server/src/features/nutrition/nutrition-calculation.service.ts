import { calculateTarget, TargetError, type ActivityLevel, type GoalType } from "./target-engine.js";

type Profile = { weightKg?: number | null; heightCm?: number | null; age?: number | null; nutritionSex?: string | null; activityLevel?: string | null; nutritionGoal?: string | null; targetWeightKg?: number | null; goalStartWeightKg?: number | null; goalDurationDays?: number; weightGoalDate?: Date | null };
const activityLevels: Record<string, ActivityLevel> = {
  INACTIVE: "sedentary", LOW_ACTIVE: "light", ACTIVE: "moderate", VERY_ACTIVE: "active", EXTREMELY_ACTIVE: "very_active",
};

// Compatibility adapter for profiles that have not saved a target snapshot yet.
export const calculateNutrition = (profile: Profile) => {
  const { weightKg, heightCm, age, nutritionSex } = profile;
  const activityLevel = activityLevels[profile.activityLevel ?? ""];
  const unavailable = (note: string) => ({ suggested: null, bmr: null, tdee: null, activityFactor: null, goal: null, adjustment: 0, adjusted: false, note });
  if (!weightKg || !heightCm || !age || age < 19 || !["MALE", "FEMALE"].includes(nutritionSex ?? "") || !activityLevel)
    return unavailable("Add weight, height, age (19+), sex used for calculation, and activity level in Edit profile.");
  const goal: GoalType = profile.nutritionGoal === "LOSE" ? "cut" : profile.nutritionGoal === "GAIN" ? "bulk" :
    profile.nutritionGoal === "MAINTAIN" ? "maintain" : profile.targetWeightKg && profile.targetWeightKg !== weightKg ?
      profile.targetWeightKg > weightKg ? "bulk" : "cut" : "maintain";
  let note = "Starting estimate for adults. Review your weight trend over several weeks. Pregnancy and breastfeeding require individual guidance.";
  const reached = profile.targetWeightKg != null && ((goal === "bulk" && weightKg >= profile.targetWeightKg) || (goal === "cut" && weightKg <= profile.targetWeightKg));
  const today = new Date().toISOString().slice(0, 10);
  const deadline = profile.weightGoalDate?.toISOString().slice(0, 10);
  const expired = Boolean(deadline && deadline <= today);
  const effectiveGoal = reached || expired ? "maintain" : goal;
  if (reached || expired) note = "Your goal was reached or its deadline passed. Review your goal; maintenance is shown.";
  const input = {
    weightKg, heightCm, ageYears: age, sexAtBirth: nutritionSex === "MALE" ? "male" as const : "female" as const,
    activityLevel, goalType: effectiveGoal, unitSystem: "metric" as const, pregnantOrBreastfeeding: false, clinicalReview: false,
    ...(effectiveGoal !== "maintain" && profile.targetWeightKg && deadline && !expired ? { targetWeightKg: profile.targetWeightKg, deadline } : {}),
  };
  try {
    const result = calculateTarget(input, today);
    return { bmr: result.bmr, tdee: result.tdee, activityFactor: result.activityMultiplier,
      goal: effectiveGoal === "cut" ? "LOSE" : effectiveGoal === "bulk" ? "GAIN" : "MAINTAIN",
      adjustment: result.calculation.adjustmentKcal, adjusted: result.calculation.adjustmentKcal !== 0,
      note: [note, ...result.warnings].join(" "),
      suggested: { calories: result.dailyCalorieTarget, protein: result.proteinG, carbs: result.carbsG,
        fat: result.fatG, fibre: result.fiberG, waterMl: nutritionSex === "MALE" ? 3000 : 2200 } };
  } catch (error) {
    if (error instanceof TargetError) return unavailable(error.message);
    throw error;
  }
};
