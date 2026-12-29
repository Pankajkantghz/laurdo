import { useState } from "react";
import { ExerciseGif } from "../exercises/ExerciseGif";
import type { TrainingEntry } from "./TrainingTracker";

type Exercise = NonNullable<TrainingEntry["exercises"]>[number];

function loggedVolume(exercise: Exercise) {
  if (exercise.measurementType === "TIME") return 0;
  if (exercise.setEntries?.length) {
    return exercise.setEntries.reduce((sum, set) => {
      const weight = Number(set.weight);
      return sum + (Number.isFinite(weight) && weight > 0 ? set.reps * weight : 0);
    }, 0);
  }
  const weight = Number(exercise.weight);
  return Number.isFinite(weight) && weight > 0 ? exercise.sets * exercise.reps * weight : 0;
}

export function FeedWorkoutExercises({ entry }: { entry: TrainingEntry }) {
  const [expanded, setExpanded] = useState(false);
  const exercises = entry.exercises ?? [];
  const volume = exercises.reduce((sum, exercise) => sum + loggedVolume(exercise), 0);
  const visible = expanded ? exercises : exercises.slice(0, 3);
  return <section className="md:hidden" aria-label="Workout exercises">
    <div className="mb-3 flex gap-8 border-b border-line pb-3">
      <div><span className="block text-[11px] text-muted">Time</span><strong className="text-base">{entry.durationSeconds ? `${Math.floor(entry.durationSeconds / 60)}m ${entry.durationSeconds % 60}s` : "—"}</strong></div>
      <div><span className="block text-[11px] text-muted">Logged volume</span><strong className="text-base">{volume > 0 ? `${Math.round(volume).toLocaleString()} kg` : "—"}</strong></div>
    </div>
    <ol className="space-y-1">
      {visible.map((exercise, index) => <li key={`${exercise.exerciseName}-${index}`} className="flex min-h-14 items-center gap-3 rounded-lg bg-soft/60 px-2 py-1.5">
        <ExerciseGif name={exercise.exerciseName} compact />
        <span className="min-w-0 text-sm"><strong className="font-semibold text-moss">{exercise.sets} {exercise.sets === 1 ? "set" : "sets"}</strong> {exercise.exerciseName}</span>
      </li>)}
    </ol>
    {exercises.length > 3 && <button type="button" onClick={() => setExpanded(value => !value)}
      className="mt-2 min-h-11 w-full text-center text-xs text-muted hover:text-ink">
      {expanded ? "Show fewer exercises" : `See ${exercises.length - 3} more exercises`}
    </button>}
  </section>;
}
