import { usePanelParam } from "../../lib/use-panel-param";
import { useState } from "react";
import { useLanguage } from "../../lib/language";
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
  const { t, locale } = useLanguage();
  const panel = usePanelParam("exercise");
  const exercises = entry.exercises ?? [];
  const [visibleCount, setVisibleCount] = useState(() => Math.min(exercises.length, 4));
  const volume = exercises.reduce((sum, exercise) => sum + loggedVolume(exercise), 0);
  const visible = exercises.slice(0, visibleCount);
  const remaining = exercises.length - visibleCount;
  const allVisible = remaining === 0;
  return (
    <section className="md:hidden" aria-label="Workout exercises">
      <dl className="feed-metrics feed-workout-metrics grid grid-cols-2 gap-4">
        <div>
          <dt>{t("Time")}</dt>
          <dd>{entry.durationSeconds ? `${Math.floor(entry.durationSeconds / 60)}m ${entry.durationSeconds % 60}s` : "—"}</dd>
        </div>
        <div>
          <dt>{t("Logged volume")}</dt>
          <dd>{volume > 0 ? `${Math.round(volume).toLocaleString(locale)} kg` : "—"}</dd>
        </div>
      </dl>
      <ol className="mt-4 flex flex-col gap-1">
        {visible.map((exercise, index) => (
          <li key={`${exercise.exerciseName}-${index}`} className="feed-exercise-row flex min-h-11 items-center gap-2 bg-soft p-1">
            <button type="button" aria-label={`View ${exercise.exerciseName} animation and details`}
              disabled={!exercise.exerciseId} onClick={() => exercise.exerciseId && panel.open(exercise.exerciseId)}
              className="size-9 shrink-0 overflow-hidden [&>*]:!size-full [&>*]:!rounded-none">
              <ExerciseGif name={exercise.exerciseName} compact still />
            </button>
            <span className="min-w-0 flex-1 text-xs leading-snug wrap-anywhere">
              <strong className="font-semibold tabular-nums">{exercise.sets} {t(exercise.sets === 1 ? "set" : "sets")}</strong> {exercise.exerciseName}
            </span>
          </li>
        ))}
      </ol>
      {exercises.length > 3 && (
        <button type="button" aria-expanded={allVisible} onClick={() => setVisibleCount(allVisible ? Math.min(exercises.length - 1, 4) : exercises.length)}
          className="mt-1 min-h-11 w-full text-center text-xs text-muted hover:text-ink">
          {allVisible ? "Show fewer exercises" : `See ${remaining} more ${remaining === 1 ? "exercise" : "exercises"}`}
        </button>
      )}
    </section>
  );
}
