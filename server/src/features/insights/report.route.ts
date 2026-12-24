import { getDailySteps, updateDailySteps, getStepHistory } from "../../services/steps.service";
import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";

import { isAuth } from "../../api/middlewares/isAuth";
import { getProgressReport } from "./progress-report.service";
import { getNutritionHistory, updateDailyNutrition } from "../nutrition/nutrition.service";
import { dateKeyInTimeZone } from "../../utils/date.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const nutritionSchema = z
  .object({
    calories: z.number().int().min(0).optional(),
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
  route.put("/steps", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const date = getDate(req.query.date, res, req.get("X-Time-Zone"));
      if (!date) return;
      if (date > dateKeyInTimeZone(new Date(), req.get("X-Time-Zone"))) { res.status(400).json({ message: "Cannot log steps for a future date" }); return; }
      const parsed = z.object({ steps: z.number().int().min(0).max(200000), goal: z.number().int().min(1).max(200000).nullable().optional() }).safeParse(req.body);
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
        next(error);
      }
    },
  );
};
