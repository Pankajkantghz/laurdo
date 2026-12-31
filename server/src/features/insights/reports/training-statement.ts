import { dateKeyInTimeZone } from "../../../utils/date.js";

type StatementWorkout = {
  scheduledAt: Date;
  workoutExercises: {
    exerciseName: string; sets: number; reps: number; weight: unknown;
    isBodyweight: boolean; measurementType: "REPS" | "TIME"; setEntries: unknown;
    exercise: { category: string } | null;
  }[];
};

export type TrainingStatementRow = {
  date: string; exercise: string; muscle: string; set: number; reps: number | null;
  seconds: number | null; weight: number | null; volume: number | null; bodyweight: boolean;
};

const muscleNames: Record<string, string> = {
  CHEST: "Chest", SHOULDER: "Shoulders", BACK: "Back", LEG: "Legs",
  BICEPS_TRICEPS: "Arms", BICEPS: "Biceps", TRICEPS: "Triceps", GLUTES: "Glutes",
  ABS: "Core", FOREARMS: "Forearms", CARDIO: "Cardio", FLEXIBILITY: "Flexibility", OTHER: "Other",
};
const round = (value: number) => Math.round(value * 100) / 100;
const positive = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

export function buildTrainingStatement(workouts: StatementWorkout[], from: string, to: string, timeZone = "UTC") {
  const rows: TrainingStatementRow[] = [];
  for (const workout of [...workouts].sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())) {
    const date = dateKeyInTimeZone(workout.scheduledAt, timeZone);
    if (date < from || date > to) continue;
    for (const exercise of workout.workoutExercises) {
      const entries = Array.isArray(exercise.setEntries) ? exercise.setEntries.filter(
        (entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null && !Array.isArray(entry) && typeof entry.reps === "number",
      ) : [];
      const sets = entries.length ? entries : Array.from({ length: Math.max(0, exercise.sets) }, () => ({
        reps: exercise.reps, weight: exercise.weight, isBodyweight: exercise.isBodyweight,
      }));
      sets.forEach((entry, index) => {
        const count = positive(entry.reps);
        const timed = exercise.measurementType === "TIME";
        const weight = timed ? null : positive(entry.weight);
        rows.push({
          date, exercise: exercise.exerciseName, muscle: muscleNames[exercise.exercise?.category ?? "OTHER"] ?? "Other",
          set: index + 1, reps: timed ? null : count, seconds: timed ? count : null,
          weight, volume: weight != null && count != null ? round(weight * count) : null,
          bodyweight: Boolean(entry.isBodyweight ?? exercise.isBodyweight),
        });
      });
    }
  }
  const days = new Map<string, { date: string; sets: number; volume: number }>();
  for (const row of rows) {
    const day = days.get(row.date) ?? { date: row.date, sets: 0, volume: 0 };
    day.sets++;
    day.volume = round(day.volume + (row.volume ?? 0));
    days.set(row.date, day);
  }
  const dayTotals = [...days.values()];
  return {
    from, to, rows, dayTotals,
    summary: { trainingDays: dayTotals.length, totalSets: rows.length, totalVolume: round(dayTotals.reduce((sum, day) => sum + day.volume, 0)) },
  };
}
