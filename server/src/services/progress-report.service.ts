import { prisma } from "../loaders/prisma.js";
import { addDaysToDateKey, dateKeyToUtcDate } from "../utils/date.js";
import { buildHabitAnalytics } from "./reports/habit-analytics.js";
import { buildNutritionAnalytics } from "./reports/nutrition-analytics.js";
import { buildRunningAnalytics } from "./reports/running-analytics.js";
import { buildWorkoutAnalytics } from "./reports/workout-analytics.js";

const NUTRITION_HISTORY_DAYS = 30;
const HABIT_HISTORY_DAYS = 365;
const HEATMAP_DAYS = 365;

export const getProgressReport = async (
  userId: string,
  selectedDate: string,
) => {
  const selectedUtcDate = dateKeyToUtcDate(selectedDate);
  const nutritionStart = addDaysToDateKey(
    selectedDate,
    -(NUTRITION_HISTORY_DAYS - 1),
  );
  const heatmapStart = addDaysToDateKey(selectedDate, -(HEATMAP_DAYS - 1));
  const habitHistoryStart = addDaysToDateKey(
    selectedDate,
    -(HABIT_HISTORY_DAYS - 1),
  );

  const todayNutrition = await prisma.dailyLog.upsert({
    where: { userId_date: { userId, date: selectedUtcDate } },
    create: { userId, date: selectedUtcDate },
    update: {},
  });

  const [nutritionRows, workouts, runs, habits] = await Promise.all([
    prisma.dailyLog.findMany({
      where: {
        userId,
        date: {
          gte: dateKeyToUtcDate(nutritionStart),
          lte: selectedUtcDate,
        },
      },
      orderBy: { date: "asc" },
    }),
    prisma.workout.findMany({
      where: {
        userId,
        status: "COMPLETED",
        scheduledAt: { lte: new Date(`${selectedDate}T23:59:59.999Z`) },
      },
      orderBy: { scheduledAt: "asc" },
      include: {
        workoutExercises: {
          include: { exercise: { select: { category: true, movementFocus: true } } },
        },
      },
    }),
    prisma.run.findMany({
      where: { userId, ranAt: { lte: new Date(`${selectedDate}T23:59:59.999Z`) } },
      orderBy: { ranAt: "asc" },
    }),
    prisma.habit.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
  ]);

  const completions = habits.length
    ? await prisma.habitCompletion.findMany({
        where: {
          habitId: { in: habits.map((habit) => habit.id) },
          date: { lte: selectedUtcDate },
        },
        include: { habit: { select: { id: true, name: true } } },
        orderBy: { date: "asc" },
      })
    : [];

  const strengthWorkouts = workouts.filter((workout) => workout.activityType === "GYM");
  const workoutAnalytics = buildWorkoutAnalytics(strengthWorkouts);
  const weekday = selectedUtcDate.getUTCDay();
  const weekStart = addDaysToDateKey(selectedDate, -(weekday === 0 ? 6 : weekday - 1));
  const weeklyWorkouts = strengthWorkouts.filter(
    (workout) => workout.scheduledAt >= dateKeyToUtcDate(weekStart),
  );
  const weeklyAnalytics = buildWorkoutAnalytics(weeklyWorkouts);
  const nutritionAnalytics = buildNutritionAnalytics(
    todayNutrition,
    nutritionRows,
    nutritionStart,
    selectedDate,
  );
  // A migrated run and its workout share an ID. Count the canonical workout only,
  // including when it has been rescheduled or cancelled.
  const linkedWorkouts = runs.length ? await prisma.workout.findMany({ where: { userId, id: { in: runs.map((run) => run.id) } }, select: { id: true } }) : [];
  const linkedIds = new Set(linkedWorkouts.map((workout) => workout.id));
  const legacyRuns = runs.filter((run) => !linkedIds.has(run.id));
  const runningRows = [...legacyRuns.map((run) => ({ ...run, source: "RUN" as const })), ...workouts.filter((workout) => workout.activityType === "RUN" && workout.distanceKm && workout.durationSeconds).map((workout) => ({ id: workout.id, ranAt: workout.scheduledAt, distanceKm: { toNumber: () => workout.distanceKm! }, durationSeconds: workout.durationSeconds!, caloriesBurned: runs.find((run) => run.id === workout.id)?.caloriesBurned ?? null, source: "WORKOUT" as const }))].sort((a, b) => a.ranAt.getTime() - b.ranAt.getTime());
  const runningAnalytics = buildRunningAnalytics(runningRows);
  const habitAnalytics = buildHabitAnalytics(
    habits,
    completions,
    selectedDate,
    heatmapStart,
    habitHistoryStart,
  );

  return {
    date: selectedDate,
    timezone: "UTC",
    ...workoutAnalytics,
    weeklyTrainingVolume: {
      from: weekStart,
      to: selectedDate,
      totalSets: weeklyAnalytics.overallWorkoutTotals.totalSets,
      muscleGroups: weeklyAnalytics.muscleVolume,
    },
    ...nutritionAnalytics,
    runSummary: runningAnalytics,
    activitySummary: {
      totalSessions: workouts.length + legacyRuns.length,
      totalDurationSeconds: workouts.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0) + legacyRuns.reduce((sum, item) => sum + item.durationSeconds, 0),
      totalDistanceKm: workouts.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0) + legacyRuns.reduce((sum, item) => sum + Number(item.distanceKm), 0),
      entries: [...workouts.map((item) => ({ date: item.scheduledAt, type: item.activityType })), ...legacyRuns.map((item) => ({ date: item.ranAt, type: "RUN" }))].sort((a, b) => a.date.getTime() - b.date.getTime()),
    },
    otherActivitySummary: ["CYCLING", "WALK", "SWIMMING", "HIKING", "ROWING", "YOGA", "OTHER"].map((type) => {
      const entries = workouts.filter((workout) => workout.activityType === type);
      return { type, count: entries.length, distanceKm: entries.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0), durationSeconds: entries.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0), entries: entries.map((item) => ({ id: item.id, date: item.scheduledAt, distanceKm: item.distanceKm, durationSeconds: item.durationSeconds })) };
    }),
    ...habitAnalytics,
  };
};
