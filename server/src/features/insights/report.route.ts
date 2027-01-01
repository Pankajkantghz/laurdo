import { getDailySteps, updateDailySteps, getStepHistory, syncDeviceSteps } from "../runs/steps.service";
import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";

import { isAuth } from "../../api/middlewares/isAuth";
import { getProgressReport } from "./progress-report.service";
import { getTrainingStatement } from "./training-statement.service.js";
import { buildNutritionStatement, getNutritionStatement } from "../nutrition/nutrition-statement.service.js";
import { addMeal, getMeals, removeMeal, NutritionInputError } from "../nutrition/nutrition-meals.service.js";
import { resolveMealCategory, MealCategoryError } from "../nutrition/meal-categories.service.js";
import { getFood, searchFoodCatalog } from "../nutrition/food-search.service.js";
import { scaleFood } from "../nutrition/food-catalog.service.js";
import { getNutritionHistory, getNutritionStreak, updateDailyNutrition } from "../nutrition/nutrition.service";
import { dateKeyInTimeZone } from "../../utils/date.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const nutritionSchema = z
  .object({
    calories: z.number().min(0).max(999999999999).optional(),
    protein: z.number().min(0).max(9999.99).optional(),
    carbs: z.number().min(0).max(9999.99).optional(),
    fat: z.number().min(0).max(9999.99).optional(),
    fibre: z.number().min(0).max(9999.99).optional(),
    waterMl: z.number().int().min(0).optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one nutrition field is required",
  );

const getDate = (value: unknown, res: Response, timeZone?: string): string | null => {
  if (value === undefined) return dateKeyInTimeZone(new Date(), timeZone);
  const parsed = dateSchema.safeParse(value);
  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid date; use YYYY-MM-DD",
      errors: z.treeifyError(parsed.error),
    });
    return null;
  }
  return parsed.data;
};

