import { foodIdSchema } from "./food-id.js";
import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { prisma } from "../../loaders/prisma.js";
import { getFood } from "./food-search.service.js";
import { calculateServing, ServingError } from "./servings.js";

const legacyPlan = z.object({
  Breakfast: z.string().trim().max(500), Lunch: z.string().trim().max(500),
  Snacks: z.string().trim().max(500), Dinner: z.string().trim().max(500),
}).strict().refine(value => Object.values(value).some(Boolean), "Enter at least one meal.");
const ingredient = z.object({ original: z.string().trim().min(1).max(200), foodId: foodIdSchema,
  servingId: z.string().min(1).max(80), quantity: z.number().finite().positive().max(5000) }).strict();
const mealName = z.string().min(1).max(40).refine(value => !Object.hasOwn(Object.prototype, value), "Invalid category name.");
const meals = z.record(mealName, z.array(ingredient).max(30)).refine(value =>
  ["Breakfast", "Lunch", "Snacks", "Dinner"].every(key => Object.hasOwn(value, key)) && Object.keys(value).length <= 12, "Invalid meal categories.");
const namedPlan = z.object({ name: z.string().trim().min(1).max(100), category: z.enum(["keto", "bulk", "2500", "3000"]).nullable(), meals, mealOrder: z.array(mealName).max(12).optional() })
  .strict().refine(value => Object.values(value.meals).some(items => items.length > 0), "Add at least one food.")
  .refine(value => !value.mealOrder || (new Set(value.mealOrder).size === Object.keys(value.meals).length && value.mealOrder.every(name => Object.hasOwn(value.meals, name))), "Invalid category order.");
const plan = z.union([namedPlan, legacyPlan]);

const validateFoods = async (value: z.infer<typeof plan>) => {
  if (!("meals" in value)) return;
  for (const item of Object.values(value.meals).flat()) {
    const food = await getFood(item.foodId);
    if (!food) throw new ServingError(`Food not found: ${item.original}`);
    calculateServing(food, item.servingId, item.quantity);
  }
};

export default (app: Router) => {
  const route = Router(); app.use("/diet-plan", route);
  route.get("/plans", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const results = await prisma.dietPlan.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: results.map(({ id, meals, updatedAt }) => ({ id, plan: meals, updatedAt })) });
    } catch (error) { next(error); }
  });
  route.post("/plans", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = namedPlan.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a plan name and at least one valid food." }); return; }
      await validateFoods(parsed.data);
      const result = await prisma.dietPlan.create({ data: { userId, meals: parsed.data } });
      res.status(201).json({ data: { id: result.id, plan: result.meals } });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
  route.put("/plans/:id", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = namedPlan.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a plan name and at least one valid food." }); return; }
      await validateFoods(parsed.data);
      const id = req.params.id;
      if (typeof id !== "string") { res.status(400).json({ message: "Invalid plan ID." }); return; }
      const result = await prisma.dietPlan.updateMany({ where: { id, userId }, data: { meals: parsed.data } });
      if (!result.count) { res.status(404).json({ message: "Plan not found." }); return; }
      res.json({ data: { id: req.params.id, plan: parsed.data } });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
  // Keep the original single-plan endpoint available for older clients.
  route.get("/", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const result = await prisma.dietPlan.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: result?.meals ?? null });
    } catch (error) { next(error); }
  });
  route.put("/", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = plan.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Enter a plan name and at least one valid food." }); return; }
      await validateFoods(parsed.data);
      const existing = await prisma.dietPlan.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
      const result = existing ? await prisma.dietPlan.update({ where: { id: existing.id }, data: { meals: parsed.data } })
        : await prisma.dietPlan.create({ data: { userId, meals: parsed.data } });
      res.setHeader("Cache-Control", "no-store"); res.json({ data: result.meals });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });
};
