import { foodIdSchema } from "./food-id.js";
import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth";
import { getFood, searchFoodCatalog } from "./food-search.service.js";
import { normaliseNutrients, nutrientUnits, nutrientsForWeight } from "./nutrients.js";
import { calculateServing, foodBasis, ServingError, servingOptions } from "./servings.js";

const integerQuery = (min: number, max: number) =>
  z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(min).max(max));
const foodId = foodIdSchema;
const amount = z.number().finite().positive().max(5000);
export const servingInput = z.object({
  servingId: z.string().min(1).max(80),
  quantity: amount,
}).strict();

export default (app: Router) => {
  const route = Router();
  app.use("/foods", route);

  const search = async (req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
    try {
      const query = z.string().trim().max(100).safeParse(req.query.q ?? "");
      const offset = integerQuery(0, 10000000).safeParse(req.query.offset ?? "0");
      const limit = integerQuery(1, 100).safeParse(req.query.limit ?? "30");
      if (!query.success || !offset.success || !limit.success) {
        res.status(400).json({ message: "Invalid search, offset, or limit." }); return;
      }
      const result = await searchFoodCatalog(query.data, offset.data, limit.data);
      res.setHeader("Cache-Control", "private, max-age=60");
      res.json({ data: { ...result, offset: offset.data, limit: limit.data, nutrientUnits } });
    } catch (error) { next(error); }
  };
  route.get("/", isAuth, search);
  route.get("/search", isAuth, search);

  route.get("/:id/servings", isAuth, async (req, res, next) => {
    try {
      const id = foodId.safeParse(req.params.id);
      if (!id.success) { res.status(400).json({ message: "Invalid food ID." }); return; }
      const food = await getFood(id.data);
      if (!food) { res.status(404).json({ message: "Food not found." }); return; }
      res.setHeader("Cache-Control", "private, max-age=300");
      res.json({ data: { foodId: food.id, basisUnit: foodBasis(food), servings: servingOptions(food) } });
    } catch (error) { next(error); }
  });

  route.get("/:id/nutrition", isAuth, async (req, res, next) => {
    try {
      const id = foodId.safeParse(req.params.id);
      const parsed = z.object({
        servingId: z.string().min(1).max(80),
        quantity: z.string().regex(/^\d+(?:\.\d{1,6})?$/).transform(Number).pipe(amount),
      }).safeParse(req.query);
      if (!id.success || !parsed.success) { res.status(400).json({ message: "Enter a valid serving and quantity." }); return; }
      const food = await getFood(id.data);
      if (!food) { res.status(404).json({ message: "Food not found." }); return; }
      res.setHeader("Cache-Control", "private, max-age=300");
      res.json({ data: calculateServing(food, parsed.data.servingId, parsed.data.quantity) });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });

  route.post("/:id/calculate-nutrition", isAuth, async (req, res, next) => {
    try {
      const id = foodId.safeParse(req.params.id);
      const parsed = servingInput.safeParse(req.body);
      if (!id.success || !parsed.success) { res.status(400).json({ message: "Enter a valid serving and quantity." }); return; }
      const food = await getFood(id.data);
      if (!food) { res.status(404).json({ message: "Food not found." }); return; }
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: calculateServing(food, parsed.data.servingId, parsed.data.quantity) });
    } catch (error) { if (error instanceof ServingError) { res.status(400).json({ message: error.message }); return; } next(error); }
  });

  route.get("/:id", isAuth, async (req, res, next) => {
    try {
      const id = foodId.safeParse(req.params.id);
      const grams = z.string().regex(/^\d+(?:\.\d{1,2})?$/).transform(Number)
        .pipe(z.number().min(0.01).max(5000)).safeParse(req.query.grams ?? "100");
      if (!id.success || !grams.success) { res.status(400).json({ message: "Invalid food ID or weight." }); return; }
      const food = await getFood(id.data);
      if (!food) { res.status(404).json({ message: "Food not found." }); return; }
      const nutrientsPer100 = normaliseNutrients(food.nutrients);
      const basis = foodBasis(food);
      if (req.query.grams !== undefined && basis !== "g") {
        res.status(400).json({ message: "Gram conversion is unavailable for this food. Select an available serving." }); return;
      }
      res.setHeader("Cache-Control", "private, max-age=300");
      res.json({ data: {
        ...food, imageUrl: null, basisUnit: basis, servingOptions: servingOptions(food),
        grams: basis === "g" ? grams.data : null,
        nutrientsPer100g: basis === "g" ? nutrientsPer100 : null,
        nutrientsPer100, nutrients: basis === "g" ? nutrientsForWeight(nutrientsPer100, grams.data) : nutrientsPer100,
        nutrientUnits,
      } });
    } catch (error) { next(error); }
  });
};
