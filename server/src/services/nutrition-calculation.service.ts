type Profile = { weightKg?: number | null; heightCm?: number | null; age?: number | null; nutritionSex?: string | null; activityLevel?: string | null; nutritionGoal?: string | null; targetWeightKg?: number | null; goalStartWeightKg?: number | null; goalDurationDays?: number; weightGoalDate?: Date | null };
const activityFactors: Record<string, number> = { INACTIVE: 1.2, LOW_ACTIVE: 1.375, ACTIVE: 1.55, VERY_ACTIVE: 1.725, EXTREMELY_ACTIVE: 1.9 };
export const calculateNutrition = (profile: Profile) => {
  const { weightKg: weight, heightCm: height, age, nutritionSex: sex, activityLevel } = profile;
  const activityFactor = activityFactors[activityLevel ?? ""];
  if (!weight || !height || !age || age < 19 || !["MALE", "FEMALE"].includes(sex ?? "") || !activityFactor) return { suggested: null, bmr: null, tdee: null, activityFactor: null, goal: null, adjustment: 0, note: "Add weight, height, age (19+), sex used for calculation, and activity level in Edit profile.", adjusted: false };
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "MALE" ? 5 : -161);
  const rawTdee = bmr * activityFactor;
  const target = profile.targetWeightKg;
  const goal = profile.nutritionGoal ?? (target && target !== weight ? target > weight ? "GAIN" : "LOSE" : "MAINTAIN");
  let adjustment = goal === "LOSE" ? -300 : goal === "GAIN" ? 250 : 0;
  let note = "Starting estimate. Review your weight trend over 2–4 weeks and adjust your targets; this does not predict when you will reach your goal.";
  const weekly = target && profile.goalStartWeightKg ? (target - profile.goalStartWeightKg) / ((profile.goalDurationDays ?? 90) / 7) : 0;
  const bmi = weight / (height / 100) ** 2;
  const targetBmi = target ? target / (height / 100) ** 2 : bmi;
  const reached = target != null && ((goal === "GAIN" && weight >= target) || (goal === "LOSE" && weight <= target));
  if (reached) { adjustment = 0; note = "Your target weight has been reached. Showing maintenance estimates; review your next goal."; }
  else if ((goal === "LOSE" && (bmi < 18.5 || targetBmi < 18.5 || weekly < -.9)) || (goal === "GAIN" && weekly > .5) || rawTdee + adjustment < 1500) {
    adjustment = 0; note = "Review this goal or timeline with a qualified professional before adjusting calories. Showing maintenance estimates.";
  } else if (target && profile.weightGoalDate && profile.weightGoalDate.getTime() < Date.now() - 86400000) {
    adjustment = 0; note = "Your weight goal timeline has ended. Review your goal; showing maintenance estimates.";
  }
  const calories = Math.round(rawTdee + adjustment);
  return { bmr: Math.round(bmr), tdee: Math.round(rawTdee), activityFactor, goal, adjustment, adjusted: adjustment !== 0, note, suggested: { calories, protein: Math.round(calories * .2 / 4), carbs: Math.round(calories * .5 / 4), fat: Math.round(calories * .3 / 9), fibre: Math.round(calories * 14 / 1000), waterMl: sex === "MALE" ? 3000 : 2200 } };
};
