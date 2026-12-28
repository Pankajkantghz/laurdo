import { prisma } from "../../loaders/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

export const defaultMealCategories = ["Breakfast", "Lunch", "Dinner", "Snacks"] as const;

export class MealCategoryError extends Error {}
export class DuplicateMealCategoryError extends MealCategoryError {}
export class MealCategoryNotFoundError extends MealCategoryError {}

// Serialize category changes with meal creation for the same account.
export const lockMealCategories = async (tx: Prisma.TransactionClient, userId: string) => {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))::text`;
};

export const cleanCategoryName = (value: string) =>
  value.normalize("NFKC").replace(/\s+/gu, " ").trim();

const categoryKey = (value: string) => cleanCategoryName(value).toLowerCase();

export const getMealCategories = async (userId: string) => {
  const custom = await prisma.mealCategory.findMany({
    where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { name: true },
  });
  return [...defaultMealCategories, ...custom.map(category => category.name)];
};

export const createMealCategory = async (userId: string, input: string) => {
  const name = cleanCategoryName(input);
  const normalizedName = categoryKey(name);
  if (!name || name.length > 40) throw new MealCategoryError("Enter a category name between 1 and 40 characters.");
  if (defaultMealCategories.some(category => categoryKey(category) === normalizedName)) {
    throw new DuplicateMealCategoryError("A meal category with this name already exists.");
  }
  try {
    const category = await prisma.$transaction(async tx => {
      await lockMealCategories(tx, userId);
      return tx.mealCategory.create({ data: { userId, name, normalizedName } });
    });
    return category.name;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new DuplicateMealCategoryError("A meal category with this name already exists.");
    }
    throw error;
  }
};

export const resolveMealCategory = async (userId: string, input: string, db: Prisma.TransactionClient | typeof prisma = prisma) => {
  const normalizedName = categoryKey(input);
  const standard = defaultMealCategories.find(category => categoryKey(category) === normalizedName);
  if (standard) return standard;
  const category = await db.mealCategory.findUnique({ where: { userId_normalizedName: { userId, normalizedName } } });
  if (!category) throw new MealCategoryError("Meal category not found.");
  return category.name;
};

export const deleteMealCategory = async (userId: string, input: string) => {
  const normalizedName = categoryKey(input);
  if (defaultMealCategories.some(category => categoryKey(category) === normalizedName)) throw new MealCategoryError("Default meal categories cannot be deleted.");
  return prisma.$transaction(async tx => {
    await lockMealCategories(tx, userId);
    const category = await tx.mealCategory.findUnique({ where: { userId_normalizedName: { userId, normalizedName } } });
    if (!category) throw new MealCategoryNotFoundError("Meal category not found.");
    const moved = await tx.nutritionMeal.updateMany({ where: { userId, category: category.name }, data: { category: "Snacks" } });
    await tx.mealCategory.delete({ where: { id: category.id } });
    return { name: category.name, movedEntries: moved.count };
  });
};
