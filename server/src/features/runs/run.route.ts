import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";

import { isAuth } from "../../api/middlewares/isAuth";
import { createRunForUser, updateRunForUser, deleteRunForUser } from "./run.service";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const createRunSchema = z.object({
  distanceKm: z.number().positive().max(9999.99),
  durationSeconds: z.number().int().positive(),
  caloriesBurned: z.number().int().min(0).nullable().optional(),
  ranAt: z.coerce.date().optional(),
});

/** Run routes manage recorded sessions. Daily step totals are managed separately by the reporting route. */
export default (app: Router) => {
  const route = Router();
  app.use("/runs", route);
  route.patch("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const id = z.string().uuid().parse(req.params.id);
      const input = createRunSchema.partial().refine((data) => Object.keys(data).length > 0, "At least one field is required").parse(req.body);
      const result = await updateRunForUser(userId, id, input);
      if (!result.count) { res.status(404).json({ message: "Run not found" }); return; }
      res.json({ message: "Run updated" });
    } catch (error) { next(error); }
  });
  route.delete("/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const id = z.string().uuid().parse(req.params.id);
      const result = await deleteRunForUser(userId, id);
      if (!result.count) { res.status(404).json({ message: "Run not found" }); return; }
      res.status(204).send();
    } catch (error) { next(error); }
  });

  route.post(
    "/",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const parsed = createRunSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const run = await createRunForUser(userId, parsed.data);
        res.status(201).json({ data: run });
      } catch (error) {
        next(error);
      }
    },
  );
};
