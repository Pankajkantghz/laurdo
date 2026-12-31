import { foodIdSchema } from "./food-id.js";
import { Router } from "express";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../loaders/prisma.js";
import { isAuth } from "../../api/middlewares/isAuth.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { dateKeyInTimeZone } from "../../utils/date.js";
import { getFood } from "./food-search.service.js";
import { calculateServing, ServingError } from "./servings.js";
import { nutrientUnits, type NutrientKey, type NutrientValues } from "./nutrients.js";
import { addMeal, DuplicateRequestError, NutritionInputError } from "./nutrition-meals.service.js";
import { resolveMealCategory, MealCategoryError } from "./meal-categories.service.js";

const ingredientInput = z.object({
  original: z.string().trim().min(1).max(200), foodId: foodIdSchema,
  servingId: z.string().min(1).max(80), quantity: z.number().finite().positive().max(5000),
}).strict();
const recipeInput = z.object({
  name: z.string().trim().min(1).max(100), servings: z.number().int().min(1).max(100),
  instructions: z.array(z.string().trim().min(1).max(500)).max(30),
  ingredients: z.array(ingredientInput).min(1).max(30),
}).strict();
type RecipeInput = z.infer<typeof recipeInput>;

const calculateRecipe = async (input: RecipeInput) => {
  const ingredients = await Promise.all(input.ingredients.map(async ingredient => {
    const food = await getFood(ingredient.foodId);
    if (!food) throw new ServingError(`Food for “${ingredient.original}” was not found.`);
    const calculated = calculateServing(food, ingredient.servingId, ingredient.quantity);
    return { ...ingredient, name: food.name, brand: food.brand ?? null, source: food.source,
      serving: calculated.serving, grams: calculated.grams, volumeMl: calculated.volumeMl,
      nutrients: calculated.nutrients };
  }));
  const perServing = Object.fromEntries((Object.keys(nutrientUnits) as NutrientKey[]).map(key => {
    const values = ingredients.map(item => item.nutrients[key]);
    return [key, values.some(value => value === null) ? null : values.reduce<Prisma.Decimal>((sum, value) => sum.plus(value!), new Prisma.Decimal(0)).div(input.servings).toNumber()];
  })) as NutrientValues;
  return { name: input.name, servings: input.servings, instructions: input.instructions, ingredients, perServing };
};

const logRecipe = async (userId: string, date: string, category: string, requestId: string, fingerprint: string,
  recipe: { name: string; servings: number; perServing: NutrientValues; ingredients: Prisma.InputJsonValue; recipeId?: string }) => {
  const values = recipe.perServing;
  const primary = ["calories", "protein", "carbs", "fat", "fibre"] as const;
  const knownValue = (key: typeof primary[number]) => {
    if (values[key] !== null) return values[key];
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    const known = ingredients.flatMap(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const nutrients = item.nutrients;
      if (!nutrients || typeof nutrients !== "object" || Array.isArray(nutrients)) return [];
      const value = nutrients[key];
      return typeof value === "number" ? [value] : [];
    });
    return known.reduce((sum, value) => sum.plus(value), new Prisma.Decimal(0)).div(recipe.servings).toNumber();
  };
  return addMeal(userId, date, {
    category, name: recipe.name, calories: knownValue("calories"), protein: knownValue("protein"),
    carbs: knownValue("carbs"), fat: knownValue("fat"), fibre: knownValue("fibre"),
    missingNutrients: primary.filter(key => values[key] == null),
    serving: { id: "recipe-serving", label: "1 serving", quantity: 1, source: "recipe" },
    nutritionSnapshot: { nutrients: values, units: nutrientUnits, source: "recipe", ingredients: recipe.ingredients, ...(recipe.recipeId ? { recipeId: recipe.recipeId } : {}) },
    micronutrients: Object.fromEntries(Object.entries(values).filter(([key]) => !(primary as readonly string[]).includes(key))),
    requestId, requestFingerprint: fingerprint,
  });
};

