import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { notify } from "../../lib/notifications";
import { useEffect, useMemo, useState } from "react";
import { Bookmark, CalendarPlus, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useDataRevision } from "../../lib/data-sync";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Dialog } from "../../components/ui/dialog";
import { Feedback } from "../../components/common/Feedback";
import {
  WorkoutForm,
  type WorkoutInput,
  type ExerciseOption,
} from "./WorkoutForm";
import { activityLabel, type ActivityType } from "../../lib/activity-types";
import type { Workout } from "./WorkoutsPage";

type Template = {
  activityType?: ActivityType;
  id: string;
  title: string;
  comments: string;
  exercises: WorkoutInput["exercises"];
};
export const SavedWorkouts = ({
  exercises,
  schedule,
  search,
  sport,
  onSportChange,
}: {
  sport: ActivityType | "all";
  onSportChange: (sport: ActivityType) => void;
  exercises: ExerciseOption[];
  schedule: (workout: Workout) => void;
  search: string;
}) => {
  const { api } = useApi();
  const revision = useDataRevision();
  const initialRoutine = useMemo(
    () => ({ activityType: sport === "all" ? "GYM" : sport, status: "PENDING" }),
    [sport],
  );
  const [templates, setTemplates] = useState<Template[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .request<{ data: Template[] }>("/workouts/templates")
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
  const save = async (value: WorkoutInput) => {
    setSaving(true);
    setError(null);
    try {
      await api.request("/workouts/templates", {
        method: "POST",
        body: JSON.stringify({
          activityType: value.activityType ?? (sport === "all" ? "GYM" : sport),
          title: value.title,
          comments: value.comments,
          exercises: value.exercises,
        }),
      });
      notify.success("Routine added to Saved workouts.");
      setOpen(false);
      if (sport !== "all" && sport !== value.activityType) onSportChange(value.activityType ?? "GYM");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save routine");
    } finally {
      setSaving(false);
    }
  };
  const remove = async (template: Template) => {
    if (removing) return;
    if (
      !window.confirm(
        `Remove saved workout “${template.title}”? Scheduled sessions will stay.`,
      )
    )
      return;
    setRemoving(template.id);
    try {
      await api.request(`/workouts/templates/${template.id}`, {
        method: "DELETE",
      });
      notify.success("Saved routine removed. Scheduled sessions are unchanged.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove routine");
    } finally {
      setRemoving(null);
    }
  };
  const filtered = templates.filter(
    (item) =>
      (sport === "all" || (item.activityType ?? "GYM") === sport) &&
      item.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 max-sm:items-start">
        <div>
          <h2 className="flex items-center gap-2.5 text-[17px] font-medium">Saved workouts <span className="text-xs font-normal text-muted">{filtered.length}</span></h2>
          <p className="mt-1.5 text-xs text-muted">Your routines, ready for another day.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus size={16} />
          New routine
        </Button>
      </div>
      <Feedback loading={loading} error={!open ? error : null} />
      <div className="grid gap-3">
        {filtered.map(template => <Card className="rounded-[10px] shadow-none" key={template.id}>
          <CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 px-6 py-5.5 max-sm:gap-x-3 max-sm:px-4.5 max-sm:py-5">
            <div className="min-w-0"><h3 className="wrap-break-word text-base font-medium leading-normal">{template.title}</h3><p className="mt-1.5 text-[11px] text-muted">{(template.activityType ?? "GYM") === "GYM" ? `${template.exercises.length} exercises · ${template.exercises.reduce((sum, item) => sum + item.sets, 0)} sets` : `${activityLabel(template.activityType)} routine`}</p></div>
            <div className="flex items-center gap-1" role="group" aria-label={`Actions for ${template.title}`}>
              <Button variant="ghost" size="icon" className="!size-10 !min-h-10 !rounded-lg !border-0 !bg-transparent !p-0 text-muted hover:!bg-soft hover:!text-ink max-md:!size-11 max-md:!min-h-11" title="Schedule workout" aria-label={`Schedule ${template.title}`} disabled={removing === template.id} onClick={() => schedule({ id: template.id, title: template.title, comments: template.comments, activityType: template.activityType ?? "GYM", scheduledAt: new Date().toISOString(), status: "PENDING", workoutExercises: template.exercises.map((item, index) => ({ ...item, id: `${template.id}-${index}`, exerciseName: exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise" })) })}><CalendarPlus size={18} /></Button>
              <Button variant="ghost" size="icon" className="!size-10 !min-h-10 !rounded-lg !border-0 !bg-transparent !p-0 text-muted hover:!bg-soft hover:!text-[#df6363] max-md:!size-11 max-md:!min-h-11" title="Remove saved routine" aria-label={`Remove ${template.title}`} disabled={Boolean(removing)} onClick={() => void remove(template)}><Trash2 size={17} /></Button>
            </div>
            {(template.exercises.length > 0 || template.comments?.trim()) && <details className="col-span-full min-w-0"><summary className="inline-flex min-h-8 list-none cursor-pointer items-center gap-2 text-[11px] text-muted [&::-webkit-details-marker]:hidden [&[open]>svg]:rotate-180">{template.exercises.length ? "Exercises & notes" : "Session plan"}<ChevronDown className="transition-transform duration-150" size={14} aria-hidden="true" /></summary>
              {template.exercises.length > 0 && <ol className="grid list-none gap-4.5 py-4 pb-2">{template.exercises.map((item, index) => <li className="flex items-start gap-3.5" key={index}><span className="pt-0.75 text-[10px] text-muted">{String(index + 1).padStart(2, "0")}</span><div><strong className="text-xs font-medium">{exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise"}</strong><p className="mt-1.25 text-[11px] leading-[1.7] text-muted">{item.sets} sets × {item.reps} reps · {exerciseWeightLabel(item)}{item.restSeconds ? ` · ${item.restSeconds}s rest` : ""}</p></div></li>)}</ol>}
              {template.comments?.trim() && <div className="mt-4.5"><h4 className="mb-2 text-[11px] font-medium">Session notes</h4><p className="whitespace-pre-wrap wrap-break-word text-xs leading-[1.8] text-muted">{template.comments}</p></div>}
            </details>}
          </CardContent>
        </Card>)}
      </div>
      {!loading && !error && !filtered.length && (
        <div className="mt-5 rounded-xl border border-line bg-surface px-6 py-11 text-center">
          <Bookmark className="mx-auto box-content rounded-xl bg-soft p-3 text-muted" size={26} />
          <h3 className="mt-4 text-lg font-medium tracking-[-.02em]">
            {search ? "No matching routines" : "Build once. Train again."}
          </h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">
            {sport === "GYM"
              ? "Save your exercises, sets, and reps, then choose a day whenever you’re ready."
              : "Save a session name and training notes, then schedule it for another day."}
          </p>
        </div>
      )}
      <Dialog
        className="workout-editor-dialog w-[min(100%,680px)] max-h-[calc(100dvh-48px)] rounded-[18px] p-7 [scrollbar-gutter:stable] [scrollbar-width:thin] max-md:max-h-[calc(100dvh-24px)] max-md:p-5"
        open={open}
        onOpenChange={setOpen}
        title="New routine"
        description="Choose an activity and save a plan for your next session."
      >
        <WorkoutForm
          templateMode
          initial={initialRoutine}
          exercises={exercises}
          onSubmit={save}
          submitting={saving}
          error={error}
          submitLabel="Save routine"
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </section>
  );
};
