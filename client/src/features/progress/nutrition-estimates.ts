type NutritionProfile = { heightCm?: number | null; weightKg?: number | null; age?: number | null; nutritionSex?: string | null; activityLevel?: string | null };

// National Academies (2023), Dietary Reference Intakes for Energy, Table 5-16.
// https://www.nationalacademies.org/read/26818/chapter/7
const equations: Record<string, Record<string, number[]>> = {
  MALE: { INACTIVE: [753.07, -10.83, 6.50, 14.10], LOW_ACTIVE: [581.47, -10.83, 8.30, 14.94], ACTIVE: [1004.82, -10.83, 6.52, 15.91], VERY_ACTIVE: [-517.88, -10.83, 15.61, 19.11] },
  FEMALE: { INACTIVE: [584.90, -7.01, 5.72, 11.71], LOW_ACTIVE: [575.77, -7.01, 6.60, 12.14], ACTIVE: [710.25, -7.01, 6.54, 12.34], VERY_ACTIVE: [511.83, -7.01, 9.07, 12.56] },
};

export const estimateNutrition = (profile: NutritionProfile | null) => {
  if (!profile) return null;
  const { heightCm, weightKg, age, nutritionSex, activityLevel } = profile;
  if (!heightCm || !weightKg || !age || age < 19 || age > 120 || heightCm < 50 || heightCm > 260 || weightKg < 20 || weightKg > 400 || !nutritionSex || !activityLevel) return null;
  const factors = equations[nutritionSex]?.[activityLevel];
  if (!factors) return null;
  const [base, ageFactor, heightFactor, weightFactor] = factors;
  const energy = base + ageFactor * age + heightFactor * heightCm + weightFactor * weightKg;
  if (!Number.isFinite(energy) || energy <= 0) return null;
  const calories = Math.round(energy / 10) * 10;
  // App defaults within adult AMDRs: 20% protein, 50% carbohydrate, 30% fat.
  // Fibre: 14g/1000 kcal. Fluids: baseline beverage intake, not total dietary water.
  return { calories, protein: Math.round(calories * .2 / 4), carbs: Math.round(calories * .5 / 4), fat: Math.round(calories * .3 / 9), fibre: Math.round(calories * 14 / 1000), waterMl: nutritionSex === "MALE" ? 3000 : 2200 };
};
