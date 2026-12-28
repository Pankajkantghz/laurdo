import { Router } from "express";
import { z } from "zod";
import { createCustomExercise, listExercises } from "./exercise.service.js";
import { isAuth } from "../../api/middlewares/isAuth.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const createCustomExerciseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  category: z.enum(["CHEST", "SHOULDER", "BACK", "LEG", "BICEPS", "TRICEPS", "GLUTES", "ABS", "FOREARMS", "CARDIO", "FLEXIBILITY", "OTHER"]).optional(),
  movementFocus: z.enum(["BENCH_PRESS", "DEADLIFT", "BACK_SQUAT", "SNATCH", "CLEAN_AND_JERK", "OTHER"]).optional(),
});

const listExercisesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z
    .enum([
      "CHEST",
      "SHOULDER",
      "BACK",
      "LEG",
      "BICEPS_TRICEPS", "BICEPS", "TRICEPS", "GLUTES",
      "ABS",
      "FOREARMS",
      "CARDIO",
      "FLEXIBILITY",
      "OTHER",
    ])
    .optional(),
  movementFocus: z
    .enum([
      "BENCH_PRESS",
      "DEADLIFT",
      "BACK_SQUAT",
      "SNATCH",
      "CLEAN_AND_JERK",
      "OTHER",
    ])
    .optional(),
  scope: z.enum(["all", "global", "custom"]).default("all"),
});

/** Catalog endpoints serve shared and user-created exercises. Shared catalog synchronization stays in the catalog service. */
export default (app: Router) => {
  app.post("/exercises", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;

      const parsed = createCustomExerciseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          message: "Validation failed",
          errors: z.treeifyError(parsed.error),
        });
        return;
      }

      const exercise = await createCustomExercise(userId, parsed.data);
      res.status(201).json({ data: exercise });
    } catch (error) {
      next(error);
    }
  });

  app.get("/exercises", isAuth, async (req, res, next) => {
    try {
      const query = listExercisesQuerySchema.parse(req.query);
      const exercises = await listExercises({
        userId: req.user?.id,
        ...query,
      });

      res.json({ data: exercises });
    } catch (err) {
      next(err);
    }
  });
};
