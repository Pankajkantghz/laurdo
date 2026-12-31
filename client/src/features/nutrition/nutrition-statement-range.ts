import type { NutritionHistorySelection } from "./DailyNutritionHistory";

export function nutritionStatementLink({ range, endDate }: NutritionHistorySelection) {
  if (range === "ALL") return `/insights/nutrition/statement?all=1&to=${endDate}`;
  const start = new Date(endDate + "T00:00:00Z");
  if (range === "1W") start.setUTCDate(start.getUTCDate() - 6);
  else {
    const day = start.getUTCDate();
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - (range === "1M" ? 1 : range === "1Y" ? 12 : 60));
    const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
    start.setUTCDate(Math.min(day, last));
  }
  return `/insights/nutrition/statement?from=${start.toISOString().slice(0, 10)}&to=${endDate}`;
}
