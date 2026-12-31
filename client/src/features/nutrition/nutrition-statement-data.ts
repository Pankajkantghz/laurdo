type Nutrients = { calories: number; protein: number; carbs: number; fat: number; fibre: number };
export type NutritionStatement = {
  from: string; to: string;
  summary: Nutrients & { waterMl: number };
  days: (Nutrients & { date: string; waterMl: number; missingNutrients: string[] })[];
  foods: (Nutrients & { date: string; category: string; name: string; missingNutrients: string[] })[];
};

const cell = (value: string | number) => {
  let text = typeof value === "number" ? String(Math.round(value * 10000) / 10000) : value;
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
};
export function nutritionStatementCsv(statement: NutritionStatement) {
  const s = statement.summary;
  const lines: (string | number)[][] = [
    ["Period", statement.from, statement.to],
    ["SUMMARY"],
    ["Logged days", statement.days.length],
    ["Calories (kcal)", s.calories], ["Protein (g)", s.protein], ["Carbs (g)", s.carbs],
    ["Fat (g)", s.fat], ["Fibre (g)", s.fibre], ["Water (ml)", s.waterMl],
    [], ["DAILY TOTALS"],
    ["Date", "Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Fibre (g)", "Water (ml)", "Missing nutrients"],
    ...statement.days.map(d => [d.date, d.calories, d.protein, d.carbs, d.fat, d.fibre, d.waterMl, d.missingNutrients.join("; ")]),
    [], ["FOOD DETAIL"],
    ["Date", "Meal", "Food", "Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Fibre (g)", "Missing nutrients"],
    ...statement.foods.map(f => [f.date, f.category, f.name, f.calories, f.protein, f.carbs, f.fat, f.fibre, f.missingNutrients.join("; ")]),
  ];
  return lines.map(line => line.map(cell).join(",")).join("\r\n") + "\r\n";
}
