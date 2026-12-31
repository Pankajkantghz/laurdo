import { useEffect, useState } from "react";
import { useApi } from "../../../lib/api-context";
import { useExercisePickerRoute } from "../../../lib/use-panel-param";
import type { ActivityType } from "../../../lib/activity-types";
import type { ExerciseOption } from "../WorkoutForm";
import type { WorkoutTemplate } from "./SavedWorkouts";
import { RoutineEditor } from "./RoutineEditor";

export function RoutineRoute({ id, sport, exercises, onClose, onStart }: {
  id: string;
  sport: ActivityType | "all";
  exercises: ExerciseOption[];
  onClose: () => void;
  onStart: (routine: WorkoutTemplate) => void;
}) {
  const { api } = useApi();
  const picker = useExercisePickerRoute();
  const [routine, setRoutine] = useState<WorkoutTemplate>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (id === "new") return;
    const controller = new AbortController();
    api.request<{ data: WorkoutTemplate[] }>("/workouts/templates", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const match = data.find(item => item.id === id);
        if (match) setRoutine(match);
        else setError("Routine not found.");
      }).catch(() => {
        if (!controller.signal.aborted) setError("Could not load this routine.");
      });
    return () => controller.abort();
  }, [api, id]);

  if (error) return <p role="alert">{error} <button className="text-accent" onClick={onClose}>Back</button></p>;
  if (!routine && id !== "new") return <p role="status">Loading routine…</p>;
  return <RoutineEditor {...picker} exercises={exercises} routine={routine} activityTypeLocked
    activityType={routine?.activityType ?? (sport === "all" ? "GYM" : sport)}
    onClose={() => picker.exercisePickerOpen ? picker.onExercisePickerOpenChange(false) : onClose()}
    onStart={onStart} />;
}
