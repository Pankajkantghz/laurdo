import { useEffect, useState } from "react";
import { useApi } from "../../../lib/api-context";
import { useDataRevision } from "../../../lib/data-sync";
import type { WorkoutTemplate } from "./SavedWorkouts";

export function useWorkoutTemplates() {
  const { api } = useApi();
  const revision = useDataRevision();
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .request<{ data: WorkoutTemplate[] }>("/workouts/templates")
      .then((result) => {
        if (active) setTemplates(result.data);
      })
      .catch((err) => {
        if (active)
          setError(
            err instanceof Error
              ? err.message
              : "Could not load saved workouts",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, revision]);
  return { templates, loading, error, setError };
}
