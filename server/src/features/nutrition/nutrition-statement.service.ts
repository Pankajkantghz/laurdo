import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate, utcDateKey } from "../../utils/date.js";
import { missingNutrientsByDate } from "./missing-nutrients.js";
import { nutritionHistoryDates, type NutritionHistoryRange } from "./nutrition.service.js";

const nutrients = (row: { calories: unknown; protein: unknown; carbs: unknown; fat: unknown; fibre: unknown }) => ({
  calories: Number(row.calories), protein: Number(row.protein), carbs: Number(row.carbs),
  fat: Number(row.fat), fibre: Number(row.fibre),
});

export async function getNutritionStatement(userId: string, end: string, range: NutritionHistoryRange) {
  const { startDate, endDate } = nutritionHistoryDates(end, range);
  return buildNutritionStatement(userId, utcDateKey(endDate), range === "ALL" ? undefined : utcDateKey(startDate));
}

export async function buildNutritionStatement(userId: string, end: string, start?: string) {
  const where = { userId, date: { ...(start ? { gte: dateKeyToUtcDate(start) } : {}), lte: dateKeyToUtcDate(end) } };
  const [logs, meals] = await Promise.all([
    prisma.dailyLog.findMany({ where, orderBy: { date: "asc" } }),
    prisma.nutritionMeal.findMany({ where, orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }] }),
  ]);
  const missing = missingNutrientsByDate(meals);
  const days = logs.map(log => ({
    date: utcDateKey(log.date), ...nutrients(log), waterMl: log.waterMl,
    missingNutrients: [...(missing.get(utcDateKey(log.date)) ?? [])],
  }));
  const foods = meals.map(meal => ({
    date: utcDateKey(meal.date), category: meal.category, name: meal.name, ...nutrients(meal),
    missingNutrients: Array.isArray(meal.missingNutrients) ? meal.missingNutrients.filter((key): key is string => typeof key === "string") : [],
  }));
  const from = start ?? [days[0]?.date, foods[0]?.date].filter((date): date is string => Boolean(date)).sort()[0] ?? end;
  const summary = days.reduce((total, day) => ({
    calories: total.calories + day.calories, protein: total.protein + day.protein,
    carbs: total.carbs + day.carbs, fat: total.fat + day.fat, fibre: total.fibre + day.fibre,
    waterMl: total.waterMl + day.waterMl,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, waterMl: 0 });
  return { from, to: end, summary, days, foods };
}
