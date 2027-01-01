import { buildExerciseAnalytics } from "./exercise-analytics.js";
import { GLOBAL_EXERCISES, catalogExercise } from "../../../constants/exercise-catalog.js";
import {
  MovementFocus,
  MuscleCategory,
} from "../../../generated/prisma/client.js";
import { utcDateKey } from "../../../utils/date.js";

const movementFoci: { key: MovementFocus; label: string }[] = [
  { key: "BENCH_PRESS", label: "Bench Press" },
  { key: "DEADLIFT", label: "Deadlift" },
  { key: "BACK_SQUAT", label: "Back Squat" },
  { key: "SNATCH", label: "Snatch" },
  { key: "CLEAN_AND_JERK", label: "Clean and Jerk" },
];

const muscleGroups: { key: MuscleCategory; label: string }[] = [
  { key: "CHEST", label: "Chest" },
  { key: "BACK", label: "Back" },
  { key: "SHOULDER", label: "Shoulders" },
  { key: "BICEPS", label: "Biceps" },
  { key: "TRICEPS", label: "Triceps" },
  { key: "FOREARMS", label: "Forearms" },
  { key: "ABS", label: "Abs" },
  { key: "LEG", label: "Legs" },
  { key: "GLUTES", label: "Glutes" },
  { key: "CARDIO", label: "Cardio" },
  { key: "FLEXIBILITY", label: "Flexibility" },
  { key: "OTHER", label: "Other / unclassified" },
];

type WorkoutRow = {
  id: string;
  scheduledAt: Date;
  durationSeconds?: number | null;
  workoutExercises: {
    sets: number;
    reps: number;
    measurementType?: "REPS" | "TIME";
    exerciseName?: string;
    exerciseId?: string | null;
    weight: unknown;
    isBodyweight?: boolean;
    setEntries?: unknown;
    exercise: {
      category: MuscleCategory;
      movementFocus: MovementFocus | null;
    } | null;
  }[];
};
type RepPoint = { workoutId: string; date: string; totalReps: number };

const toNumber = (value: unknown): number => Number(value ?? 0);

const readSetEntries = (value: unknown, fallback: { reps: number; weight: unknown; isBodyweight?: boolean }[]) => {
  if (!Array.isArray(value)) return fallback;
  const entries = value.flatMap((item): { reps: number; weight: unknown; isBodyweight?: boolean }[] => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return [];
    const entry = item as Record<string, unknown>;
    if (typeof entry.reps !== "number") return [];
    return [{ reps: entry.reps, weight: entry.weight, isBodyweight: typeof entry.isBodyweight === "boolean" ? entry.isBodyweight : false }];
  });
  return entries.length ? entries : fallback;
};

export const buildWorkoutAnalytics = (workouts: WorkoutRow[]) => {
  const matchedNames = new Map<MovementFocus, Set<string>>();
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
        repProgression: [] as RepPoint[],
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
      repProgression: RepPoint[];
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

  const workoutHistory: { id: string; date: string; sets: number; reps: number; volume: number; durationSeconds: number | null; exercises: { name: string; sets: number; reps: number; volume: number; maxWeight: number; seconds?: number }[] }[] = [];
  const muscleDays = new Map<string, Partial<Record<MuscleCategory, number>>>();
  for (const workout of workouts) {
    const before = { sets: overallWorkoutTotals.totalSets, reps: overallWorkoutTotals.totalReps, volume: overallWorkoutTotals.totalVolume };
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
    const exerciseDetails: (typeof workoutHistory)[number]["exercises"] = [];
    for (const item of workout.workoutExercises) {
      const setEntries = readSetEntries(item.setEntries, Array.from({ length: item.sets }, () => ({ reps: item.reps, weight: item.weight, isBodyweight: item.isBodyweight })));
      const sets = setEntries.length;
      const reps = item.measurementType === "TIME" ? 0 : setEntries.reduce((sum, set) => sum + set.reps, 0);
      const weight = item.measurementType === "TIME" ? 0 : setEntries.reduce((maximum, set) => Math.max(maximum, toNumber(set.weight)), 0);
      const volume = item.measurementType === "TIME" ? 0 : setEntries.reduce((sum, set) => sum + set.reps * toNumber(set.weight), 0);
      exerciseDetails.push({ name: item.exerciseName || "Exercise", sets, reps, volume, maxWeight: weight,
        ...(item.measurementType === "TIME" ? { seconds: setEntries.reduce((sum, set) => sum + set.reps, 0) } : {}) });
      overallWorkoutTotals.totalSets += sets;
      overallWorkoutTotals.totalReps += reps;
      overallWorkoutTotals.totalVolume += volume;
      const known = item.exerciseName ? catalogExercise(item.exerciseName) : undefined;
      const focus = item.exercise?.movementFocus && item.exercise.movementFocus !== "OTHER" ? item.exercise.movementFocus : known?.movementFocus;
      if (focus && movementStats[focus]) {
        if (item.exerciseName) { const names = matchedNames.get(focus) ?? new Set<string>(); names.add(item.exerciseName); matchedNames.set(focus, names); }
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

      const storedCategory = item.exercise?.category;
      const category = !storedCategory || storedCategory === "OTHER" || storedCategory === "BICEPS_TRICEPS" || (storedCategory === "LEG" && known?.category === "GLUTES")
        ? known?.category ?? "OTHER" : storedCategory;
      if (muscleStats[category]) {
        const stats = muscleStats[category];
        stats.totalVolume += volume;
        stats.totalSets += sets;
        stats.totalReps += reps;
        musclesByWorkout.add(category);
        const day = utcDateKey(workout.scheduledAt);
        const counts = muscleDays.get(day) ?? {};
        counts[category] = (counts[category] ?? 0) + sets;
        muscleDays.set(day, counts);
      }
    }
    workoutHistory.push({
      id: workout.id, date: utcDateKey(workout.scheduledAt),
      sets: overallWorkoutTotals.totalSets - before.sets,
      reps: overallWorkoutTotals.totalReps - before.reps,
      volume: overallWorkoutTotals.totalVolume - before.volume,
      durationSeconds: workout.durationSeconds ?? null,
      exercises: exerciseDetails,
    });
    for (const [focus, stats] of focusByWorkout) {
      movementStats[focus].sessionsCount += 1;
      if (stats.totalReps > 0) movementStats[focus].repProgression.push({ workoutId: workout.id, date: utcDateKey(workout.scheduledAt), totalReps: stats.totalReps });
      if (stats.maxWeight > 0) movementStats[focus].progression.push({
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
    workoutHistory,
    muscleHistory: [...muscleDays].sort(([a], [b]) => a.localeCompare(b)).map(([date, sets]) => ({ date, sets })),
    exerciseAnalytics: buildExerciseAnalytics(workouts),
    movementFocusAnalytics: Object.fromEntries(
      movementFoci.map(({ key, label }) => [
        key,
        { label, ...movementStats[key], matchedExercises: [...(matchedNames.get(key) ?? [])].sort(), supportedExercises: GLOBAL_EXERCISES.filter(exercise => exercise.movementFocus === key).map(exercise => exercise.name) },
      ]),
    ),
    muscleVolume: muscleGroups.filter(({ key }) => !["CARDIO", "FLEXIBILITY", "OTHER"].includes(key) || muscleStats[key].totalSets > 0).map(({ key, label }) => ({
      category: key,
      label,
      totalVolume: muscleStats[key].totalVolume,
      sessionsCount: muscleStats[key].sessions.size,
      totalSets: muscleStats[key].totalSets,
      totalReps: muscleStats[key].totalReps,
    })),
  };
};
