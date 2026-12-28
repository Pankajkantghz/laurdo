import { Prisma } from "../../generated/prisma/client.js";
import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { dateKeyInTimeZone } from "../../utils/date.js";
import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate } from "../../utils/date.js";
import { getFood } from "./food-search.service.js";
import { scaleFood } from "./food-catalog.service.js";
import { addMeal, getMeals, repeatYesterdayMeal, updateMeal, type MealEdit, DuplicateRequestError, NutritionInputError, PreviousMealNotFoundError } from "./nutrition-meals.service.js";
import { createMealCategory, deleteMealCategory, getMealCategories, resolveMealCategory, MealCategoryError, DuplicateMealCategoryError, MealCategoryNotFoundError } from "./meal-categories.service.js";
import { calculateServing, ServingError } from "./servings.js";
import { nutrientUnits } from "./nutrients.js";

const addInput = z.object({
  foodId: z.string().regex(/^\d{1,30}$/),
  category: z.string().trim().min(1).max(40),
  date: dateSchema.optional(),
  servingId: z.string().min(1).max(80),
  quantity: z.number().finite().positive().max(5000),
  requestId: z.uuid(),
}).strict();
const editCommon = { category: z.string().trim().min(1).max(40), date: dateSchema.optional() };
const editInput = z.discriminatedUnion("kind", [
  z.object({ ...editCommon, kind: z.literal("food"), servingId: z.string().min(1).max(80), quantity: z.number().finite().positive().max(5000),
    foodId: z.string().regex(/^\d{1,30}$/).optional(), expectedFoodId: z.string().regex(/^\d{1,30}$/).optional()
  }).strict().refine(value => !!value.foodId === !!value.expectedFoodId, "Provide both food IDs to replace a food."),
  z.object({ ...editCommon, kind: z.literal("recipe"), quantity: z.number().finite().positive().max(5000) }).strict(),
  z.object({ ...editCommon, kind: z.literal("manual"), name: z.string().trim().min(1).max(120), calories: z.number().finite().min(0).max(100000),
    protein: z.number().finite().min(0).max(9999.99), carbs: z.number().finite().min(0).max(9999.99), fat: z.number().finite().min(0).max(9999.99), fibre: z.number().finite().min(0).max(9999.99) }).strict(),
]);

