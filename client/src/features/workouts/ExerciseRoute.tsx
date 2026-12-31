import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { usePanelParam } from "../../lib/use-panel-param";
import { ExerciseDetailsDialog } from "./ExerciseDetailsDialog";
import type { ExerciseOption } from "./WorkoutForm";

export function useOpenExercise() {
  const panel = usePanelParam("exercise");
  return (exercise: ExerciseOption) => panel.open(exercise.id, { exercise });
}

// Render once above the page so a repeated exercise never opens several dialogs.
export function ExerciseRoute() {
  const { api } = useApi();
  const { value: id, close } = usePanelParam("exercise");
  const { state } = useLocation();
  const source: ExerciseOption | undefined = state?.exercise;
  const [result, setResult] = useState<ExerciseOption>();
  const [error, setError] = useState("");
  const exercise = source?.id === id ? source : result?.id === id ? result : undefined;
  useEffect(() => {
    if (!id || exercise) return;
    const controller = new AbortController();
    setError("");
    api.request<{ data: ExerciseOption[] }>("/exercises", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const match = data.find(item => item.id === id);
        if (match) setResult(match);
        else setError("Exercise unavailable.");
      }).catch(() => {
        if (!controller.signal.aborted) setError("Could not load the exercise.");
      });
    return () => controller.abort();
  }, [api, id, exercise]);

  if (!id) return null;
  if (!exercise) return <Dialog open page elevated title="Exercise details" onOpenChange={open => { if (!open) close(); }}>
    {error ? <p role="alert">{error}</p> : <p role="status">Loading exercise…</p>}
  </Dialog>;
  return <ExerciseDetailsDialog exercise={exercise} onClose={close} />;
}
