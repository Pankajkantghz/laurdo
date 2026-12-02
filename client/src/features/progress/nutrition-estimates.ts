export type NutritionSuggestion = {
  suggested: { calories: number; protein: number; carbs: number; fat: number; fibre: number; waterMl: number } | null;
  bmr: number | null; tdee: number | null; activityFactor: number | null;
  goal: string | null; adjustment: number; adjusted: boolean; note: string;
};
