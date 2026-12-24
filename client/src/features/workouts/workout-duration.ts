import type { WorkoutInput } from "./WorkoutForm";

export const defaultRestSeconds = 60;
// Estimates include a short warm-up and time to set up each movement.
const secondsPerRep = 4;
const exerciseTransitionSeconds = 90;
const warmupSeconds = 300;

type PlannedExercise = Pick<WorkoutInput["exercises"][number], "sets" | "reps" | "setEntries" | "restSeconds" | "measurementType">;

export function estimatedWorkoutMinutes(exercises: PlannedExercise[]): number | null {
  if (!exercises.length) return null;

  const exerciseSeconds = exercises.reduce((total, exercise) => {
    const entries = exercise.setEntries;
    const setCount = entries?.length || exercise.sets;
    const totalTargets = entries?.length
      ? entries.reduce((sum, set) => sum + set.reps, 0)
      : setCount * exercise.reps;
    const workSeconds = exercise.measurementType === "TIME" ? totalTargets : totalTargets * secondsPerRep;
    const restSeconds = (exercise.restSeconds ?? defaultRestSeconds) * Math.max(0, setCount - 1);
    return total + workSeconds + restSeconds;
  }, 0);

  const totalSeconds = warmupSeconds + exerciseSeconds + Math.max(0, exercises.length - 1) * exerciseTransitionSeconds;
  return Math.max(1, Math.round(totalSeconds / 60));
}

export function formatWorkoutTime(minutes: number): string {
  const lower = Math.max(5, Math.floor(minutes * 0.85 / 5) * 5);
  const upper = Math.max(lower + 5, Math.ceil(minutes * 1.2 / 5) * 5);
  return `${lower}–${upper} min`;
}
