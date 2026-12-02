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
    } finally { setRemoving(null); }
  };
  const filtered = templates.filter(
    (item) =>
      (sport === "all" || (item.activityType ?? "GYM") === sport) &&
      item.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className="saved-routines-workspace">
      <div className="saved-workouts-heading">
        <div>
          <h2>Saved workouts <span className="saved-routine-count">{filtered.length}</span></h2>
          <p>Your routines, ready for another day.</p>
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
      <div className="workout-plans-grid saved-workout-rows">
        {filtered.map(template => <Card className="saved-workout-card saved-routine-row" key={template.id}>
          <CardContent className="saved-routine-content">
            <div className="saved-routine-main"><h3>{template.title}</h3><p>{(template.activityType ?? "GYM") === "GYM" ? `${template.exercises.length} exercises · ${template.exercises.reduce((sum, item) => sum + item.sets, 0)} sets` : `${activityLabel(template.activityType)} routine`}</p></div>
            <div className="saved-routine-actions" role="group" aria-label={`Actions for ${template.title}`}>
              <Button variant="ghost" size="icon" className="saved-schedule-icon" title="Schedule workout" aria-label={`Schedule ${template.title}`} disabled={removing === template.id} onClick={() => schedule({ id: template.id, title: template.title, comments: template.comments, activityType: template.activityType ?? "GYM", scheduledAt: new Date().toISOString(), status: "PENDING", workoutExercises: template.exercises.map((item, index) => ({ ...item, id: `${template.id}-${index}`, exerciseName: exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise" })) })}><CalendarPlus size={18} /></Button>
              <Button variant="ghost" size="icon" className="saved-routine-delete" title="Remove saved routine" aria-label={`Remove ${template.title}`} disabled={Boolean(removing)} onClick={() => void remove(template)}><Trash2 size={17} /></Button>
            </div>
            {(template.exercises.length > 0 || template.comments?.trim()) && <details className="saved-routine-preview"><summary>{template.exercises.length ? "Exercises & notes" : "Session plan"}<ChevronDown size={14} aria-hidden="true" /></summary>
              {template.exercises.length > 0 && <ol>{template.exercises.map((item, index) => <li key={index}><span className="saved-exercise-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise"}</strong><p>{item.sets} sets × {item.reps} reps · {exerciseWeightLabel(item)}{item.restSeconds ? ` · ${item.restSeconds}s rest` : ""}</p></div></li>)}</ol>}
              {template.comments?.trim() && <div className="saved-routine-notes"><h4>Session notes</h4><p>{template.comments}</p></div>}
            </details>}
          </CardContent>
        </Card>)}
      </div>
      {!loading && !error && !filtered.length && (
        <div className="workouts-empty">
          <Bookmark size={26} />
          <h3>
            {search ? "No matching routines" : "Build once. Train again."}
          </h3>
          <p className="text-sm text-muted">
            {sport === "GYM"
              ? "Save your exercises, sets, and reps, then choose a day whenever you’re ready."
              : "Save a session name and training notes, then schedule it for another day."}
          </p>
        </div>
      )}
      <Dialog
        className="workout-editor-dialog routine-editor-dialog"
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