export default (app: Router) => {
  const route = Router();
  app.use("/recipes", route);
  route.get("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const kind = z.enum(["recipe", "saved_meal"]).safeParse(req.query.kind ?? "recipe");
      if (!kind.success) { res.status(400).json({ message: "Invalid recipe type." }); return; }
      const recipes = await prisma.recipe.findMany({ where: { userId, kind: kind.data }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: recipes });
    } catch (error) { next(error); }
  });
  route.get("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) { res.status(400).json({ message: "Invalid recipe ID." }); return; }
      const recipe = await prisma.recipe.findFirst({ where: { id: id.data, userId } });
      if (!recipe) { res.status(404).json({ message: "Recipe not found." }); return; }
      res.setHeader("Cache-Control", "no-store"); res.json({ data: recipe });
    } catch (error) { next(error); }
  });
  route.put("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = z.uuid().safeParse(req.params.id);
      const input = recipeInput.safeParse(req.body);
      if (!id.success || !input.success) { res.status(400).json({ message: "Enter a valid recipe and ingredients." }); return; }
      const calculated = await calculateRecipe(input.data);
      const result = await prisma.recipe.updateMany({ where: { id: id.data, userId }, data: {
        name: calculated.name, servings: calculated.servings, instructions: calculated.instructions,
        ingredients: calculated.ingredients as unknown as Prisma.InputJsonValue, perServing: calculated.perServing as Prisma.InputJsonValue,
      } });
      if (!result.count) { res.status(404).json({ message: "Recipe not found." }); return; }
      const recipe = await prisma.recipe.findFirst({ where: { id: id.data, userId } });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: recipe });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
  route.delete("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) { res.status(400).json({ message: "Invalid recipe ID." }); return; }
      const result = await prisma.recipe.deleteMany({ where: { id: id.data, userId } });
      if (!result.count) { res.status(404).json({ message: "Recipe not found." }); return; }
      res.status(204).end();
    } catch (error) { next(error); }
  });
  route.post("/preview", isAuth, async (req, res, next) => {
    try {
      const input = recipeInput.safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Enter a recipe name, servings and valid ingredients." }); return; }
      res.setHeader("Cache-Control", "no-store"); res.json({ data: await calculateRecipe(input.data) });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
  route.post("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = recipeInput.extend({ requestId: z.uuid(), kind: z.enum(["recipe", "saved_meal"]).default("recipe") }).safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Enter a recipe name, servings and valid ingredients." }); return; }
      const { requestId, kind, ...details } = input.data;
      const fingerprint = JSON.stringify([kind, details]);
      const previous = await prisma.recipe.findUnique({ where: { userId_requestId: { userId, requestId } } });
      if (previous) {
        if (previous.requestFingerprint !== fingerprint) { res.status(409).json({ message: "This request ID was already used for another recipe." }); return; }
        res.status(201).json({ data: previous }); return;
      }
      const calculated = await calculateRecipe(details);
      try {
        const recipe = await prisma.recipe.create({ data: { userId, kind, name: calculated.name, servings: calculated.servings,
          instructions: calculated.instructions, ingredients: calculated.ingredients as unknown as Prisma.InputJsonValue,
          perServing: calculated.perServing as Prisma.InputJsonValue, requestId, requestFingerprint: fingerprint } });
        res.setHeader("Cache-Control", "no-store"); res.status(201).json({ data: recipe });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          const existing = await prisma.recipe.findUnique({ where: { userId_requestId: { userId, requestId } } });
          if (existing?.requestFingerprint === fingerprint) { res.status(201).json({ data: existing }); return; }
          res.status(409).json({ message: "This request ID was already used for another recipe." }); return;
        }
        throw error;
      }
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
  route.post("/log", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = recipeInput.extend({ category: z.string().trim().min(1).max(40), date: dateSchema.optional(), requestId: z.uuid() }).safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Invalid recipe or meal." }); return; }
      const { category: categoryInput, date: dateInput, requestId, ...details } = input.data;
      const category = await resolveMealCategory(userId, categoryInput);
      const date = dateInput ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const calculated = await calculateRecipe(details);
      const result = await logRecipe(userId, date, category, requestId, JSON.stringify(["recipe-draft", details, category, date]), {
        ...calculated, ingredients: calculated.ingredients as unknown as Prisma.InputJsonValue,
      });
      res.setHeader("Cache-Control", "no-store"); res.status(201).json({ data: result });
    } catch (error) {
      if (error instanceof DuplicateRequestError) { res.status(409).json({ message: error.message }); return; }
      if (error instanceof ServingError || error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });
  route.post("/from-meals", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = z.object({ name: z.string().trim().min(1).max(100), mealIds: z.array(z.uuid()).min(1).max(30), requestId: z.uuid() }).strict().safeParse(req.body);
      if (!input.success || new Set(input.data.mealIds).size !== input.data.mealIds.length) { res.status(400).json({ message: "Choose a name and valid meal entries." }); return; }
      const { name, mealIds, requestId } = input.data;
      const fingerprint = JSON.stringify(["saved_meal", name, mealIds]);
      const previous = await prisma.recipe.findUnique({ where: { userId_requestId: { userId, requestId } } });
      if (previous) {
        if (previous.requestFingerprint !== fingerprint) { res.status(409).json({ message: "This request ID was already used for another meal." }); return; }
        res.status(201).json({ data: previous }); return;
      }
      const rows = await prisma.nutritionMeal.findMany({ where: { userId, id: { in: mealIds } } });
      if (rows.length !== mealIds.length) { res.status(404).json({ message: "A meal entry was not found." }); return; }
      const ingredients = mealIds.map(id => {
        const meal = rows.find(row => row.id === id)!;
        const snapshot = meal.nutritionSnapshot && typeof meal.nutritionSnapshot === "object" && !Array.isArray(meal.nutritionSnapshot) ? meal.nutritionSnapshot : {};
        const snapshotValues = snapshot.nutrients && typeof snapshot.nutrients === "object" && !Array.isArray(snapshot.nutrients) ? snapshot.nutrients : {};
        const micros = meal.micronutrients && typeof meal.micronutrients === "object" && !Array.isArray(meal.micronutrients) ? meal.micronutrients : {};
        const primary = ["calories", "protein", "carbs", "fat", "fibre"] as const;
        const nutrients = Object.fromEntries((Object.keys(nutrientUnits) as NutrientKey[]).map(key => {
          if ((primary as readonly string[]).includes(key)) {
            return [key, Number(meal[key as typeof primary[number]])];
          }
          // A recipe snapshot stores per-serving nutrients, while the logged
          // micronutrients reflect its current serving quantity.
          const value = Object.prototype.hasOwnProperty.call(micros, key) ? micros[key] : snapshotValues[key];
          return [key, typeof value === "number" ? value : null];
        })) as NutrientValues;
        return { original: meal.name, name: meal.name, foodId: meal.foodId, source: typeof snapshot.source === "string" ? snapshot.source : "Manual entry",
          partialNutrients: Array.isArray(meal.missingNutrients) ? meal.missingNutrients : [],
          serving: meal.serving ?? { label: "entry", quantity: 1 }, nutrients };
      });
      const perServing = Object.fromEntries((Object.keys(nutrientUnits) as NutrientKey[]).map(key => {
        const values = ingredients.map(item => item.nutrients[key]);
        return [key, values.some(value => value === null) || ingredients.some(item => item.partialNutrients.includes(key)) ? null : values.reduce<Prisma.Decimal>((sum, value) => sum.plus(value!), new Prisma.Decimal(0)).toNumber()];
      })) as NutrientValues;
      try {
        const result = await prisma.recipe.create({ data: { userId, kind: "saved_meal", name, servings: 1, instructions: [],
          ingredients: ingredients as unknown as Prisma.InputJsonValue, perServing: perServing as Prisma.InputJsonValue,
          requestId, requestFingerprint: fingerprint } });
        res.setHeader("Cache-Control", "no-store"); res.status(201).json({ data: result });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          const existing = await prisma.recipe.findUnique({ where: { userId_requestId: { userId, requestId } } });
          if (existing?.requestFingerprint === fingerprint) { res.status(201).json({ data: existing }); return; }
          res.status(409).json({ message: "This request ID was already used for another meal." }); return;
        }
        throw error;
      }
    } catch (error) { next(error); }
  });
  route.post("/:id/add-to-meal", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = z.object({ category: z.string().trim().min(1).max(40), date: dateSchema.optional(), requestId: z.uuid() }).strict().safeParse(req.body);
      const id = z.uuid().safeParse(req.params.id);
      if (!input.success || !id.success) { res.status(400).json({ message: "Invalid recipe or meal." }); return; }
      const recipe = await prisma.recipe.findFirst({ where: { id: id.data, userId } });
      if (!recipe) { res.status(404).json({ message: "Recipe not found." }); return; }
      const category = await resolveMealCategory(userId, input.data.category);
      const date = input.data.date ?? dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"));
      const result = await logRecipe(userId, date, category, input.data.requestId, JSON.stringify(["recipe", recipe.id, category, date]), {
        name: recipe.name, servings: recipe.servings, perServing: recipe.perServing as NutrientValues, ingredients: recipe.ingredients as Prisma.InputJsonValue, recipeId: recipe.id,
      });
      res.setHeader("Cache-Control", "no-store"); res.status(201).json({ data: result });
    } catch (error) {
      if (error instanceof DuplicateRequestError) { res.status(409).json({ message: error.message }); return; }
      if (error instanceof NutritionInputError || error instanceof MealCategoryError) { res.status(400).json({ message: error.message }); return; }
      next(error);
    }
  });
};
