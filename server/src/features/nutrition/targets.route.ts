import { Router } from "express";
import { isAuth } from "../../api/middlewares/isAuth.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { dateKeyInTimeZone } from "../../utils/date.js";
import { TargetError } from "./target-engine.js";
import { targetInputSchema, recalibrationSchema } from "./target-validation.js";
import { currentTarget, previewTarget, recalibrateTarget, saveTarget, targetHistory, targetTableUnavailable } from "./target-snapshots.service.js";

export default (app: Router) => {
  const router = Router();
  app.use("/targets", router);
  router.use(isAuth);
  router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  const today = (zone?: string) => dateKeyInTimeZone(new Date(), zone);
  const handleTargetError = (error: unknown, res: import("express").Response, next: import("express").NextFunction) => {
    if (error instanceof TargetError) { res.status(422).json({ message: error.message }); return; }
    if (targetTableUnavailable(error)) {
      res.status(503).json({ message: "Nutrition planner needs a database update. Apply the pending migration." });
      return;
    }
    next(error);
  };
  router.post("/calculate", async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = targetInputSchema.safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: input.error.issues[0]?.message ?? "Invalid target inputs." }); return; }
      res.json({ data: await previewTarget(userId, input.data, today(req.get("X-Time-Zone"))) });
    } catch (error) { handleTargetError(error, res, next); }
  });
  router.post("/", async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = targetInputSchema.safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: input.error.issues[0]?.message ?? "Invalid target inputs." }); return; }
      res.status(201).json({ data: await saveTarget(userId, input.data, today(req.get("X-Time-Zone"))) });
    } catch (error) { handleTargetError(error, res, next); }
  });
  router.get("/current", async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      res.json({ data: await currentTarget(userId) });
    } catch (error) { handleTargetError(error, res, next); }
  });
  router.get("/history", async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      res.json({ data: await targetHistory(userId) });
    } catch (error) { handleTargetError(error, res, next); }
  });
  router.post("/recalibrate", async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = recalibrationSchema.safeParse(req.body);
      if (!input.success) { res.status(400).json({ message: "Confirm complete food logs and select 14, 21 or 28 days." }); return; }
      res.json({ data: await recalibrateTarget(userId, input.data.days, today(req.get("X-Time-Zone"))) });
    } catch (error) { handleTargetError(error, res, next); }
  });
};
