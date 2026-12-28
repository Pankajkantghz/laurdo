import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";

const url = process.env.NUTRITION_TEST_DATABASE_URL;

it.skipIf(!url)("keeps meal and daily totals in sync without changing other users", async () => {
  const parsed = new URL(url!);
  if (!["127.0.0.1", "localhost"].includes(parsed.hostname) || parsed.pathname !== "/laurdo_nutrition_test" || parsed.search) {
    throw new Error("Use an isolated local laurdo_nutrition_test database.");
  }
  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = "nutrition-test-only";
  const { prisma } = await import("../src/loaders/prisma");
  const { addMeal, getMeals, removeMeal } = await import("../src/features/nutrition/nutrition-meals.service");
  const { updateDailyNutrition } = await import("../src/features/nutrition/nutrition.service");
  const id = randomUUID();
  const date = "2026-12-27";
  try {
    await prisma.user.create({ data: { id, email: `${id}@example.invalid`, name: "Nutrition test", passwordHash: "test" } });
    await updateDailyNutrition(id, date, { calories: 100, waterMl: 250 });
    const meal = await addMeal(id, date, { category: "Breakfast", name: "Oats", calories: 200, protein: 6.5, carbs: 30, fat: 4, fibre: 3 });
    expect(await getMeals(id, date)).toHaveLength(1);
    expect(await getMeals(randomUUID(), date)).toHaveLength(0);
    await expect(updateDailyNutrition(id, date, { calories: 199 })).rejects.toThrow("cannot be less");
    const log = () => prisma.dailyLog.findFirstOrThrow({ where: { userId: id } });
    expect(Number((await log()).calories)).toBe(300);
    expect((await log()).waterMl).toBe(250);
    expect(await removeMeal(randomUUID(), date, meal.id)).toBe(false);
    expect(await removeMeal(id, date, meal.id)).toBe(true);
    expect(await removeMeal(id, date, meal.id)).toBe(false);
    expect(Number((await log()).calories)).toBe(100);
    expect((await log()).waterMl).toBe(250);
    expect(await getMeals(id, date)).toHaveLength(0);
  } finally {
    await prisma.user.deleteMany({ where: { id } });
    await prisma.$disconnect();
  }
});
