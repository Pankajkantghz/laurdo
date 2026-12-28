import { utcDateKey } from "../../utils/date.js";

const accepted = new Set(["calories", "protein", "carbs", "fat", "fibre"]);

export const missingNutrientsByDate = (meals: { date: Date; missingNutrients: unknown }[]) => {
  const result = new Map<string, Set<string>>();
  for (const meal of meals) {
    if (!Array.isArray(meal.missingNutrients)) continue;
    const date = utcDateKey(meal.date);
    const values = result.get(date) ?? new Set<string>();
    for (const key of meal.missingNutrients) {
      if (typeof key === "string" && accepted.has(key)) values.add(key);
    }
    result.set(date, values);
  }
  return result;
};
