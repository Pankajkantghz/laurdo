import type { Workout } from "../workouts/WorkoutsPage";
import type { MuscleHistoryDay } from "./muscle-balance-data";
import type { WorkoutHistoryPoint } from "./workout-analytics-data";

type LegacyWorkout = Workout & {
  workoutExercises: (Workout["workoutExercises"][number] & { exercise?: { category?: string } | null })[];
};
type LiftPoint = { date: string; maxWeight: number };
type Lift = {
  id: string; label: string; maxWeight: number; sessionsCount: number; progression: LiftPoint[];
  bestSet: { weight: number; reps: number } | null; estimatedOneRepMax: number | null;
};

// Older API deployments return completed workouts with their exercises but omit
// the precomputed history arrays. Derive the same chart inputs from those logs.
export function legacyWorkoutInsights(workouts: LegacyWorkout[], until: string) {
  const history: WorkoutHistoryPoint[] = [];
  const muscles = new Map<string, Record<string, number>>();
  const lifts = new Map<string, Lift>();
  for (const workout of workouts) {
    const date = workout.scheduledAt?.slice(0, 10);
    if (workout.status !== "COMPLETED" || (workout.activityType && workout.activityType !== "GYM") ||
      !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > until) continue;
    const point: WorkoutHistoryPoint = { id: workout.id, date, sets: 0, reps: 0, volume: 0, durationSeconds: workout.durationSeconds ?? null, exercises: [] };
    const workoutLifts = new Map<string, number>();
    const counts = muscles.get(date) ?? {};
    for (const item of workout.workoutExercises ?? []) {
      const sets = item.setEntries?.length ? item.setEntries :
        Array.from({ length: Math.max(0, Math.min(1000, item.sets || 0)) }, () => ({ reps: item.reps, weight: item.weight == null ? null : Number(item.weight), isBodyweight: item.isBodyweight }));
      point.sets += sets.length;
      const category = item.exercise?.category ?? "OTHER";
      counts[category] = (counts[category] ?? 0) + sets.length;
      const id = item.exerciseId ?? (item.exerciseName ? `saved:${item.exerciseName.toLowerCase().trim()}` : null);
      let maxWeight = 0;
      let exerciseReps = 0, exerciseVolume = 0;
      const lift = id ? lifts.get(id) ?? { id, label: item.exerciseName || "Exercise", maxWeight: 0, sessionsCount: 0, progression: [], bestSet: null, estimatedOneRepMax: null } : null;
      for (const set of sets) {
        if (item.measurementType === "TIME") continue;
        const weight = Number(set.weight ?? 0);
        point.reps += set.reps;
        point.volume += set.reps * weight;
        exerciseReps += set.reps;
        exerciseVolume += set.reps * weight;
        maxWeight = Math.max(maxWeight, weight);
        if (lift && weight > 0 && !set.isBodyweight && Number.isInteger(set.reps) && set.reps >= 1 && set.reps <= 12) {
          const estimate = set.reps === 1 ? weight : weight * (1 + set.reps / 30);
          if (lift.estimatedOneRepMax == null || estimate > lift.estimatedOneRepMax) {
            lift.estimatedOneRepMax = estimate; lift.bestSet = { weight, reps: set.reps };
          }
        }
      }
      point.exercises!.push({ name: item.exerciseName || "Exercise", sets: sets.length, reps: exerciseReps, volume: exerciseVolume, maxWeight,
        ...(item.measurementType === "TIME" ? { seconds: sets.reduce((sum, set) => sum + set.reps, 0) } : {}) });
      if (lift && id) {
        lift.maxWeight = Math.max(lift.maxWeight, maxWeight);
        workoutLifts.set(id, Math.max(workoutLifts.get(id) ?? 0, maxWeight));
        lifts.set(id, lift);
      }
    }
    for (const [id, weight] of workoutLifts) {
      const lift = lifts.get(id)!;
      lift.sessionsCount++;
      if (weight > 0) lift.progression.push({ date, maxWeight: weight });
    }
    muscles.set(date, counts);
    history.push(point);
  }
  const muscleHistory: MuscleHistoryDay[] = [...muscles].sort(([a], [b]) => a.localeCompare(b)).map(([date, sets]) => ({ date, sets }));
  return { workoutHistory: history.sort((a, b) => a.date.localeCompare(b.date)), muscleHistory, exerciseAnalytics: [...lifts.values()] };
}
