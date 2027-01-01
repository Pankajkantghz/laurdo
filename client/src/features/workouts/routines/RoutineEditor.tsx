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
    return <Dialog page open onOpenChange={value => { if (!value) finishReview(); }} title={t("Routine review")}
      className="!flex !flex-col !overflow-hidden !pb-0 [&>header]:shrink-0"
      contentClassName="!mt-4 !flex !min-h-0 !flex-1 !flex-col !overflow-hidden">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-4">
        <div role="status" className="bg-accent-soft p-4">
          <p className="text-sm font-semibold">{t(editingSnapshot ? "Routine updated" : "Routine saved")}</p>
          <p className="mt-1 text-xs text-muted">{saved.exercises.length} {t("Exercises")} · {sets} {t("Sets")}</p>
        </div>
        <h3 className="text-lg font-semibold">{saved.title}</h3>
        {saved.exercises.map((exercise, index) => <section key={`${exercise.exerciseId}-${index}`} className="bg-surface p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center bg-accent-soft text-xs font-semibold text-accent">{String(index + 1).padStart(2, "0")}</span>
            <div className="min-w-0"><h4 className="text-sm font-semibold">{exercises.find(item => item.id === exercise.exerciseId)?.name ?? t("Exercise")}</h4>
              <p className="mt-1 text-xs text-muted">{exercise.sets} × {exercise.reps} {t(exercise.measurementType === "TIME" ? "sec" : "reps")}</p></div>
          </div>
          {exercise.setEntries && new Set(exercise.setEntries.map(set => `${set.reps}:${set.weight}`)).size > 1 && <ul className="mt-2 space-y-1 text-xs text-muted">{exercise.setEntries.map((set, setIndex) => <li key={setIndex}>{setIndex + 1}. {set.reps} {t(exercise.measurementType === "TIME" ? "sec" : "reps")}{set.weight != null && ` · ${set.weight} kg`}</li>)}</ul>}
        </section>)}
        {saved.comments.trim() && <p className="whitespace-pre-wrap text-sm text-muted">{saved.comments}</p>}
      </div>
      <div className="grid shrink-0 gap-2.5 bg-canvas pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button type="button" variant="outline" className="min-h-12 w-full justify-center rounded-none border-0" onClick={() => { if (savedRoutine) setEditingSnapshot(savedRoutine); setSaved(null); }}>{t("Edit routine")}</Button>
        <div className="flex gap-2.5">
          <Button type="button" variant="outline" className="min-h-12 flex-1 justify-center rounded-none border-0" onClick={finishReview}>{t("Done")}</Button>
          {onStart && savedRoutine?.id && savedRoutine.activityType === "GYM" && <Button type="button" className="min-h-12 flex-1 justify-center rounded-none" onClick={() => { onSaved?.(savedRoutine.activityType ?? activityType); onStart(savedRoutine); }}>{t("Start workout")}</Button>}
        </div>
      </div>
    </Dialog>;
  }
  return (
      <Dialog page
        className="!flex !flex-col !overflow-hidden !pb-0 [&>header]:shrink-0"
        contentClassName="!mt-4 !flex !min-h-0 !flex-1 !flex-col !overflow-hidden"
        open
        onOpenChange={value => { if (!value && !saving) onClose(); }}
        title={editingSnapshot ? "Edit routine" : "New routine"}
      >
        <p className="mb-4 shrink-0 text-sm leading-relaxed text-muted">{t(activityTypeLocked ? "Name your routine and add your exercises." : "Choose an activity and save a plan for your next session.")}</p>
        <WorkoutForm
          templateMode
          fullWidthActions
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
