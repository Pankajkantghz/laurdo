import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../../loaders/prisma.js";
import { routePointSchema, validateTrack } from "./run-tracking.js";
import { calculateRunInsightMetrics } from "./run-insight-metrics.js";
import { gpsSports, isGpsSport, type GpsSport } from "./gps-activities.js";
import { WorkoutError } from "../workouts/workout-error.js";

import { isAuth } from "../../api/middlewares/isAuth";
import { createRunForUser, updateRunForUser, deleteRunForUser } from "./run.service";
import { getAuthenticatedUserId } from "../../api/utils/request.js";

const createRunSchema = z.object({
  distanceKm: z.number().positive().max(9999.99),
  durationSeconds: z.number().int().positive(),
  caloriesBurned: z.number().int().min(0).nullable().optional(),
  ranAt: z.coerce.date().optional(),
});

const trackedRunSchema = createRunSchema.extend({
  trackingId: z.string().uuid(),
  plannedWorkoutId: z.string().uuid().optional(),
  activityVariant: z.string().max(32).optional(),
  activityDetails: z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    activityTag: z.enum(["Easy", "Long run", "Long walk", "Brisk", "Tempo", "Intervals", "Race", "Other"]).optional(),
    effort: z.number().int().min(1).max(10).optional(),
    privateNotes: z.string().trim().max(2000).optional(),
    gear: z.string().trim().max(200).optional(),
  }).optional(),
  maxSpeedKmh: z.number().min(0).max(108).nullable().optional(),
  activeMs: z.number().int().positive().optional(),
  routePoints: z.array(routePointSchema).min(2).max(10000),
  elapsedSeconds: z.number().int().positive().max(604800),
  elevationM: z.number().min(0).max(100000).nullable(),
});

const trackedActivitySchema = (activity: GpsSport) => trackedRunSchema.superRefine((data, ctx) => {
  const { maxMetersPerSecond } = gpsSports[activity];
  const speedLimitKmh = maxMetersPerSecond * 3.6;
  const distance = validateTrack(data.routePoints, maxMetersPerSecond);
  if (distance == null || distance < 0.01 || Math.abs(distance - data.distanceKm) > 0.005)
    ctx.addIssue({ code: "custom", message: "Invalid GPS route or distance" });
  if ((data.maxSpeedKmh ?? 0) > speedLimitKmh || data.routePoints.some(point => (point.speedKmh ?? 0) > speedLimitKmh))
    ctx.addIssue({ code: "custom", message: "GPS speed exceeds the limit for this sport" });
  if ((data.activeMs != null && Math.floor(data.activeMs / 1000) !== data.durationSeconds) ||
      data.elapsedSeconds < data.durationSeconds ||
      data.routePoints.at(-1)!.timestamp - data.routePoints[0].timestamp > (data.elapsedSeconds + 5) * 1000)
    ctx.addIssue({ code: "custom", message: "Invalid tracking duration" });
});


/** Run routes manage recorded sessions. Daily step totals are managed separately by the reporting route. */
export default (app: Router) => {
  const route = Router();
  app.use("/runs", route);
  // Return derived metrics only, keeping raw GPS coordinates on the server.
  route.post("/insights", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const { ids } = z.object({ ids: z.array(z.string().uuid()).min(1).max(20) }).parse(req.body);
      const runs = await prisma.run.findMany({ where: { userId, id: { in: ids } }, select: { id: true, routePoints: true } });
      const data = runs.map(run => {
        const parsed = z.array(routePointSchema).max(10000).safeParse(run.routePoints);
        return calculateRunInsightMetrics(run.id, parsed.success ? parsed.data : []);
      });
      res.json({ data });
    } catch (error) { next(error); }
  });
  route.get("/:id/route", isAuth, async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req, res);
      if (!userId) return;
      const id = z.string().uuid().parse(req.params.id);
      const run = await prisma.run.findFirst({ where: { id, userId }, select: {
        routePoints: true, activeMs: true, maxSpeedKmh: true, elapsedSeconds: true, elevationM: true,
        activityTag: true, effort: true, privateNotes: true, gear: true,
      } });
      if (!run) { res.status(404).json({ message: "Run not found" }); return; }
      const workout = await prisma.workout.findFirst({ where: { id, userId }, select: { title: true, comments: true } });
      res.json({ data: { ...run, title: workout?.title, description: workout?.comments } });
    } catch (error) { next(error); }
  });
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
    ["/", "/walk", "/track/:sport"],
    isAuth,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const userId = getAuthenticatedUserId(req, res);
        if (!userId) return;

        const activityType = req.params.sport?.toString().toUpperCase() ?? (/^\/walk\/?$/i.test(req.path) ? "WALK" : "RUN");
        if (!isGpsSport(activityType)) throw new WorkoutError("This sport does not support GPS tracking.");
        const tracked = req.body && typeof req.body === "object" && "trackingId" in req.body;
        const parsed = (activityType !== "RUN" || req.params.sport || tracked ? trackedActivitySchema(activityType) : createRunSchema.strict()).safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            message: "Validation failed",
            errors: z.treeifyError(parsed.error),
          });
          return;
        }

        const run = await createRunForUser(userId, parsed.data, activityType);
        res.status(201).json({ data: run });
      } catch (error) {
        next(error);
      }
    },
  );
};
