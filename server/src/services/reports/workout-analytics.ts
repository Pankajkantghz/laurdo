import {
  MovementFocus,
  MuscleCategory,
} from "../../generated/prisma/client.js";
import { utcDateKey } from "../../utils/date.js";

const movementFoci: { key: MovementFocus; label: string }[] = [
  { key: "BENCH_PRESS", label: "Bench Press" },
  { key: "DEADLIFT", label: "Deadlift" },
  { key: "BACK_SQUAT", label: "Back Squat" },
  { key: "SNATCH", label: "Snatch" },
  { key: "CLEAN_AND_JERK", label: "Clean and Jerk" },
];

const muscleGroups: { key: MuscleCategory; label: string }[] = [
  { key: "LEG", label: "Legs" },
  { key: "CHEST", label: "Chest" },
  { key: "BACK", label: "Back" },
];

type WorkoutRow = {
  id: string;
  scheduledAt: Date;
  workoutExercises: {
    sets: number;
    reps: number;
    weight: unknown;
    exercise: {
      category: MuscleCategory;
      movementFocus: MovementFocus | null;
    } | null;
  }[];
};

const toNumber = (value: unknown): number => Number(value ?? 0);

export const buildWorkoutAnalytics = (workouts: WorkoutRow[]) => {
  const overallWorkoutTotals = {
    totalWorkouts: workouts.length,
    totalSets: 0,
    totalReps: 0,
    totalVolume: 0,
  };
  const movementStats = Object.fromEntries(
    movementFoci.map(({ key }) => [
      key,
      {
        maxWeight: 0,
        totalVolume: 0,
        sessionsCount: 0,
        totalSets: 0,
        totalReps: 0,
        progression: [] as {
          workoutId: string;
          date: string;
          maxWeight: number;
          totalVolume: number;
          totalSets: number;
          totalReps: number;
        }[],
      },
    ]),
  ) as Record<
    MovementFocus,
    {
      maxWeight: number;
      totalVolume: number;
      sessionsCount: number;
      totalSets: number;
      totalReps: number;
      progression: {
        workoutId: string;
        date: string;
        maxWeight: number;
        totalVolume: number;
        totalSets: number;
        totalReps: number;
      }[];
    }
  >;
  const muscleStats = Object.fromEntries(
    muscleGroups.map(({ key }) => [
      key,
      {
        totalVolume: 0,
        sessions: new Set<string>(),
        totalSets: 0,
        totalReps: 0,
      },
    ]),
  ) as Record<
    MuscleCategory,
    {
      totalVolume: number;
      sessions: Set<string>;
      totalSets: number;
      totalReps: number;
    }
  >;

  for (const workout of workouts) {
    const focusByWorkout = new Map<
      MovementFocus,
      {
        maxWeight: number;
        totalVolume: number;
        totalSets: number;
        totalReps: number;
      }
    >();
    const musclesByWorkout = new Set<MuscleCategory>();
    for (const item of workout.workoutExercises) {
      const sets = item.sets;
      const reps = item.reps * sets;
      const weight = toNumber(item.weight);
      const volume = reps * weight;
      overallWorkoutTotals.totalSets += sets;
      overallWorkoutTotals.totalReps += reps;
      overallWorkoutTotals.totalVolume += volume;
      if (!item.exercise) continue;

      const focus = item.exercise.movementFocus;
      if (focus && movementStats[focus]) {
        const stats = movementStats[focus];
        const current = focusByWorkout.get(focus) ?? {
          maxWeight: 0,
          totalVolume: 0,
          totalSets: 0,
          totalReps: 0,
        };
        current.maxWeight = Math.max(current.maxWeight, weight);
        current.totalVolume += volume;
        current.totalSets += sets;
        current.totalReps += reps;
        focusByWorkout.set(focus, current);
        stats.maxWeight = Math.max(stats.maxWeight, weight);
        stats.totalVolume += volume;
        stats.totalSets += sets;
        stats.totalReps += reps;
      }

      const category = item.exercise.category;
      if (muscleStats[category]) {
        const stats = muscleStats[category];
        stats.totalVolume += volume;
        stats.totalSets += sets;
        stats.totalReps += reps;
        musclesByWorkout.add(category);
      }
    }
    for (const [focus, stats] of focusByWorkout) {
      movementStats[focus].sessionsCount += 1;
      movementStats[focus].progression.push({
        workoutId: workout.id,
        date: utcDateKey(workout.scheduledAt),
        ...stats,
      });
    }
    for (const category of musclesByWorkout)
      muscleStats[category].sessions.add(workout.id);
  }

  return {
    overallWorkoutTotals,
    movementFocusAnalytics: Object.fromEntries(
      movementFoci.map(({ key, label }) => [
        key,
        { label, ...movementStats[key] },
      ]),
    ),
    muscleVolume: muscleGroups.map(({ key, label }) => ({
      category: key,
      label,
      totalVolume: muscleStats[key].totalVolume,
      sessionsCount: muscleStats[key].sessions.size,
      totalSets: muscleStats[key].totalSets,
      totalReps: muscleStats[key].totalReps,
    })),
  };
};
