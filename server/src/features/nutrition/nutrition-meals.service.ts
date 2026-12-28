import { prisma } from "../../loaders/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { dateKeyToUtcDate } from "../../utils/date.js";
import { randomUUID } from "node:crypto";
import { lockMealCategories, resolveMealCategory } from "./meal-categories.service.js";

export const nutrientKeys = ["calories", "protein", "carbs", "fat", "fibre"] as const;
export type MealValues = Record<(typeof nutrientKeys)[number], number>;
export type NewMeal = MealValues & {
  category: string;
  name: string;
  foodId?: string;
  grams?: number | null;
  volumeMl?: number | null;
  serving?: Prisma.InputJsonValue;
  nutritionSnapshot?: Prisma.InputJsonValue;
  requestId?: string;
  requestFingerprint?: string;
  micronutrients?: Record<string, number | null>;
  missingNutrients?: string[];
};
export class NutritionInputError extends Error {}
export class DuplicateRequestError extends Error {}
export class PreviousMealNotFoundError extends Error {}

export type MealEdit =
  | { kind: "food"; foodId: string; previousFoodId?: string; values: NewMeal }
  | { kind: "manual"; values: MealValues & { name: string; category: string } }
  | { kind: "recipe"; category: string; quantity: number };

const formatMeal = (meal: {
  id: string; category: string; name: string; calories: unknown; protein: unknown;
  carbs: unknown; fat: unknown; fibre: unknown; foodId: string | null;
  grams: unknown; volumeMl: unknown; serving: unknown; nutritionSnapshot: unknown;
  micronutrients: unknown; missingNutrients: unknown; requestFingerprint: string | null;
}) => ({
  id: meal.id, category: meal.category, name: meal.name, calories: Number(meal.calories),
  protein: Number(meal.protein), carbs: Number(meal.carbs), fat: Number(meal.fat), fibre: Number(meal.fibre),
  foodId: meal.foodId, grams: meal.grams == null ? null : Number(meal.grams),
  volumeMl: meal.volumeMl == null ? null : Number(meal.volumeMl), serving: meal.serving,
  nutritionSnapshot: meal.nutritionSnapshot, micronutrients: meal.micronutrients, missingNutrients: meal.missingNutrients,
});

// Lock the day's aggregate so food additions, deletions, and manual edits remain consistent.
export const lockDailyLog = async (tx: Prisma.TransactionClient, userId: string, date: Date) => {
  await tx.dailyLog.upsert({ where: { userId_date: { userId, date } }, create: { userId, date }, update: {} });
  await tx.$queryRaw`SELECT id FROM daily_logs WHERE user_id = ${userId} AND date = ${date}::date FOR UPDATE`;
};

