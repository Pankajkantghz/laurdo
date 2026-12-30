import { exerciseWeightLabel } from "../../../lib/exercise-weight";
import { notify } from "../../../lib/notifications";
import { useState } from "react";
import { Bookmark, CalendarPlus, ChevronDown, MoreVertical, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useApi } from "../../../lib/api-context";
import { useWorkoutTemplates } from "./useWorkoutTemplates";
import { Button } from "../../../components/ui/button";
import { Dialog } from "../../../components/ui/dialog";
import { ActivityTypeIcon } from "../../../components/common/ActivityTypeIcon";
import { publishDataChange } from "../../../lib/data-sync";
import { RoutineEditor } from "./RoutineEditor";
import { Feedback } from "../../../components/common/Feedback";
import { ExerciseGif } from "../../exercises/ExerciseGif";
import { ExerciseDetailsDialog } from "../ExerciseDetailsDialog";
import {
  type WorkoutInput,
  type ExerciseOption,
} from "../WorkoutForm";
import { activityLabel, type ActivityType } from "../../../lib/activity-types";
import type { Workout } from "../WorkoutsPage";

export type WorkoutTemplate = {
  activityType?: ActivityType;
  id: string;
  title: string;
  comments: string;
  exercises: WorkoutInput["exercises"];
};
export const SavedWorkouts = ({
  exercises,
  schedule,
  onStartRoutine,
  onEditRoutine,
  search,
  sport,
  onSportChange,
}: {
  sport: ActivityType | "all";
  onSportChange: (sport: ActivityType) => void;
  exercises: ExerciseOption[];
  schedule: (workout: Workout) => void;
  onStartRoutine: (routine: WorkoutTemplate) => void;
  onEditRoutine: (routine: WorkoutTemplate) => void;
  search: string;
}) => {
  const { api } = useApi();
  const [open, setOpen] = useState(false);
  const [detailExercise, setDetailExercise] = useState<ExerciseOption | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<WorkoutTemplate | null>(null);
  const { templates, loading, error, setError } = useWorkoutTemplates();
  const remove = async (template: WorkoutTemplate) => {
    if (removing) return;
    setRemoving(template.id);
    setError(null);
    try {
      await api.request(`/workouts/templates/${template.id}`, {
        method: "DELETE",
      });
      notify.success("Saved routine removed. Scheduled sessions are unchanged.");
      setRemoveTarget(null);
      publishDataChange();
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">Saved workouts</h2>
        <button
          type="button"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 px-1 text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Plus size={14} aria-hidden="true" />
          New routine
        </button>
      </div>
      <Feedback loading={loading} error={!open && !removeTarget ? error : null} />
      <div className="grid gap-3">
        {filtered.map(template => {
          const gym = (template.activityType ?? "GYM") === "GYM";
          const scheduleRoutine = () => schedule({
            id: template.id, title: template.title, comments: template.comments,
            activityType: template.activityType ?? "GYM", scheduledAt: new Date().toISOString(), status: "PENDING",
            workoutExercises: template.exercises.map((item, index) => ({
              ...item, id: `${template.id}-${index}`,
              exerciseName: exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise",
            })),
          });
          const actionClass = "flex min-h-10 w-full items-center gap-2.5 px-2.5 text-left text-xs font-medium hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent";
          return <article key={template.id} className="grid min-w-0 gap-3 border border-line bg-surface p-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center bg-accent-soft text-accent">
                <ActivityTypeIcon type={template.activityType ?? "GYM"} size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="wrap-anywhere text-base font-bold leading-tight">{template.title}</h3>
                <p className="mt-1 text-xs text-muted">{gym ? "Saved routine" : activityLabel(template.activityType)}</p>
              </div>
              <details className="relative shrink-0" onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open");
              }} onKeyDown={event => {
                if (event.key === "Escape") {
                  event.currentTarget.removeAttribute("open");
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}>
                <summary aria-label={`More actions for ${template.title}`} className="grid size-10 cursor-pointer list-none place-items-center text-accent [&::-webkit-details-marker]:hidden"><MoreVertical size={20} /></summary>
                <div className="absolute right-0 top-full z-30 mt-1 w-48 border border-line bg-surface p-1.5 shadow-xl">
                  <p className="truncate px-2.5 py-2 text-[11px] text-muted" title={template.title}>{template.title}</p>
                  <button type="button" className={actionClass} onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    scheduleRoutine();
                  }}><CalendarPlus size={16} className="text-accent" />Schedule</button>
                  <button type="button" className={actionClass} onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    onEditRoutine(template);
                  }}><Pencil size={16} className="text-accent" />Edit routine</button>
                  <button type="button" className={`${actionClass} mt-1 border-t border-line text-[#e35d65]`} disabled={Boolean(removing)} onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    setError(null);
                    setRemoveTarget(template);
                  }}><Trash2 size={16} />Remove routine</button>
                </div>
              </details>
            </div>
            {(template.exercises.length > 0 || template.comments?.trim()) && <details className="group min-w-0 border-t border-line pt-2">
              <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 text-xs [&::-webkit-details-marker]:hidden">
                <strong>{gym ? `${template.exercises.length} exercises · ${template.exercises.reduce((sum, item) => sum + item.sets, 0)} sets` : "Session notes"}</strong>
                <span className="inline-flex items-center gap-1 font-semibold text-accent"><span className="group-open:hidden">See details</span><span className="hidden group-open:inline">Hide details</span><ChevronDown size={15} className="group-open:rotate-180" /></span>
              </summary>
              {template.exercises.length > 0 && <ul className="mt-2 grid gap-1.5">
                {template.exercises.map((item, index) => {
                  const exercise = exercises.find(exercise => exercise.id === item.exerciseId);
                  const name = exercise?.name ?? "Unavailable exercise";
                  return <li key={index} className="flex min-w-0 items-center gap-2.5 bg-canvas px-2 py-1.5">
                    <button type="button" disabled={!exercise} aria-label={`View ${name} animation and details`} onClick={() => exercise && setDetailExercise(exercise)}
                      className="block size-10 shrink-0 overflow-hidden bg-soft focus-visible:outline-2 focus-visible:outline-accent [&>img]:!size-full [&>span]:!size-full [&>img]:rounded-none [&>span]:rounded-none">
                      <ExerciseGif name={name} compact />
                    </button>
                    <div className="min-w-0">
                      <p className="wrap-anywhere text-xs font-semibold">{name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{item.sets} {item.sets === 1 ? "set" : "sets"} × {item.reps} {item.measurementType === "TIME" ? "sec" : "reps"} · {exerciseWeightLabel(item)}</p>
                      {item.restSeconds != null && <p className="text-[11px] text-muted">{item.restSeconds}s rest</p>}
                      {item.notes?.trim() && <p className="whitespace-pre-wrap text-[11px] text-muted">{item.notes}</p>}
                    </div>
                  </li>;
                })}
              </ul>}
              {template.comments?.trim() && <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-xs text-muted">{template.comments}</p>}
            </details>}
            <Button className="min-h-11 w-full justify-center rounded-none" type="button"
              disabled={removing === template.id || (gym && (!exercises.length || !template.exercises.length))}
              onClick={() => gym ? onStartRoutine(template) : scheduleRoutine()}>
              {gym ? <Play size={15} fill="currentColor" aria-hidden="true" /> : <CalendarPlus size={16} aria-hidden="true" />}
              {gym ? "Start workout" : "Schedule session"}
            </Button>
          </article>;
        })}
      </div>
      {!loading && !error && !filtered.length && (
        <div className="mt-5 rounded-xl border border-line bg-surface px-6 py-11 text-center">
          <Bookmark className="mx-auto box-content rounded-xl bg-soft p-3 text-muted" size={26} />
          <h3 className="mt-4 text-lg font-medium tracking-[-.02em]">
            {search ? "No matching routines" : "Build once. Train again."}
          </h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">
            {sport === "GYM"
              ? "Save your exercises, sets, and reps, then start your routine from here."
              : "Save a session name and training notes, then schedule it for another day."}
          </p>
        </div>
      )}
      {open && <RoutineEditor exercises={exercises} activityType={sport === "all" ? "GYM" : sport} activityTypeLocked onClose={() => setOpen(false)}
        onStart={routine => { setOpen(false); onStartRoutine(routine); }}
        onSaved={activity => { if (sport !== "all" && sport !== activity) onSportChange(activity); }} />}
      <Dialog popup open={Boolean(removeTarget)} title="Remove routine?"
        description={removeTarget ? `“${removeTarget.title}” will be removed. Scheduled sessions will stay.` : undefined}
        onOpenChange={open => { if (!open && !removing) { setRemoveTarget(null); setError(null); } }}
        className="!w-[min(420px,100vw)]">
        <div className="grid gap-3">
          <Feedback error={error} />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="rounded-none" disabled={Boolean(removing)} onClick={() => { setRemoveTarget(null); setError(null); }}>Cancel</Button>
            <Button type="button" variant="danger" className="rounded-none" disabled={Boolean(removing)} onClick={() => { if (removeTarget) void remove(removeTarget); }}>{removing ? "Removing…" : "Remove routine"}</Button>
          </div>
        </div>
      </Dialog>
      <ExerciseDetailsDialog exercise={detailExercise} onClose={() => setDetailExercise(null)} />
    </section>
  );
};
