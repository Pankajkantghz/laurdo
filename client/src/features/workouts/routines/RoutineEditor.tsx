import { useMemo, useState } from "react";
import { Dialog } from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { useLanguage } from "../../../lib/language";
import type { ActivityType } from "../../../lib/activity-types";
import { useApi } from "../../../lib/api-context";
import { notify } from "../../../lib/notifications";
import { publishDataChange } from "../../../lib/data-sync";
import type { WorkoutTemplate } from "./SavedWorkouts";
import { WorkoutForm, type ExerciseOption, type WorkoutInput } from "../WorkoutForm";

export function RoutineEditor({ exercises, activityType, activityTypeLocked = false, routine, onClose, onSaved, onStart, exercisePickerOpen, onExercisePickerOpenChange }: {
  exercises: ExerciseOption[];
  activityType: ActivityType;
  activityTypeLocked?: boolean;
  routine?: WorkoutTemplate;
  onClose: () => void;
  onSaved?: (activity: ActivityType) => void;
  onStart?: (routine: WorkoutTemplate) => void;
  exercisePickerOpen?: boolean;
  onExercisePickerOpenChange?: (open: boolean) => void;
}) {
  const { api } = useApi();
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<WorkoutInput | null>(null);
  const [savedRoutine, setSavedRoutine] = useState<WorkoutTemplate | null>(null);
  const [editingSnapshot, setEditingSnapshot] = useState<WorkoutTemplate | undefined>(routine);
  const finishReview = () => {
    if (!saved) return;
    onSaved?.(saved.activityType ?? activityType);
    onClose();
  };
  const initialRoutine = useMemo(() => ({
    activityType,
    status: "PENDING",
    title: editingSnapshot?.title,
    comments: editingSnapshot?.comments,
    exercises: editingSnapshot?.exercises,
  }), [activityType, editingSnapshot]);

  const save = async (value: WorkoutInput) => {
    setSaving(true);
    setError(null);
    try {
      const result = await api.request<{ data: WorkoutTemplate } | undefined>(editingSnapshot ? `/workouts/templates/${encodeURIComponent(editingSnapshot.id)}` : "/workouts/templates", {
        method: editingSnapshot ? "PATCH" : "POST",
        body: JSON.stringify({
          activityType: value.activityType ?? activityType,
          title: value.title,
          comments: value.comments,
          exercises: value.exercises,
        }),
      });
      setSavedRoutine({ id: editingSnapshot?.id ?? result?.data.id ?? "", activityType: value.activityType ?? activityType, title: value.title, comments: value.comments, exercises: value.exercises });
      setSaved(value);
      publishDataChange();
      notify.success(routine ? "Routine updated." : "Routine added to Saved workouts.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save routine");
    } finally {
      setSaving(false);
    }
  };
  if (saved) {
    const sets = saved.exercises.reduce((total, exercise) => total + exercise.sets, 0);
    return <Dialog open onOpenChange={value => { if (!value) finishReview(); }} title={t("Routine review")}
      className="!flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0"
      contentClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-4">
        <div role="status" className="rounded-xl border border-line bg-soft p-3.5">
          <p className="text-sm font-semibold">{t(editingSnapshot ? "Routine updated" : "Routine saved")}</p>
          <p className="mt-1 text-xs text-muted">{saved.exercises.length} {t("Exercises")} · {sets} {t("Sets")}</p>
        </div>
        <h3 className="text-lg font-semibold">{saved.title}</h3>
        {saved.exercises.map((exercise, index) => <section key={`${exercise.exerciseId}-${index}`} className="rounded-xl border border-line bg-surface p-3.5">
          <h4 className="text-sm font-semibold">{index + 1}. {exercises.find(item => item.id === exercise.exerciseId)?.name ?? t("Exercise")}</h4>
          <p className="mt-1 text-xs text-muted">{exercise.sets} × {exercise.reps} {t(exercise.measurementType === "TIME" ? "sec" : "reps")}</p>
          {exercise.setEntries && new Set(exercise.setEntries.map(set => `${set.reps}:${set.weight}`)).size > 1 && <ul className="mt-2 space-y-1 text-xs text-muted">{exercise.setEntries.map((set, setIndex) => <li key={setIndex}>{setIndex + 1}. {set.reps} {t(exercise.measurementType === "TIME" ? "sec" : "reps")}{set.weight != null && ` · ${set.weight} kg`}</li>)}</ul>}
        </section>)}
        {saved.comments.trim() && <p className="whitespace-pre-wrap text-sm text-muted">{saved.comments}</p>}
      </div>
      <div className="-mx-5 grid shrink-0 gap-2.5 bg-surface px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:-mx-7 md:px-7">
        <Button type="button" variant="outline" className="min-h-12 w-full justify-center" onClick={() => { if (savedRoutine) setEditingSnapshot(savedRoutine); setSaved(null); }}>{t("Edit routine")}</Button>
        <div className="flex gap-2.5">
          <Button type="button" variant="outline" className="min-h-12 flex-1 justify-center" onClick={finishReview}>{t("Done")}</Button>
          {onStart && savedRoutine?.id && savedRoutine.activityType === "GYM" && <Button type="button" className="min-h-12 flex-1 justify-center" onClick={() => { onSaved?.(savedRoutine.activityType ?? activityType); onStart(savedRoutine); }}>{t("Start workout")}</Button>}
        </div>
      </div>
    </Dialog>;
  }
  return (
      <Dialog
        className="workout-editor-dialog w-[min(100%,680px)] max-h-[calc(100dvh-48px)] rounded-[18px] p-7 [scrollbar-gutter:stable] [scrollbar-width:thin] max-md:max-h-[calc(100dvh-24px)] max-md:p-5"
        open
        onOpenChange={value => { if (!value && !saving) onClose(); }}
        title={editingSnapshot ? "Edit routine" : "New routine"}
        description={activityTypeLocked ? "Name your routine and add your exercises." : "Choose an activity and save a plan for your next session."}
      >
        <WorkoutForm
          templateMode
          activityTypeLocked={activityTypeLocked}
          initial={initialRoutine}
          exercises={exercises}
          onSubmit={save}
          submitting={saving}
          error={error}
          submitLabel="Save routine"
          onCancel={onClose}
          exercisePickerOpen={exercisePickerOpen}
          onExercisePickerOpenChange={onExercisePickerOpenChange}
        />
      </Dialog>
  );
}