export const getMeals = async (userId: string, dateKey: string) => {
  const rows = await prisma.nutritionMeal.findMany({
    where: { userId, date: dateKeyToUtcDate(dateKey) }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(formatMeal);
};

export const addMeal = async (userId: string, dateKey: string, values: NewMeal) => {
  const date = dateKeyToUtcDate(dateKey);
  try {
    return await prisma.$transaction(async tx => {
      await lockMealCategories(tx, userId);
      await resolveMealCategory(userId, values.category, tx);
      await lockDailyLog(tx, userId, date);
      if (values.requestId) {
        const existing = await tx.nutritionMeal.findUnique({ where: { userId_requestId: { userId, requestId: values.requestId } } });
        if (existing) {
          if (existing.requestFingerprint !== values.requestFingerprint) throw new DuplicateRequestError("This request ID was already used for a different meal.");
          return formatMeal(existing);
        }
      }
      const log = await tx.dailyLog.findUniqueOrThrow({ where: { userId_date: { userId, date } } });
      if (Number(log.calories) + values.calories > 999999999999 ||
        (["protein", "carbs", "fat", "fibre"] as const).some(key => Number(log[key]) + values[key] > 999999999999)) {
        throw new NutritionInputError("Daily nutrition totals exceed the supported range.");
      }
      const meal = await tx.nutritionMeal.create({ data: { userId, date, ...values } });
      await tx.dailyLog.update({ where: { userId_date: { userId, date } }, data: {
        calories: { increment: values.calories }, protein: { increment: values.protein },
        carbs: { increment: values.carbs }, fat: { increment: values.fat }, fibre: { increment: values.fibre },
      } });
      return formatMeal(meal);
    });
  } catch (error) {
    if (values.requestId && typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const existing = await prisma.nutritionMeal.findUnique({ where: { userId_requestId: { userId, requestId: values.requestId } } });
      if (existing) {
        if (existing.requestFingerprint !== values.requestFingerprint) throw new DuplicateRequestError("This request ID was already used for a different meal.");
        return formatMeal(existing);
      }
    }
    throw error;
  }
};

export const removeMeal = async (userId: string, dateKey: string, id: string) => {
  const date = dateKeyToUtcDate(dateKey);
  return prisma.$transaction(async tx => {
    const exists = await tx.nutritionMeal.findFirst({ where: { id, userId, date }, select: { id: true } });
    if (!exists) return false;
    await lockDailyLog(tx, userId, date);
    const meal = await tx.nutritionMeal.findFirst({ where: { id, userId, date } });
    if (!meal) return false;
    await tx.nutritionMeal.delete({ where: { id } });
    await tx.dailyLog.update({ where: { userId_date: { userId, date } }, data: {
      calories: { decrement: meal.calories }, protein: { decrement: meal.protein },
      carbs: { decrement: meal.carbs }, fat: { decrement: meal.fat }, fibre: { decrement: meal.fibre },
    } });
    return true;
  });
};

/** Replace one entry and adjust the day's existing totals in the same transaction. */
export const updateMeal = async (userId: string, dateKey: string, id: string, edit: MealEdit) => {
  const date = dateKeyToUtcDate(dateKey);
  return prisma.$transaction(async tx => {
    await lockMealCategories(tx, userId);
    const category = await resolveMealCategory(userId, edit.kind === "recipe" ? edit.category : edit.values.category, tx);
    const exists = await tx.nutritionMeal.findFirst({ where: { id, userId, date }, select: { id: true } });
    if (!exists) return null;
    await lockDailyLog(tx, userId, date);
    const old = await tx.nutritionMeal.findFirst({ where: { id, userId, date } });
    if (!old) return null;
    const snapshot = old.nutritionSnapshot && typeof old.nutritionSnapshot === "object" && !Array.isArray(old.nutritionSnapshot) ? old.nutritionSnapshot : null;
    const isRecipe = snapshot?.source === "recipe";
    let changes: Prisma.NutritionMealUpdateInput;
    let values: Record<typeof nutrientKeys[number], Prisma.Decimal>;
    if (edit.kind === "food") {
      if (!old.foodId || old.foodId !== (edit.previousFoodId ?? edit.foodId)) throw new NutritionInputError("This food entry has changed. Reopen it and try again.");
      values = Object.fromEntries(nutrientKeys.map(key => [key, new Prisma.Decimal(edit.values[key])])) as typeof values;
      changes = { category, foodId: edit.foodId, name: edit.values.name, grams: edit.values.grams ?? null, volumeMl: edit.values.volumeMl ?? null,
        ...Object.fromEntries(nutrientKeys.map(key => [key, values[key]])),
        serving: edit.values.serving ?? Prisma.DbNull, nutritionSnapshot: edit.values.nutritionSnapshot ?? Prisma.DbNull,
        micronutrients: edit.values.micronutrients ?? Prisma.DbNull, missingNutrients: edit.values.missingNutrients ?? Prisma.DbNull };
    } else if (edit.kind === "manual") {
      if (old.foodId || isRecipe) throw new NutritionInputError("This entry cannot be edited as a manual meal.");
      values = Object.fromEntries(nutrientKeys.map(key => [key, new Prisma.Decimal(edit.values[key])])) as typeof values;
      changes = { category, name: edit.values.name, ...Object.fromEntries(nutrientKeys.map(key => [key, values[key]])) };
    } else {
      if (!isRecipe || !snapshot) throw new NutritionInputError("This entry is not a recipe.");
      const oldServing = old.serving && typeof old.serving === "object" && !Array.isArray(old.serving) ? old.serving : null;
      const oldQuantity = typeof oldServing?.quantity === "number" && oldServing.quantity > 0 ? oldServing.quantity : 1;
      const base = snapshot.nutrients && typeof snapshot.nutrients === "object" && !Array.isArray(snapshot.nutrients) ? snapshot.nutrients : {};
      values = Object.fromEntries(nutrientKeys.map(key => [key, typeof base[key] === "number" ? new Prisma.Decimal(base[key] as number).mul(edit.quantity) : old[key].div(oldQuantity).mul(edit.quantity)])) as typeof values;
      const micronutrients = Object.fromEntries(Object.entries(base).filter(([key]) => !(nutrientKeys as readonly string[]).includes(key)).map(([key, value]) => [key, typeof value === "number" ? new Prisma.Decimal(value).mul(edit.quantity).toNumber() : null]));
      changes = { category, ...Object.fromEntries(nutrientKeys.map(key => [key, values[key]])), micronutrients,
        serving: { id: "recipe-serving", label: "1 serving", quantity: edit.quantity, source: "recipe" } };
    }
    const log = await tx.dailyLog.findUniqueOrThrow({ where: { userId_date: { userId, date } } });
    const adjusted = Object.fromEntries(nutrientKeys.map(key => [key, new Prisma.Decimal(log[key]).minus(old[key]).plus(values[key])])) as Record<typeof nutrientKeys[number], Prisma.Decimal>;
    if (nutrientKeys.some(key => adjusted[key].lt(0) || adjusted[key].gt("999999999999"))) throw new NutritionInputError("Daily nutrition totals would be out of range.");
    const updated = await tx.nutritionMeal.update({ where: { id }, data: changes });
    await tx.dailyLog.update({ where: { userId_date: { userId, date } }, data: adjusted });
    return formatMeal(updated);
  });
};

/** Copy yesterday's recorded entries without recalculating their nutrition. */
export const repeatYesterdayMeal = async (userId: string, dateKey: string, category: string, requestId: string) => {
  const date = dateKeyToUtcDate(dateKey);
  const yesterday = new Date(date);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const fingerprint = JSON.stringify([dateKey, category]);
  const existingResult = async (operation: { fingerprint: string; mealIds: Prisma.JsonValue }) => {
    if (operation.fingerprint !== fingerprint) throw new DuplicateRequestError("This request ID was already used for another repeat.");
    const ids = Array.isArray(operation.mealIds) ? operation.mealIds.filter((id): id is string => typeof id === "string") : [];
    return (await prisma.nutritionMeal.findMany({ where: { userId, id: { in: ids } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(formatMeal);
  };
  try {
    const result = await prisma.$transaction(async tx => {
      await lockMealCategories(tx, userId);
      await resolveMealCategory(userId, category, tx);
      await lockDailyLog(tx, userId, date);
      const existing = await tx.mealRepeatOperation.findUnique({ where: { userId_requestId: { userId, requestId } } });
      if (existing) {
        if (existing.fingerprint !== fingerprint) throw new DuplicateRequestError("This request ID was already used for another repeat.");
        const ids = Array.isArray(existing.mealIds) ? existing.mealIds.filter((id): id is string => typeof id === "string") : [];
        return (await tx.nutritionMeal.findMany({ where: { userId, id: { in: ids } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(formatMeal);
      }
      const source = await tx.nutritionMeal.findMany({ where: { userId, date: yesterday, category }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      if (!source.length) throw new PreviousMealNotFoundError("There are no entries for this meal on the previous day.");
      const totals = Object.fromEntries(nutrientKeys.map(key => [key, source.reduce((sum, meal) => sum.plus(meal[key]), new Prisma.Decimal(0))])) as Record<typeof nutrientKeys[number], Prisma.Decimal>;
      const log = await tx.dailyLog.findUniqueOrThrow({ where: { userId_date: { userId, date } } });
      if (nutrientKeys.some(key => new Prisma.Decimal(log[key]).plus(totals[key]).gt("999999999999"))) throw new NutritionInputError("Daily nutrition totals exceed the supported range.");
      const ids = source.map(() => randomUUID());
      await tx.nutritionMeal.createMany({ data: source.map((meal, index) => ({
        id: ids[index], userId, date, category, name: meal.name, foodId: meal.foodId, grams: meal.grams, volumeMl: meal.volumeMl,
        calories: meal.calories, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, fibre: meal.fibre,
        ...(meal.serving === null ? {} : { serving: meal.serving as Prisma.InputJsonValue }),
        ...(meal.nutritionSnapshot === null ? {} : { nutritionSnapshot: meal.nutritionSnapshot as Prisma.InputJsonValue }),
        ...(meal.micronutrients === null ? {} : { micronutrients: meal.micronutrients as Prisma.InputJsonValue }),
        ...(meal.missingNutrients === null ? {} : { missingNutrients: meal.missingNutrients as Prisma.InputJsonValue }),
      })) });
      await tx.dailyLog.update({ where: { userId_date: { userId, date } }, data: Object.fromEntries(nutrientKeys.map(key => [key, { increment: totals[key] }])) });
      await tx.mealRepeatOperation.create({ data: { userId, requestId, fingerprint, mealIds: ids } });
      return (await tx.nutritionMeal.findMany({ where: { userId, id: { in: ids } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(formatMeal);
    });
    return result;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.mealRepeatOperation.findUnique({ where: { userId_requestId: { userId, requestId } } });
      if (existing) return existingResult(existing);
    }
    throw error;
  }
};
