import { activityDetailPath } from "../../lib/activity-route";
import { returnFrom } from "../../lib/routes";
import { useExercisePickerRoute } from "../../lib/use-panel-param";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { Feedback } from "../../components/common/Feedback";
import { WorkoutForm, type ExerciseOption, type WorkoutInput } from "./WorkoutForm";
import type { Workout } from "./WorkoutsPage";
import type { WorkoutTemplate } from "./routines/SavedWorkouts";

export function ScheduledWorkoutPage() {
  const { id } = useParams();
  const { api, user } = useApi();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const fromRoutine = search.get("source") === "routine";
  const requestedReturn = (location.state as { returnTo?: string } | null)?.returnTo;
  const picker = useExercisePickerRoute();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [exercises, setExercises] = useState<ExerciseOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null); setWorkout(null);
    if (!id) { setError("Workout not found."); setLoading(false); return; }
    const loadWorkout = async (): Promise<Workout> => {
      if (!fromRoutine) return (await api.request<{ data: Workout }>(`/workouts/${encodeURIComponent(id)}`)).data;
      const { data } = await api.request<{ data: WorkoutTemplate[] }>("/workouts/templates");
      const routine = data.find(item => item.id === id);
      if (!routine || (routine.activityType ?? "GYM") !== "GYM") throw new Error("Workout routine not found.");
      return {
        id: routine.id, title: routine.title, comments: routine.comments, activityType: "GYM",
        scheduledAt: new Date().toISOString(), status: "PENDING",
        workoutExercises: routine.exercises.map((item, index) => ({
          ...item, id: `${routine.id}-${index}`, exerciseName: "", weight: item.weight ?? null,
        })),
      };
    };
    void Promise.all([
      loadWorkout(),
      api.request<{ data: ExerciseOption[] }>("/exercises"),
    ]).then(([session, catalog]) => {
      if (cancelled) return;
      if (session.status !== "PENDING" || (session.activityType ?? "GYM") !== "GYM") {
        setError("This workout is no longer available to start.");
        return;
      }
      if (session.workoutExercises.some(item => !item.exerciseId || !catalog.data.some(exercise => exercise.id === item.exerciseId))) {
        setError("Replace deleted exercises in the scheduled workout before starting.");
        return;
      }
      setWorkout(session); setExercises(catalog.data);
    }).catch(err => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load workout");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [api, id, fromRoutine]);

  const initial = useMemo<Partial<WorkoutInput> | undefined>(() => workout ? ({
    title: workout.title, activityType: "GYM", status: "COMPLETED", wasScheduled: !fromRoutine,
    scheduledAt: new Date().toISOString(), comments: workout.comments ?? "",
    exercises: workout.workoutExercises.flatMap(item => item.exerciseId ? [{
      exerciseId: item.exerciseId, sets: item.sets, reps: item.reps,
      measurementType: item.measurementType ?? "REPS", weight: item.weight == null ? null : Number(item.weight),
      isBodyweight: item.isBodyweight ?? false, isCompleted: false,
      setEntries: item.setEntries?.map(set => ({ ...set, isCompleted: false })),
      restSeconds: item.restSeconds ?? undefined, notes: item.notes,
    }] : []),
  }) : undefined, [workout, fromRoutine]);
  const draftKey = user && id ? `laurdo:workout-session:${user.id}:${fromRoutine ? "routine" : "scheduled"}:${id}` : undefined;
  const finish = async (value: WorkoutInput) => {
    if (!id || saving) return;
    setSaving(true); setError(null);
    try {
      const result = await api.request<{ data: Workout }>(fromRoutine ? "/workouts" : `/workouts/${encodeURIComponent(id)}`, {
        method: fromRoutine ? "POST" : "PATCH",
        body: JSON.stringify({ ...value, status: "COMPLETED", wasScheduled: !fromRoutine }),
      });
      if (draftKey) {
        try { sessionStorage.removeItem(draftKey); sessionStorage.removeItem(`${draftKey}:selection`); } catch { /* Storage is optional. */ }
      }
      navigate(activityDetailPath("workout", result.data.id), {
        replace: true, state: { returnTo: requestedReturn, fallback: fromRoutine ? "/workouts/gym/saved" : "/workouts/gym/scheduled" },
      });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not finish workout"); }
    finally { setSaving(false); }
  };
  const back = () => {
    if (picker.exercisePickerOpen) picker.onExercisePickerOpenChange(false);
    else returnFrom(navigate, requestedReturn, fromRoutine ? "/workouts/gym/saved" : "/workouts/gym/scheduled");
  };
  return <main className="flex h-dvh min-h-0 flex-col bg-canvas text-ink">
    <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-4">
      <button type="button" onClick={back} aria-label={t("Back")} className="grid size-11 shrink-0 place-items-center border border-accent text-accent hover:bg-accent-soft"><ArrowLeft size={21} /></button>
      <h1 className="text-2xl font-bold tracking-tight uppercase">{workout?.title ?? t("Workout in progress")}</h1>
    </header>
    <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4">
      {loading ? <p role="status" className="text-sm text-muted">{t("Loading…")}</p> : !workout
        ? <Feedback error={error ?? "Workout not found."} />
        : <WorkoutForm {...picker} exercises={exercises} initial={initial} draftKey={draftKey} onSubmit={finish}
          submitting={saving} error={error} submitLabel="Finish workout" onCancel={back}
          activityTypeLocked startTimerOnOpen fullWidthActions />}
    </div>
  </main>;
}
