import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { ActivityType } from "../../generated/prisma/client.js";
import { gpsSports, isGpsSport, validateActivityVariant } from "../runs/gps-activities.js";

import { prisma } from "../../loaders/prisma.js";
import { isAuth } from "../../api/middlewares/isAuth";
import {
  createWorkout,
  deleteWorkoutForUser,
  getWorkoutForUser,
  getWorkoutsForUser,
  updateWorkoutForUser,
} from "./workout.service";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const workoutExerciseSchema = z.object({
  exerciseId: z.string().uuid(),
  sets: z.number().int().min(1).max(10000),
  reps: z.number().int().min(1).max(100000),
  measurementType: z.enum(["REPS", "TIME"]).optional(),
  weight: z.number().min(0).max(9999.99).nullable().optional(),
  isBodyweight: z.boolean().optional(),
  setEntries: z.array(z.object({
    reps: z.number().int().min(1).max(100000),
    weight: z.number().min(0).max(9999.99).nullable().optional(),
    isBodyweight: z.boolean().optional(),
    isCompleted: z.boolean().optional(),
  })).min(1).max(100).optional(),
  restSeconds: z.number().int().min(0).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  isCompleted: z.boolean().optional(),
});

const createWorkoutSchema = z.object({
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).default("PENDING"),
  wasScheduled: z.boolean().default(false),
  title: z.string().trim().min(1).max(200),
  scheduledAt: z.coerce.date(),
  activityType: z.enum(ActivityType).optional(),
  activityVariant: z.string().max(32).nullable().optional(),
  distanceKm: z.number().positive().max(9999.99).nullable().optional(),
  durationSeconds: z.number().int().min(1).max(86400).nullable().optional(),
  comments: z.string().trim().max(2000).nullable().optional(),
  exercises: z.array(workoutExerciseSchema).max(100).default([]),
});

const updateWorkoutSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    scheduledAt: z.coerce.date(),
    status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]),
    wasScheduled: z.boolean().optional(),
    activityType: z.enum(ActivityType).optional(),
    activityVariant: z.string().max(32).nullable().optional(),
  distanceKm: z.number().positive().max(9999.99).nullable().optional(),
  durationSeconds: z.number().int().min(1).max(86400).nullable().optional(),
  comments: z.string().trim().max(2000).nullable(),
    exercises: z.array(workoutExerciseSchema).max(100),
  })
  .partial();

const getWorkoutId = (req: Request, res: Response): string | null => {
  const id = req.params.id;
  if (typeof id !== "string" || !z.string().uuid().safeParse(id).success) {
    res.status(400).json({ message: "Invalid workout ID" });
    return null;
  }
  return id;
};

