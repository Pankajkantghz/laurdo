import { utcDateKey } from "../../../utils/date.js";

type Workout = { id: string; scheduledAt: Date; workoutExercises: { exerciseId?: string | null; exerciseName?: string; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: unknown; isBodyweight?: boolean; setEntries?: unknown }[] };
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
export const buildExerciseAnalytics = (workouts: Workout[]) => {
  type Point = { workoutId: string; date: string; maxWeight: number; totalSets: number; totalReps: number; totalVolume: number };
  const exercises = new Map<string, { id: string; label: string; maxWeight: number; totalSets: number; totalReps: number; totalVolume: number; sessionsCount: number; progression: Point[]; repProgression: Point[]; bestSet: { weight: number; reps: number } | null; estimatedOneRepMax: number | null }>();
  for (const workout of workouts) {
    const perWorkout = new Map<string, Point>();
    for (const item of workout.workoutExercises) {
      if (!item.exerciseId && !item.exerciseName) continue;
      const id = item.exerciseId ?? `saved:${item.exerciseName!.toLowerCase().trim()}`;
      const value = exercises.get(id) ?? { id, label: item.exerciseName || "Exercise", maxWeight: 0, totalSets: 0, totalReps: 0, totalVolume: 0, sessionsCount: 0, progression: [], repProgression: [], bestSet: null, estimatedOneRepMax: null };
      const setEntries = readSetEntries(item.setEntries, Array.from({ length: item.sets }, () => ({ reps: item.reps, weight: item.weight, isBodyweight: item.isBodyweight })));
      if (item.measurementType !== "TIME") for (const set of setEntries) {
        const weight = Number(set.weight ?? 0);
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 12 || set.isBodyweight) continue;
        const estimate = set.reps === 1 ? weight : weight * (1 + set.reps / 30);
        if (value.estimatedOneRepMax === null || estimate > value.estimatedOneRepMax) {
          value.estimatedOneRepMax = estimate;
          value.bestSet = { weight, reps: set.reps };
        }
      }
      const weight = item.measurementType === "TIME" ? 0 : setEntries.reduce((maximum, set) => Math.max(maximum, Number(set.weight ?? 0)), 0);
      const reps = item.measurementType === "TIME" ? 0 : setEntries.reduce((sum, set) => sum + set.reps, 0);
      const point = perWorkout.get(id) ?? { workoutId: workout.id, date: utcDateKey(workout.scheduledAt), maxWeight: 0, totalSets: 0, totalReps: 0, totalVolume: 0 };
      point.maxWeight = Math.max(point.maxWeight, weight);
      point.totalSets += setEntries.length; point.totalReps += reps; point.totalVolume += item.measurementType === "TIME" ? 0 : setEntries.reduce((sum, set) => sum + Number(set.weight ?? 0) * set.reps, 0);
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