/** The report endpoint combines feature data for a selected date range. Analytics helpers calculate each activity summary separately. */
export default (app: Router) => {
  const route = Router();
  app.use("/reports", route);

  route.get("/nutrition/statement", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      if (req.query.from !== undefined || req.query.to !== undefined) {
        const dates = z.object({ from: dateSchema, to: dateSchema })
          .refine(value => value.from <= value.to).safeParse(req.query);
        if (!dates.success) { res.status(400).json({ message: "Choose a valid date range." }); return; }
        res.json({ data: await buildNutritionStatement(userId, dates.data.to, dates.data.from) });
        return;
      }
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      const range = z.enum(["1W", "1M", "1Y", "5Y", "ALL"]).safeParse(req.query.range ?? "1M");
      if (!range.success) { res.status(400).json({ message: "Invalid nutrition range." }); return; }
      res.json({ data: await getNutritionStatement(userId, date, range.data) });
    } catch (error) { next(error); }
  });

  route.get("/training-statement", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const dates = z.object({ from: dateSchema, to: dateSchema })
        .refine(value => value.from <= value.to, "From date must be on or before To date.")
        .safeParse(req.query);
      if (!dates.success) { res.status(400).json({ message: "Choose a valid date range." }); return; }
      res.json({ data: await getTrainingStatement(userId, dates.data.from, dates.data.to, req.get("X-Time-Zone")) });
    } catch (error) { next(error); }
  });

  const mealSchema = z.object({
    category: z.string().trim().min(1).max(40), name: z.string().trim().min(1).max(120),
    calories: z.number().int().min(0).max(100000),
    protein: z.number().min(0).max(9999.99), carbs: z.number().min(0).max(9999.99),
    fat: z.number().min(0).max(9999.99), fibre: z.number().min(0).max(9999.99),
  });

  route.get("/nutrition/foods", isAuth, async (req, res, next) => {
    try {
      const query = z.string().trim().max(100).safeParse(req.query.q ?? "");
      const offset = z.coerce.number().int().min(0).max(10000000).safeParse(req.query.offset ?? 0);
      if (!query.success || !offset.success) { res.status(400).json({ message: "Invalid search." }); return; }
      res.json({ data: await searchFoodCatalog(query.data, offset.data, 30) });
    } catch (error) { next(error); }
  });

  route.get("/nutrition/meals", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      res.json({ data: await getMeals(userId, date) });
    } catch (error) { next(error); }
  });

  route.post("/nutrition/meals", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      if (req.body?.foodId !== undefined) {
        const parsed = z.object({
          category: z.string().trim().min(1).max(40),
          foodId: z.string().min(1).max(30),
          grams: z.number().positive().max(5000).multipleOf(0.01),
        }).safeParse(req.body);
        if (!parsed.success) { res.status(400).json({ message: "Enter a valid food and weight." }); return; }
        const category = await resolveMealCategory(userId, parsed.data.category);
        const food = await getFood(parsed.data.foodId);
        if (!food) { res.status(404).json({ message: "Food not found." }); return; }
        if (food.basisUnit !== "g") { res.status(400).json({ message: "Weight conversion is unavailable. Choose a supported serving." }); return; }
        res.status(201).json({ data: await addMeal(userId, date, { category, ...scaleFood(food, parsed.data.grams) }) });
        return;
      }
      const parsed = mealSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a valid meal and nutrient amounts." }); return; }
      const category = await resolveMealCategory(userId, parsed.data.category);
      res.status(201).json({ data: await addMeal(userId, date, { ...parsed.data, category }) });
    } catch (error) {
      if (error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });

  route.delete("/nutrition/meals/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      if (typeof req.params.id !== "string") { res.status(400).json({ message: "Invalid meal ID." }); return; }
      if (!await removeMeal(userId, date, req.params.id)) { res.status(404).json({ message: "Meal not found." }); return; }
      res.json({ data: true });
    } catch (error) { next(error); }
  });

  route.get("/nutrition/streak", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const today = dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const date = getDate(req.query.date ?? today, res, req.get("X-Time-Zone")); if (!date) return;
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: await getNutritionStreak(userId, date, today) });
    } catch (error) { next(error); }
  });

  route.get("/nutrition/history", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      const range = z.enum(["1W", "1M", "1Y", "5Y", "ALL"]).safeParse(req.query.range ?? "1M");
      if (!range.success) { res.status(400).json({ message: "Invalid history range" }); return; }
      res.json({ data: await getNutritionHistory(userId, date, range.data) });
    } catch (error) { next(error); }
  });

  route.get("/steps/history", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const parsed = z.enum(["1W", "1M", "1Y", "5Y", "ALL"]).safeParse(req.query.range ?? "1M");
      const legacyDays = req.query.days == null ? null : z.enum(["7", "30", "90"]).safeParse(req.query.days);
      if (!parsed.success || (legacyDays && !legacyDays.success)) { res.status(400).json({ message: "Invalid step history range" }); return; }
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      res.json({ data: await getStepHistory(userId, legacyDays?.success ? Number(legacyDays.data) : parsed.data, date) });
    } catch (error) { next(error); }
  });

  route.get("/steps", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      res.json({ data: await getDailySteps(userId, date) });
    } catch (error) { next(error); }
  });
  route.post("/steps/sync", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const parsed = z.object({
        accountId: z.string().min(1).max(128),
        date: dateSchema,
        steps: z.number().int().min(0).max(200000),
      }).safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Invalid step sync" }); return; }
      if (parsed.data.accountId !== userId) { res.status(403).json({ message: "Account mismatch" }); return; }
      if (parsed.data.date > dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"))) {
        res.status(400).json({ message: "Cannot sync steps for a future date" }); return;
      }
      res.json({ data: await syncDeviceSteps(userId, parsed.data.date, parsed.data.steps) });
    } catch (error) { next(error); }
  });

  route.put("/steps", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      if (date > dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"))) { res.status(400).json({ message: "Cannot log steps for a future date" }); return; }
      const parsed = z.object({ steps: z.number().int().min(0).max(200000).optional(), goal: z.number().int().min(1).max(200000).nullable().optional() }).refine(value => value.steps !== undefined || value.goal !== undefined, "Steps or goal required").safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Validation failed", errors: z.treeifyError(parsed.error) }); return; }
      res.json({ data: await updateDailySteps(userId, date, parsed.data) });
    } catch (error) { next(error); }
  });

  route.get(
    "/progress",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
        if (!date) return;

        res.json({ data: await getProgressReport(userId, date) });
      } catch (error) {
        next(error);
      }
    },
  );

  route.put(
    "/nutrition",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
        if (!date) return;

        const parsed = nutritionSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const record = await updateDailyNutrition(userId, date, parsed.data);
        res.json({ data: record });
      } catch (error) {
        if (error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
        next(error);
      }
    },
  );
};
