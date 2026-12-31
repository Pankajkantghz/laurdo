import { missingNutrientsByDate } from "./missing-nutrients.js";
import { lockDailyLog, nutrientKeys, NutritionInputError } from "./nutrition-meals.service.js";
import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate, getDateKeyRange, utcDateKey } from "../../utils/date.js";

const toNumber = (value: unknown): number => Number(value ?? 0);

const formatNutrition = (record: {
  date: Date;
  calories: unknown;
  protein: unknown;
  carbs: unknown;
  fat: unknown;
  fibre: unknown;
  waterMl: number;
}) => ({
  date: utcDateKey(record.date),
  calories: toNumber(record.calories),
  protein: toNumber(record.protein),
  carbs: toNumber(record.carbs),
  fat: toNumber(record.fat),
  fibre: toNumber(record.fibre),
  waterMl: record.waterMl,
});

export const updateDailyNutrition = async (
  userId: string,
  dateKey: string,
  values: {
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    fibre?: number;
    waterMl?: number;
  },
) => {
  const date = dateKeyToUtcDate(dateKey);
  const record = await prisma.$transaction(async tx => {
    await lockDailyLog(tx, userId, date);
    const sums = await tx.nutritionMeal.aggregate({ where: { userId, date },
      _sum: { calories: true, protein: true, carbs: true, fat: true, fibre: true } });
    if (nutrientKeys.some(key => values[key] !== undefined && values[key]! < Number(sums._sum[key] ?? 0))) {
      throw new NutritionInputError("Daily totals cannot be less than the nutrients in your saved meals.");
    }
    return tx.dailyLog.update({ where: { userId_date: { userId, date } }, data: values });
  });
  return formatNutrition(record);
};

export type NutritionHistoryRange = "1W" | "1M" | "1Y" | "5Y" | "ALL";
export const nutritionHistoryDates = (end: string, range: NutritionHistoryRange) => {
  const endDate = dateKeyToUtcDate(end);
  const startDate = new Date(endDate);
  if (range === "1W") startDate.setUTCDate(startDate.getUTCDate() - 6);
  else if (range !== "ALL") {
    const day = startDate.getUTCDate();
    startDate.setUTCDate(1);
    startDate.setUTCMonth(startDate.getUTCMonth() - (range === "1M" ? 1 : range === "1Y" ? 12 : 60));
    const lastDay = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + 1, 0)).getUTCDate();
    startDate.setUTCDate(Math.min(day, lastDay));
  }
  return { startDate, endDate };
};

export const getNutritionHistory = async (userId: string, end: string, range: NutritionHistoryRange) => {
  const { startDate, endDate } = nutritionHistoryDates(end, range);
  const where = { userId, date: { ...(range === "ALL" ? {} : { gte: startDate }), lte: endDate } };
  const [rows, meals] = await Promise.all([
    prisma.dailyLog.findMany({ where, orderBy: { date: "asc" } }),
    prisma.nutritionMeal.findMany({ where, select: { date: true, missingNutrients: true } }),
  ]);
  const missingByDay = missingNutrientsByDate(meals);
  const from = range === "ALL" ? (rows[0] ? utcDateKey(rows[0].date) : end) : utcDateKey(startDate);
  const byDate = new Map(rows.map(row => [utcDateKey(row.date), formatNutrition(row)]));
  return { entries: getDateKeyRange(from, end).map(date => ({
    ...(byDate.get(date) ?? { date, calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, waterMl: 0 }),
    hasLog: byDate.has(date),
    missingNutrients: [...(missingByDay.get(date) ?? [])],
  })) };
};

/** A week counts when at least one meal or nonzero nutrition total was logged. */
export const getNutritionStreak = async (userId: string, selected: string, today: string) => {
  const [logs, meals] = await Promise.all([
    prisma.dailyLog.findMany({ where: { userId, OR: [
      { calories: { gt: 0 } }, { protein: { gt: 0 } }, { carbs: { gt: 0 } },
      { fat: { gt: 0 } }, { fibre: { gt: 0 } }, { waterMl: { gt: 0 } },
    ] }, select: { date: true } }),
    prisma.nutritionMeal.findMany({ where: { userId }, distinct: ["date"], select: { date: true } }),
  ]);
  const days = new Set([...logs, ...meals].map(row => utcDateKey(row.date)).filter(day => day <= today));
  const monday = (day: string) => {
    const value = dateKeyToUtcDate(day);
    value.setUTCDate(value.getUTCDate() - (value.getUTCDay() + 6) % 7);
    return value.getTime();
  };
  const week = 7 * 86400000;
  const weeks = new Set([...days].map(monday));
  let cursor = monday(today);
  if (!weeks.has(cursor)) cursor -= week;
  let streak = 0;
  while (weeks.has(cursor)) { streak++; cursor -= week; }
  const selectedWeek = monday(selected);
  return { weeks: streak, loggedDates: [...days].filter(day => monday(day) === selectedWeek) };
};