export default (app: Router) => {
  const route = Router();
  app.use("/meals", route);

  route.get("/categories", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: await getMealCategories(userId) });
    } catch (error) { next(error); }
  });

  route.post("/categories", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const parsed = z.object({ name: z.string().trim().min(1).max(40) }).strict().safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a category name between 1 and 40 characters." }); return; }
      const name = await createMealCategory(userId, parsed.data.name);
      res.setHeader("Cache-Control", "no-store");
      res.status(201).json({ data: { name } });
    } catch (error) {
      if (error instanceof DuplicateMealCategoryError) { res.status(409).json({ message: error.message }); return; }
      if (error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.delete("/categories/:name", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = z.string().trim().min(1).max(40).safeParse(req.params.name);
      if (!parsed.success) { res.status(400).json({ message: "Invalid meal category." }); return; }
      const result = await deleteMealCategory(userId, parsed.data);
      res.setHeader("Cache-Control", "no-store"); res.json({ data: result });
    } catch (error) {
      if (error instanceof MealCategoryNotFoundError) { res.status(404).json({ message: error.message }); return; }
      if (error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.get("/recent-foods", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const rows = await prisma.nutritionMeal.findMany({
        where: { userId, foodId: { not: null } }, distinct: ["foodId"],
        orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10,
        select: { id: true, date: true, category: true, foodId: true, serving: true, calories: true, missingNutrients: true },
      });
      const foods = await Promise.all(rows.map(row => getFood(row.foodId!)));
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: foods.flatMap((food, index) => food ? [{ ...food, recentLog: {
        id: rows[index].id, date: rows[index].date.toISOString().slice(0, 10), category: rows[index].category,
        serving: rows[index].serving,
        calories: Array.isArray(rows[index].missingNutrients) && rows[index].missingNutrients.includes("calories") ? null : Number(rows[index].calories),
      } }] : []) });
    } catch (error) { next(error); }
  });

  route.post("/repeat-yesterday", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = z.object({ category: z.string().trim().min(1).max(40), date: dateSchema.optional(), requestId: z.uuid() }).strict().safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Enter a valid meal, date and request ID." }); return; }
      const category = await resolveMealCategory(userId, input.data.category);
      const date = input.data.date ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const meals = await repeatYesterdayMeal(userId, date, category, input.data.requestId);
      res.setHeader("Cache-Control", "no-store"); res.status(201).json({ data: meals });
    } catch (error) {
      if (error instanceof DuplicateRequestError) { res.status(409).json({ message: error.message }); return; }
      if (error instanceof PreviousMealNotFoundError) { res.status(404).json({ message: error.message }); return; }
      if (error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.put("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = z.uuid().safeParse(req.params.id), input = editInput.safeParse(req.body);
      if (!id.success || !input.success) { res.status(400).json({ message: "Enter a valid meal and amount." }); return; }
      const date = input.data.date ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const category = await resolveMealCategory(userId, input.data.category);
      let edit: MealEdit;
      if (input.data.kind === "food") {
        const current = await prisma.nutritionMeal.findFirst({ where: { id: id.data, userId, date: dateKeyToUtcDate(date) }, select: { foodId: true } });
        if (!current) { res.status(404).json({ message: "Meal not found." }); return; }
        if (!current.foodId) throw new NutritionInputError("This entry is not a catalog food.");
        if (input.data.expectedFoodId && input.data.expectedFoodId !== current.foodId) {
          res.status(409).json({ message: "This food entry has changed. Reopen it and try again." }); return;
        }
        const food = await getFood(input.data.foodId ?? current.foodId);
        if (!food) { res.status(404).json({ message: "Food not found." }); return; }
        const calculated = calculateServing(food, input.data.servingId, input.data.quantity);
        edit = { kind: "food", foodId: food.id, previousFoodId: current.foodId, values: { ...scaleFood(food, calculated.basisAmount), category,
          grams: calculated.grams, volumeMl: calculated.volumeMl, serving: calculated.serving,
          nutritionSnapshot: { nutrients: calculated.nutrients, units: calculated.nutrientUnits, source: food.source, basisUnit: calculated.basisUnit } } };
      } else if (input.data.kind === "manual") {
        const { name, calories, protein, carbs, fat, fibre } = input.data;
        edit = { kind: "manual", values: { category, name, calories, protein, carbs, fat, fibre } };
      } else edit = { kind: "recipe", category, quantity: input.data.quantity };
      const result = await updateMeal(userId, date, id.data, edit);
      if (!result) { res.status(404).json({ message: "Meal not found." }); return; }
      res.setHeader("Cache-Control", "no-store"); res.json({ data: result });
    } catch (error) {
      if (error instanceof ServingError || error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.post("/add-food", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const input = addInput.safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Enter a valid food, meal, serving, quantity and request ID." }); return; }
      const { foodId, servingId, quantity, requestId } = input.data;
      const category = await resolveMealCategory(userId, input.data.category);
      const date = input.data.date ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const fingerprint = JSON.stringify([foodId, category, date, servingId, quantity]);
      const previous = await prisma.nutritionMeal.findUnique({ where: { userId_requestId: { userId, requestId } } });
      if (previous) {
        if (previous.requestFingerprint !== fingerprint) { res.status(409).json({ message: "This request ID was already used for a different meal." }); return; }
        const saved = (await getMeals(userId, date)).find(meal => meal.id === previous.id);
        res.setHeader("Cache-Control", "no-store");
        res.status(201).json({ data: saved }); return;
      }
      const food = await getFood(foodId);
      if (!food) { res.status(404).json({ message: "Food not found." }); return; }
      const calculated = calculateServing(food, servingId, quantity);
      const values = scaleFood(food, calculated.basisAmount);
      const result = await addMeal(userId, date, {
        ...values, category, grams: calculated.grams, volumeMl: calculated.volumeMl,
        serving: calculated.serving,
        nutritionSnapshot: { nutrients: calculated.nutrients, units: calculated.nutrientUnits, source: food.source, basisUnit: calculated.basisUnit },
        requestId, requestFingerprint: fingerprint,
      });
      res.setHeader("Cache-Control", "no-store");
      res.status(201).json({ data: result });
    } catch (error) {
      if (error instanceof DuplicateRequestError) { res.status(409).json({ message: error.message }); return; }
      if (error instanceof ServingError || error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.get("/daily-summary", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = dateSchema.safeParse(req.query.date ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone")));
      if (!date.success) { res.status(400).json({ message: "Invalid date." }); return; }
      const [meals, daily] = await Promise.all([
        getMeals(userId, date.data),
        prisma.dailyLog.findUnique({ where: { userId_date: { userId, date: dateKeyToUtcDate(date.data) } } }),
      ]);
      const manuallyLogged = ["calories", "protein", "carbs", "fat", "fibre"].some(key => {
        const nutrient = key as "calories" | "protein" | "carbs" | "fat" | "fibre";
        return Number(daily?.[nutrient] ?? 0) > meals.reduce((sum, meal) => sum + meal[nutrient], 0) + 0.000001;
      });
      const keys = Object.keys(nutrientUnits).filter(key => !["calories", "protein", "carbs", "fat", "fibre"].includes(key));
      const nutrients = Object.fromEntries(keys.map(key => {
        const known = meals.map(meal => (meal.micronutrients as Record<string, number | null> | null)?.[key])
          .filter((value): value is number => typeof value === "number");
        return [key, { value: known.length ? known.reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).toNumber() : null, partial: known.length < meals.length || manuallyLogged, unit: nutrientUnits[key as keyof typeof nutrientUnits] }];
      }));
      const totals = {
        ...Object.fromEntries(["calories", "protein", "carbs", "fat", "fibre"].map(key =>
          [key, Number(daily?.[key as "calories" | "protein" | "carbs" | "fat" | "fibre"] ?? 0)])),
        waterMl: daily?.waterMl ?? 0,
      };
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: { date: date.data, totals, missingNutrients: [...new Set(meals.flatMap(meal => Array.isArray(meal.missingNutrients) ? meal.missingNutrients : []))], nutrients, meals } });
    } catch (error) { next(error); }
  });
};