/** Workout routes manage session and template changes for the authenticated user. Persistence and set normalization are handled by the workout service. */
export default (app: Router) => {
  const route = Router();
  app.use("/workouts", route);

  const runPlanSchema = z.object({
    sessions: z.array(z.object({
      id: z.string().uuid(),
      title: z.string().trim().min(1).max(200),
      scheduledAt: z.coerce.date(),
      distanceKm: z.number().positive().max(100).optional(),
      activityVariant: z.string().max(32).optional(),
      comments: z.string().trim().max(2000).optional(),
    })).min(1).max(42),
  }).refine(data => new Set(data.sessions.map(session => session.id)).size === data.sessions.length, "Session IDs must be unique");
  route.post(["/run-plans", "/walk-plans", "/gps-plans/:sport"], isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const activityType = req.params.sport?.toString().toUpperCase() ?? (/^\/walk-plans\/?$/i.test(req.path) ? "WALK" : "RUN");
      if (!isGpsSport(activityType)) { res.status(400).json({ message: "Choose a supported sport." }); return; }
      const activityName = gpsSports[activityType].name;
      const parsed = runPlanSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: `Invalid ${activityName} plan` }); return; }
      for (const session of parsed.data.sessions) validateActivityVariant(activityType, session.activityVariant);
      // Stable client session IDs make retrying a failed response safe.
      await prisma.workout.createMany({ data: parsed.data.sessions.map(session => ({
        ...session, userId, activityType, status: "PENDING", wasScheduled: true,
      })), skipDuplicates: true });
      res.status(201).json({ message: "Activities added to schedule" });
    } catch (error) { next(error); }
  });

  const templateSchema = z.object({ activityType: z.enum(ActivityType).default("GYM"), title: z.string().trim().min(1).max(200), comments: z.string().max(2000).default(""), exercises: z.array(workoutExerciseSchema).max(100) }).refine(value => value.activityType !== "GYM" || value.exercises.length > 0, "Add at least one exercise");
  const personalProgramSchema = z.object({ title: z.string().trim().min(1).max(200), description: z.string().trim().max(2000).default(""), days: z.array(templateSchema).min(1).max(14) });
  route.get("/personal-programs", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      res.json({ data: await prisma.personalProgram.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } }) });
    } catch (error) { next(error); }
  });
  const savePersonalProgram = async (req: Request, res: Response, next: NextFunction) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const input = personalProgramSchema.parse(req.body);
      const id = req.method === "PATCH" ? getWorkoutId(req, res) : undefined;
      if (req.method === "PATCH" && !id) return;
      const ids = [...new Set(input.days.flatMap(day => day.exercises.map(item => item.exerciseId)))];
      const available = await prisma.exercise.count({ where: { id: { in: ids }, OR: [{ userId }, { userId: null }] } });
      if (available !== ids.length) { res.status(400).json({ message: "Replace unavailable exercises before saving this program." }); return; }
      const data = { ...input, days: input.days.map(day => ({ ...day, exercises: day.exercises.map(item => ({ ...item, isCompleted: false })) })) };
      if (id) {
        const updated = await prisma.personalProgram.updateMany({ where: { id, userId }, data });
        if (!updated.count) { res.status(404).json({ message: "Program not found" }); return; }
        res.json({ data: await prisma.personalProgram.findFirst({ where: { id, userId } }) });
      } else { res.status(201).json({ data: await prisma.personalProgram.create({ data: { ...data, userId } }) }); }
    } catch (error) { next(error); }
  };
  route.post("/personal-programs", isAuth, savePersonalProgram);
  route.patch("/personal-programs/:id", isAuth, savePersonalProgram);
  route.delete("/personal-programs/:id", isAuth, async (req, res, next) => {
    try { const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = getWorkoutId(req, res); if (!id) return;
      const deleted = await prisma.personalProgram.deleteMany({ where: { id, userId } });
      if (!deleted.count) { res.status(404).json({ message: "Program not found" }); return; }
      res.status(204).send();
    } catch (error) { next(error); }
  });
  route.get("/exercise-usage", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const usage = await prisma.workoutExercise.groupBy({
        by: ["exerciseId"],
        where: {
          exerciseId: { not: null },
          workout: { userId, status: "COMPLETED", scheduledAt: { lte: new Date() } },
        },
        _count: { _all: true },
      });
      res.json({ data: usage.flatMap(row => row.exerciseId ? [{ exerciseId: row.exerciseId, count: row._count._all }] : []) });
    } catch (error) { next(error); }
  });
  route.get("/exercise-history/:exerciseId", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const exerciseId = z.uuid().parse(req.params.exerciseId);
      const row = await prisma.workoutExercise.findFirst({
        where: { exerciseId, workout: { userId, status: "COMPLETED", scheduledAt: { lte: new Date() } }, OR: [{ weight: { gt: 0 } }, { isBodyweight: true }] },
        orderBy: [{ workout: { scheduledAt: "desc" } }, { sortOrder: "desc" }],
        select: { weight: true, isBodyweight: true, setEntries: true, workout: { select: { scheduledAt: true } } },
      });
      if (!row) { res.json({ data: null }); return; }
      const sets = workoutExerciseSchema.shape.setEntries.safeParse(row.setEntries);
      const lastLoadedSet = sets.success ? sets.data?.slice().reverse().find(set => (set.weight ?? 0) > 0) : undefined;
      res.json({ data: {
        weight: lastLoadedSet?.weight ?? row.weight,
        isBodyweight: lastLoadedSet?.isBodyweight ?? row.isBodyweight,
        date: row.workout.scheduledAt,
      } });
    } catch (error) { next(error); }
  });
  route.get("/templates", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      res.json({ data: await prisma.workoutTemplate.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }) });
    } catch (error) { next(error); }
  });
  const saveTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const parsed = templateSchema.safeParse(req.body);
      if (!parsed.success) { res.status(400).json({ message: "Add a routine name and exercises for gym routines", errors: z.treeifyError(parsed.error) }); return; }
      const ids = [...new Set(parsed.data.exercises.map(item => item.exerciseId))];
      const available = await prisma.exercise.count({ where: { id: { in: ids }, OR: [{ userId }, { userId: null }] } });
      if (available !== ids.length) { res.status(400).json({ message: "One or more exercises are unavailable" }); return; }
      const data = { ...parsed.data, exercises: parsed.data.exercises.map(item => ({ ...item, isCompleted: false })) };
      if (req.method === "PATCH") {
        const id = getWorkoutId(req, res); if (!id) return;
        const result = await prisma.workoutTemplate.updateMany({ where: { id, userId }, data });
        if (!result.count) { res.status(404).json({ message: "Saved workout not found" }); return; }
        res.status(204).send();
        return;
      }
      res.status(201).json({ data: await prisma.workoutTemplate.create({ data: { userId, ...data } }) });
    } catch (error) { next(error); }
  };
  route.post("/templates", isAuth, saveTemplate);
  route.patch("/templates/:id", isAuth, saveTemplate);
  route.delete("/templates/:id", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res); if (!userId) return;
      const id = getWorkoutId(req, res); if (!id) return;
      const result = await prisma.workoutTemplate.deleteMany({ where: { id, userId } });
      if (!result.count) { res.status(404).json({ message: "Saved workout not found" }); return; }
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

        const parsed = createWorkoutSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const workout = await createWorkout({ userId, ...parsed.data });
        if (!workout) {
          res
            .status(400)
            .json({ message: "One or more exercises are unavailable" });
          return;
        }

        res.status(201).json({ data: workout });
      } catch (error) {
        next(error);
      }
    },
  );

  route.get(
    "/",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const status = z.enum(["PENDING", "COMPLETED", "CANCELLED"])
          .default("PENDING").parse(req.query.status);
        const workouts = await getWorkoutsForUser(userId, status);
        res.json({ data: workouts });
      } catch (error) {
        next(error);
      }
    },
  );

  route.get(
    "/:id",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const workoutId = getWorkoutId(req, res);
        if (!workoutId) return;

        const workout = await getWorkoutForUser(userId, workoutId);
        if (!workout) {
          res.status(404).json({ message: "Workout not found" });
          return;
        }

        res.json({ data: workout });
      } catch (error) {
        next(error);
      }
    },
  );

  route.patch(
    "/:id",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const workoutId = getWorkoutId(req, res);
        if (!workoutId) return;

        const parsed = updateWorkoutSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const result = await updateWorkoutForUser(
          userId,
          workoutId,
          parsed.data,
        );
        if (result.kind === "not_found") {
          res.status(404).json({ message: "Workout not found" });
          return;
        }
        if (result.kind === "invalid_exercises") {
          res
            .status(400)
            .json({ message: "One or more exercises are unavailable" });
          return;
        }

        res.json({ data: result.workout });
      } catch (error) {
        next(error);
      }
    },
  );

  route.delete(
    "/:id",
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const workoutId = getWorkoutId(req, res);
        if (!workoutId) return;

        const deleted = await deleteWorkoutForUser(userId, workoutId);
        if (!deleted) {
          res.status(404).json({ message: "Workout not found" });
          return;
        }

        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },
  );
};
