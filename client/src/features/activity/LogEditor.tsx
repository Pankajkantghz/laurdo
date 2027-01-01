import { useExercisePickerRoute } from "../../lib/use-panel-param";
import { notify } from "../../lib/notifications";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { WorkoutForm, type WorkoutInput, type ExerciseOption } from "../workouts/WorkoutForm";
import { useApi } from "../../lib/api-context";

type Run = { source?: string; id: string; ranAt: string; distanceKm: number; durationSeconds: number; caloriesBurned?: number | null };
export type SavedWorkoutLog = {
  id: string;
  title: string;
  status?: string;
  scheduledAt: string;
  activityType?: string;
  distanceKm?: number | string | null;
  durationSeconds?: number | null;
  comments?: string | null;
  workoutExercises: {
    exerciseName?: string;
    exercise?: { name?: string } | null;
    sets: number;
    reps: number;
    measurementType?: "REPS" | "TIME";
    weight?: number | string | null;
    isBodyweight?: boolean;
    restSeconds?: number | null;
    notes?: string | null;
    setEntries?: { reps: number; weight?: number | string | null; isBodyweight?: boolean; isCompleted?: boolean }[] | null;
  }[];
};
const localDateTime = (value: string) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export const LogEditor = ({ entry, onClose, onSaved }: {
  entry: { id: string; kind: "run" | "workout" }; onClose: () => void; onSaved: (workout?: SavedWorkoutLog) => void;
}) => {
  const { api } = useApi();
  const picker = useExercisePickerRoute();
  const [initial, setInitial] = useState<WorkoutInput>();
  const [catalog, setCatalog] = useState<ExerciseOption[]>([]);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [date, setDate] = useState("");
  const [calories, setCalories] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (entry.kind === "workout") {
          const [result, exercises] = await Promise.all([
            api.request<{ data: Omit<WorkoutInput, "exercises"> & { workoutExercises: { exerciseId: string | null; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: number | string | null; isBodyweight?: boolean; restSeconds?: number | null; notes?: string | null; isCompleted?: boolean; setEntries?: { reps: number; weight: number | null; isBodyweight?: boolean; isCompleted?: boolean }[] | null }[] } }>(`/workouts/${encodeURIComponent(entry.id)}`),
            api.request<{ data: ExerciseOption[] }>("/exercises"),
          ]);
          if (!active) return;
          const workout = result.data;
          if (workout.workoutExercises.some((item) => !item.exerciseId)) throw new Error("This workout contains a deleted exercise. Edit it from Workouts to replace that exercise first.");
          setInitial({ activityType: workout.activityType, activityVariant: workout.activityVariant, distanceKm: workout.distanceKm, durationSeconds: workout.durationSeconds, title: workout.title, scheduledAt: workout.scheduledAt, comments: workout.comments ?? "", status: workout.status, wasScheduled: workout.wasScheduled, exercises: workout.workoutExercises.map((item) => ({ ...item, exerciseId: item.exerciseId!, weight: item.weight == null ? null : Number(item.weight), isBodyweight: item.isBodyweight ?? false, restSeconds: item.restSeconds ?? undefined, setEntries: item.setEntries ?? undefined })) });
          setCatalog(exercises.data);
        } else {
          const result = await api.request<{ data: { runSummary: { entries: Run[] } } }>("/reports/progress");
          const run = result.data.runSummary.entries.find((item) => item.id === entry.id && item.source !== "WORKOUT");
          if (!run) throw new Error("Run no longer available. Refresh the activity log.");
          if (!active) return;
          setDistance(String(run.distanceKm)); setDuration(String(run.durationSeconds)); setDate(localDateTime(run.ranAt)); setCalories(run.caloriesBurned == null ? "" : String(run.caloriesBurned));
        }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Could not load log"); }
      finally { if (active) setLoading(false); }
    };
    void load(); return () => { active = false; };
  }, [api, entry.id, entry.kind]);
  const save = async (payload: unknown) => {
    setSaving(true); setError(null);
    try {
      if (entry.kind === "workout") {
        const result = await api.request<{ data: SavedWorkoutLog }>(`/workouts/${encodeURIComponent(entry.id)}`, { method: "PATCH", body: JSON.stringify(payload) });
        notify.success("Activity updated.");
        onSaved(result.data);
        return;
      }
      await api.request(`/runs/${encodeURIComponent(entry.id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      notify.success("Activity updated.");
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save log"); }
    finally { setSaving(false); }
  };
  const saveRun = (event: FormEvent) => {
    event.preventDefault();
    void save({ distanceKm: Number(distance), durationSeconds: Number(duration), ranAt: new Date(date).toISOString(), caloriesBurned: calories ? Number(calories) : null });
  };
  const workoutPage = entry.kind === "workout";
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) { if (picker.exercisePickerOpen) picker.onExercisePickerOpenChange(false); else onClose(); } }} page={workoutPage}
    titleClassName={workoutPage ? "!text-2xl !font-bold" : ""}
    className={workoutPage ? "!flex !flex-col !overflow-hidden !pb-0" : ""}
    contentClassName={workoutPage ? "!flex !min-h-0 !flex-1 !flex-col !overflow-hidden" : ""}
    title={entry.kind === "run" ? "Edit run log" : "Edit workout"}>
    {loading ? <Feedback loading /> : entry.kind === "workout" && initial ? <WorkoutForm {...picker} exercises={catalog} initial={initial} onSubmit={save} submitting={saving} error={error} submitLabel="Save changes" editLogMode activityTypeLocked showWorkoutTimer={false} fullWidthActions /> : entry.kind === "run" && date ? <form className="space-y-4" onSubmit={saveRun}><Field label="Distance (km)" type="number" step="0.01" min="0.01" max="9999.99" value={distance} onChange={(event) => setDistance(event.target.value)} required /><Field label="Duration (seconds)" type="number" min="1" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} required /><Field label="Date and time" type="datetime-local" value={date} onChange={(event) => setDate(event.target.value)} required /><Field label="Calories burned (optional)" type="number" min="0" step="1" value={calories} onChange={(event) => setCalories(event.target.value)} /><Feedback error={error} /><Button className="w-full" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button></form> : <Feedback error={error} />}
  </Dialog>;
};
