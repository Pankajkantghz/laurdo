import { utcDateKey, getDateKeyRange } from "../../../utils/date.js";

type NutritionRow = {
  date: Date;
  calories: unknown;
  protein: unknown;
  carbs: unknown;
  fat: unknown;
  fibre: unknown;
  waterMl: number;
};

const toNumber = (value: unknown): number => Number(value ?? 0);

const formatNutrition = (record: NutritionRow) => ({
  date: utcDateKey(record.date),
  calories: toNumber(record.calories),
  protein: toNumber(record.protein),
  carbs: toNumber(record.carbs),
  fat: toNumber(record.fat),
  fibre: toNumber(record.fibre),
  waterMl: record.waterMl,
});

const emptyNutrition = (date: string) => ({
  date,
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fibre: 0,
  waterMl: 0,
});

export const buildNutritionAnalytics = (
  todayRecord: NutritionRow,
  records: NutritionRow[],
  from: string,
  to: string,
) => {
  const nutritionByDate = new Map(
    records.map((record) => [utcDateKey(record.date), formatNutrition(record)]),
  );
  const entries = getDateKeyRange(from, to).map(
    (date) => nutritionByDate.get(date) ?? emptyNutrition(date),
  );
  const fields = [
    "calories",
    "protein",
    "carbs",
    "fat",
    "fibre",
    "waterMl",
  ] as const;
  const totals = Object.fromEntries(
    fields.map((field) => [
      field,
      entries.reduce((sum, entry) => sum + entry[field], 0),
    ]),
  );
  const averages = Object.fromEntries(
    fields.map((field) => [field, totals[field] / entries.length]),
  );
  return {
    dailyNutrition: formatNutrition(todayRecord),
    nutritionHistory: {
      from,
      to,
      days: entries.length,
      totals,
      averages,
      entries,
    },
  };
};
