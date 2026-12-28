import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";

import { isAuth } from "../../api/middlewares/isAuth";
import {
  completeHabitForUser,
  createHabitForUser,
} from "./habit.service";
import { utcDateKey } from "../../utils/date.js";
import { dateSchema } from "../../api/schemas/date.schema.js";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const habitSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
    frequency: z.enum(["DAILY", "WEEKLY"]),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  })
  .superRefine((habit, context) => {
    if (habit.frequency === "WEEKLY" && habit.daysOfWeek.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["daysOfWeek"],
        message:
          "Weekly habits require at least one scheduled weekday (0=Sunday, 6=Saturday)",
      });
    }
    if (new Set(habit.daysOfWeek).size !== habit.daysOfWeek.length) {
      context.addIssue({
        code: "custom",
        path: ["daysOfWeek"],
        message: "Scheduled weekdays cannot contain duplicates",
      });
    }
  });

const getCompletionDate = (value: unknown, res: Response): string | null => {
  if (value === undefined) return utcDateKey(new Date());
  const parsed = dateSchema.safeParse(value);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid date; use YYYY-MM-DD" });
    return null;
  }
  return parsed.data;
};

/** Habit routes manage definitions and completions. Streak calculations are delegated to the habit service. */
export default (app: Router) => {
  const route = Router();
  app.use("/habits", route);

  route.post(
    "/",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const parsed = habitSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const habit = await createHabitForUser(userId, parsed.data);
        res.status(201).json({ data: habit });
      } catch (error) {
        next(error);
      }
    },
  );

  route.post(
    "/:habitId/completions",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const habitId = req.params.habitId;
        if (
          typeof habitId !== "string" ||
          !z.string().uuid().safeParse(habitId).success
        ) {
          res.status(400).json({ message: "Invalid habit ID" });
          return;
        }

        const date = getCompletionDate(req.query.date, res);
        if (!date) return;

        const result = await completeHabitForUser(userId, habitId, date);
        if (result.kind === "not_found") {
          res.status(404).json({ message: "Active habit not found" });
          return;
        }
        if (result.kind === "not_scheduled") {
          res
            .status(400)
            .json({ message: "Habit is not scheduled for this date" });
          return;
        }

        res.status(201).json({ data: result.completion });
      } catch (error) {
        next(error);
      }
    },
  );
};
