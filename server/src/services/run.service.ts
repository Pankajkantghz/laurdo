import { prisma } from "../loaders/prisma.js";
import { utcDateKey } from "../utils/date.js";
import { WorkoutError } from "../features/workouts/workout-error.js";

type RunInput = { distanceKm: number; durationSeconds: number; caloriesBurned?: number | null; ranAt?: Date };
const validateRunDate = (date: Date) => {
  if (utcDateKey(date) > utcDateKey(new Date())) throw new WorkoutError("Future activities must be scheduled from Workouts.");
};
export const updateRunForUser = (userId: string, runId: string, input: Partial<RunInput>) => prisma.$transaction(async (tx) => {
  const existing = await tx.run.findFirst({ where: { id: runId, userId } });
  if (!existing) return { count: 0 };
  validateRunDate(input.ranAt ?? existing.ranAt);
  const run = await tx.run.update({ where: { id: runId }, data: input });
  await tx.workout.upsert({ where: { id: runId }, create: {
    id: run.id, userId, title: "Running", status: "COMPLETED", activityType: "RUN", scheduledAt: run.ranAt,
    distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds,
  }, update: { scheduledAt: run.ranAt, distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds, activityType: "RUN", status: "COMPLETED" } });
  return { count: 1 };
});
export const deleteRunForUser = (userId: string, runId: string) => prisma.$transaction(async (tx) => {
  const result = await tx.run.deleteMany({ where: { id: runId, userId } });
  if (result.count) await tx.workout.deleteMany({ where: { id: runId, userId } });
  return result;
});
export const createRunForUser = async (userId: string, input: RunInput) => {
  validateRunDate(input.ranAt ?? new Date());
  return prisma.$transaction(async (tx) => {
    const run = await tx.run.create({ data: { userId, ...input } });
    await tx.workout.create({ data: {
      id: run.id, userId, title: "Running", activityType: "RUN", status: "COMPLETED", scheduledAt: run.ranAt,
      distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds,
      comments: run.caloriesBurned == null ? null : `Calories burned: ${run.caloriesBurned} kcal`,
    } });
    return { ...run, distanceKm: Number(run.distanceKm) };
  });
};
