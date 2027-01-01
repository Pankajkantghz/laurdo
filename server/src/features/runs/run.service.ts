import type { TrackedPoint } from "./run-tracking.js";
import { prisma } from "../../loaders/prisma.js";
import { utcDateKey } from "../../utils/date.js";
import { WorkoutError } from "../workouts/workout-error.js";

type ActivityDetails = { title: string; description?: string; activityTag?: string; effort?: number; privateNotes?: string; gear?: string };
type RunInput = { distanceKm: number; durationSeconds: number; caloriesBurned?: number | null; ranAt?: Date; trackingId?: string; plannedWorkoutId?: string; activityDetails?: ActivityDetails; activeMs?: number; maxSpeedKmh?: number | null; routePoints?: TrackedPoint[]; elapsedSeconds?: number; elevationM?: number | null };
const validateRunDate = (date: Date) => {
  if (utcDateKey(date) > utcDateKey(new Date())) throw new WorkoutError("Future activities must be scheduled from Workouts.");
};
export const updateRunForUser = (userId: string, runId: string, input: Partial<RunInput>) => prisma.$transaction(async (tx) => {
  const existing = await tx.run.findFirst({ where: { id: runId, userId } });
  if (!existing) return { count: 0 };
  validateRunDate(input.ranAt ?? existing.ranAt);
  const run = await tx.run.update({ where: { id: runId }, data: { ...input, ...(input.durationSeconds != null && input.durationSeconds !== existing.durationSeconds ? { activeMs: null } : {}) } });
  await tx.workout.upsert({ where: { id: runId }, create: {
    id: run.id, userId, title: "Running", status: "COMPLETED", activityType: "RUN", scheduledAt: run.ranAt,
    distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds,
  }, update: { scheduledAt: run.ranAt, distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds, status: "COMPLETED" } });
  return { count: 1 };
});
export const deleteRunForUser = (userId: string, runId: string) => prisma.$transaction(async (tx) => {
  const result = await tx.run.deleteMany({ where: { id: runId, userId } });
  if (result.count) await tx.workout.deleteMany({ where: { id: runId, userId } });
  return result;
});
export const createRunForUser = async (userId: string, input: RunInput, activityType: "RUN" | "WALK" = "RUN") => {
  validateRunDate(input.ranAt ?? new Date());
  const { plannedWorkoutId, activityDetails, ...runInput } = input;
  const { title, description, ...privateDetails } = activityDetails ?? {};
  const activityName = activityType === "WALK" ? "walk" : "run";
  const findSavedTrack = async () => {
    if (!runInput.trackingId) return null;
    const existing = await prisma.run.findUnique({ where: { userId_trackingId: { userId, trackingId: runInput.trackingId } } });
    if (!existing) return null;
    const workout = await prisma.workout.findFirst({ where: { id: existing.id, userId }, select: { activityType: true } });
    if ((workout?.activityType ?? "RUN") !== activityType) throw new WorkoutError("This GPS recording belongs to another activity type.");
    return { ...existing, distanceKm: Number(existing.distanceKm) };
  };
  const existing = await findSavedTrack();
  if (existing) return existing;
  try { return await prisma.$transaction(async (tx) => {
    if (plannedWorkoutId) {
      const plan = await tx.workout.findFirst({ where: { id: plannedWorkoutId, userId, activityType, status: "PENDING" } });
      if (!plan) throw new WorkoutError(`This planned ${activityName} is unavailable or already completed.`);
    }
    const run = await tx.run.create({ data: { userId, ...runInput, ...privateDetails, ...(plannedWorkoutId ? { id: plannedWorkoutId } : {}) } });
    if (plannedWorkoutId) {
      const updated = await tx.workout.updateMany({ where: { id: plannedWorkoutId, userId, activityType, status: "PENDING" }, data: {
        status: "COMPLETED", wasScheduled: true, scheduledAt: run.ranAt,
        distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds,
        ...(title ? { title } : {}), ...(description ? { comments: description } : {}),
      } });
      if (!updated.count) throw new WorkoutError(`This planned ${activityName} is already completed.`);
    } else await tx.workout.create({ data: {
      id: run.id, userId, title: title || (activityType === "WALK" ? "Walking" : "Running"), activityType, status: "COMPLETED", scheduledAt: run.ranAt,
      distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds,
      comments: description || (run.caloriesBurned == null ? null : `Calories burned: ${run.caloriesBurned} kcal`),
    } });
    return { ...run, distanceKm: Number(run.distanceKm) };
  }); } catch (error) {
    if (input.trackingId && typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const existing = await findSavedTrack();
      if (existing) return existing;
    }
    throw error;
  }
};
