import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate, getDateKeyRange, utcDateKey } from "../../utils/date.js";

const toNumber = (value: unknown): number => Number(value ?? 0);

const formatNutrition = (record: {
  date: Date;
  calories: number;
  protein: unknown;
  carbs: unknown;
  fat: unknown;
  fibre: unknown;
  waterMl: number;
}) => ({
  date: utcDateKey(record.date),
  calories: record.calories,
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
  const record = await prisma.dailyLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, ...values },
    update: values,
  });
  return formatNutrition(record);
};

export const getNutritionHistory = async (userId: string, end: string, range: "1W" | "1M" | "1Y" | "5Y" | "ALL") => {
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
  const rows = await prisma.dailyLog.findMany({ where: { userId, date: { ...(range === "ALL" ? {} : { gte: startDate }), lte: endDate } }, orderBy: { date: "asc" } });
  const from = range === "ALL" ? (rows[0] ? utcDateKey(rows[0].date) : end) : utcDateKey(startDate);
  const byDate = new Map(rows.map(row => [utcDateKey(row.date), formatNutrition(row)]));
  return { entries: getDateKeyRange(from, end).map(date => byDate.get(date) ?? { date, calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, waterMl: 0 }) };
};
