import { missingNutrientsByDate } from "../nutrition/missing-nutrients.js";
import { prisma } from "../../loaders/prisma.js";
import { addDaysToDateKey, dateKeyToUtcDate } from "../../utils/date.js";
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
  const selectedUtcEnd = new Date(`${selectedDate}T23:59:59.999Z`);
  const weekday = selectedUtcDate.getUTCDay();
  const weekStart = addDaysToDateKey(selectedDate, -(weekday === 0 ? 6 : weekday - 1));

  // Concurrent first visits can request the same report before the day exists.
  await prisma.dailyLog.createMany({
    data: [{ userId, date: selectedUtcDate }],
    skipDuplicates: true,
  });
  const todayNutrition = await prisma.dailyLog.findUniqueOrThrow({
    where: { userId_date: { userId, date: selectedUtcDate } },
  });

  const [nutritionRows, workouts, scheduledWorkouts, runs, habits, nutritionMeals] = await Promise.all([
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
        scheduledAt: { lte: selectedUtcEnd },
      },
      orderBy: { scheduledAt: "asc" },
      include: {
        workoutExercises: {
          include: { exercise: { select: { category: true, movementFocus: true } } },
        },
      },
    }),
    prisma.workout.findMany({
      where: {
        userId,
        wasScheduled: true,
        status: { in: ["PENDING", "COMPLETED"] },
        scheduledAt: { gte: dateKeyToUtcDate(weekStart), lte: selectedUtcEnd },
      },
      select: { status: true },
    }),
    prisma.run.findMany({
      where: { userId, ranAt: { lte: selectedUtcEnd } },
      select: { id: true, distanceKm: true, durationSeconds: true, caloriesBurned: true, ranAt: true, trackingId: true, maxSpeedKmh: true, elevationM: true },
      orderBy: { ranAt: "asc" },
    }),
    prisma.habit.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.nutritionMeal.findMany({
      where: { userId, date: { gte: dateKeyToUtcDate(nutritionStart), lte: selectedUtcDate } },
      select: { date: true, missingNutrients: true },
    }),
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
  const weeklyWorkouts = strengthWorkouts.filter(
    (workout) => workout.scheduledAt >= dateKeyToUtcDate(weekStart),
  );
  const weeklyAnalytics = buildWorkoutAnalytics(weeklyWorkouts);
  const gymDurations = strengthWorkouts.flatMap(workout => workout.durationSeconds == null ? [] : [workout.durationSeconds]);
  const muscleProgression = Array.from({ length: 8 }, (_, index) => {
    const week = addDaysToDateKey(weekStart, (index - 7) * 7);
    const weekEnd = new Date(`${addDaysToDateKey(week, 6)}T23:59:59.999Z`);
    const from = dateKeyToUtcDate(week);
    const rows = strengthWorkouts.filter(workout => workout.scheduledAt >= from && workout.scheduledAt <= weekEnd && workout.scheduledAt <= selectedUtcEnd);
    const analytics = buildWorkoutAnalytics(rows);
    return { week, muscleGroups: analytics.muscleVolume.map(({ category, label, totalSets }) => ({ category, label, totalSets })) };
  });
  const nutritionAnalytics = buildNutritionAnalytics(
    todayNutrition,
    nutritionRows,
    nutritionStart,
    selectedDate,
  );
  const missingByDay = missingNutrientsByDate(nutritionMeals);
  const missingToday = [...(missingByDay.get(selectedDate) ?? [])];
  // A migrated run and its workout share an ID. Count the canonical workout only,
  // including when it has been rescheduled or cancelled.
  const linkedWorkouts = runs.length ? await prisma.workout.findMany({ where: { userId, id: { in: runs.map((run) => run.id) } }, select: { id: true } }) : [];
  const linkedIds = new Set(linkedWorkouts.map((workout) => workout.id));
  const legacyRuns = runs.filter((run) => !linkedIds.has(run.id));
  const tracksById = new Map(runs.map(track => [track.id, track]));
  const runningRows = [
    ...legacyRuns.map(run => ({ ...run, source: "RUN" as const })),
    ...workouts.flatMap(workout => {
      if (workout.activityType !== "RUN" || !workout.distanceKm || !workout.durationSeconds) return [];
      const track = tracksById.get(workout.id);
      return [{
        id: workout.id, ranAt: workout.scheduledAt, distanceKm: { toNumber: () => workout.distanceKm! },
        durationSeconds: workout.durationSeconds, source: "WORKOUT" as const, activityVariant: workout.activityVariant,
        caloriesBurned: workout.estimatedCalories ?? track?.caloriesBurned ?? null, trackingId: track?.trackingId,
        maxSpeedKmh: track?.maxSpeedKmh, elevationM: track?.elevationM,
      }];
    }),
  ].sort((a, b) => a.ranAt.getTime() - b.ranAt.getTime());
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
      progression: muscleProgression,
    },
    scheduledCompletion: {
      from: weekStart,
      to: selectedDate,
      scheduledCount: scheduledWorkouts.length,
      completedCount: scheduledWorkouts.filter(workout => workout.status === "COMPLETED").length,
    },
    averageWorkoutDuration: {
      averageSeconds: gymDurations.length ? Math.round(gymDurations.reduce((sum, value) => sum + value, 0) / gymDurations.length) : null,
      sessionsCount: gymDurations.length,
    },
    ...nutritionAnalytics,
    dailyNutrition: { ...nutritionAnalytics.dailyNutrition, missingNutrients: missingToday },
    nutritionHistory: {
      ...nutritionAnalytics.nutritionHistory,
      entries: nutritionAnalytics.nutritionHistory.entries.map(entry => ({
        ...entry, missingNutrients: [...(missingByDay.get(entry.date) ?? [])],
      })),
    },
    runSummary: runningAnalytics,
    activitySummary: {
      totalSessions: workouts.length + legacyRuns.length,
      totalDurationSeconds: workouts.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0) + legacyRuns.reduce((sum, item) => sum + item.durationSeconds, 0),
      totalDistanceKm: workouts.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0) + legacyRuns.reduce((sum, item) => sum + Number(item.distanceKm), 0),
      entries: [...workouts.map((item) => ({ id: item.id, date: item.scheduledAt, type: item.activityType, distanceKm: item.distanceKm, durationSeconds: item.durationSeconds })), ...legacyRuns.map((item) => ({ id: item.id, date: item.ranAt, type: "RUN", distanceKm: Number(item.distanceKm), durationSeconds: item.durationSeconds }))].sort((a, b) => a.date.getTime() - b.date.getTime()),
    },
    otherActivitySummary: ["CYCLING", "WALK", "SWIMMING", "HIKING", "SKATING", "ROWING", "YOGA", "OTHER"].map((type) => {
      const entries = workouts.filter((workout) => workout.activityType === type);
      return {
        type, count: entries.length,
        distanceKm: entries.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0),
        durationSeconds: entries.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0),
        entries: entries.map(item => {
          const track = tracksById.get(item.id);
          return {
            id: item.id, title: item.title, date: item.scheduledAt, distanceKm: item.distanceKm, durationSeconds: item.durationSeconds,
            activityVariant: item.activityVariant, caloriesBurned: item.estimatedCalories,
            hasRoute: Boolean(track?.trackingId), maxSpeedKmh: track?.maxSpeedKmh, elevationM: track?.elevationM,
          };
        }),
      };
    }),
    ...habitAnalytics,
  };
};
