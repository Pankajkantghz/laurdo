import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate } from "../../utils/date.js";
import { buildTrainingStatement } from "./reports/training-statement.js";

export async function getTrainingStatement(userId: string, from: string, to: string, timeZone?: string) {
  // Include adjacent UTC days before filtering by the client's calendar date.
  const day = 86400000;
  const workouts = await prisma.workout.findMany({
    where: {
      userId, status: "COMPLETED", activityType: "GYM",
      scheduledAt: {
        gte: new Date(dateKeyToUtcDate(from).getTime() - day),
        lt: new Date(dateKeyToUtcDate(to).getTime() + 2 * day),
      },
    },
    orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    select: {
      scheduledAt: true,
      workoutExercises: {
        orderBy: { sortOrder: "asc" },
        select: {
          exerciseName: true, sets: true, reps: true, weight: true,
          isBodyweight: true, measurementType: true, setEntries: true,
          exercise: { select: { category: true } },
        },
      },
    },
  });
  return buildTrainingStatement(workouts, from, to, timeZone);
}
