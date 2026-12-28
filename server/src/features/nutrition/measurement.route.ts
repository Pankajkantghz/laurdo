import { Router } from "express";
import { z } from "zod";
import { isAuth } from "../../api/middlewares/isAuth";
import { getAuthenticatedUserId } from "../../api/utils/request.js";
import { prisma } from "../../loaders/prisma.js";

const preference = z.object({
  region: z.enum(["IN", "EU", "BR", "US"]),
  weightUnit: z.enum(["g", "kg", "oz", "lb"]),
  volumeUnit: z.enum(["ml", "l", "fl_oz_us", "cup_us", "cup_metric", "tbsp_us", "tbsp_metric", "tsp_us", "tsp_metric"]),
}).strict();

export default (app: Router) => {
  const route = Router();
  app.use("/users/preferences/measurement", route);
  route.get("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { measurementPreferences: true } });
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: user.measurementPreferences });
    } catch (error) { next(error); }
  });
  route.put("/", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const parsed = preference.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Invalid measurement preferences." }); return; }
      const user = await prisma.user.update({ where: { id: userId }, data: { measurementPreferences: parsed.data }, select: { measurementPreferences: true } });
      res.setHeader("Cache-Control", "no-store");
      res.json({ data: user.measurementPreferences });
    } catch (error) { next(error); }
  });
};
