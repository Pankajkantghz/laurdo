import { utcDateKey } from "../../utils/date.js";

type Workout = { id: string; scheduledAt: Date; workoutExercises: { exerciseId?: string | null; exerciseName?: string; sets: number; reps: number; weight: unknown; isBodyweight?: boolean }[] };
export const buildExerciseAnalytics = (workouts: Workout[]) => {
  type Point = { workoutId: string; date: string; maxWeight: number; totalSets: number; totalReps: number; totalVolume: number };
  const exercises = new Map<string, { id: string; label: string; maxWeight: number; totalSets: number; totalReps: number; totalVolume: number; sessionsCount: number; progression: Point[]; repProgression: Point[] }>();
  for (const workout of workouts) {
    const perWorkout = new Map<string, Point>();
    for (const item of workout.workoutExercises) {
      if (!item.exerciseId && !item.exerciseName) continue;
      const id = item.exerciseId ?? `saved:${item.exerciseName!.toLowerCase().trim()}`;
      const value = exercises.get(id) ?? { id, label: item.exerciseName || "Exercise", maxWeight: 0, totalSets: 0, totalReps: 0, totalVolume: 0, sessionsCount: 0, progression: [], repProgression: [] };
      const weight = item.isBodyweight ? 0 : Number(item.weight ?? 0);
      const reps = item.sets * item.reps;
      const point = perWorkout.get(id) ?? { workoutId: workout.id, date: utcDateKey(workout.scheduledAt), maxWeight: 0, totalSets: 0, totalReps: 0, totalVolume: 0 };
      point.maxWeight = Math.max(point.maxWeight, weight);
      point.totalSets += item.sets; point.totalReps += reps; point.totalVolume += weight * reps;
      perWorkout.set(id, point); exercises.set(id, value);
    }
    for (const [id, point] of perWorkout) {
      const value = exercises.get(id)!;
      value.sessionsCount++; value.totalSets += point.totalSets; value.totalReps += point.totalReps; value.totalVolume += point.totalVolume; value.maxWeight = Math.max(value.maxWeight, point.maxWeight);
      value.repProgression.push(point);
      if (point.maxWeight > 0) value.progression.push(point);
    }
  }
  return [...exercises.values()].sort((a, b) => a.label.localeCompare(b.label));
};
