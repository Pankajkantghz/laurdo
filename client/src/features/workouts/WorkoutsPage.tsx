import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { localDateKey } from "../../lib/dates";
import { notify } from "../../lib/notifications";
import { useDataRevision } from "../../lib/data-sync";
import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { SortControl } from "../../components/common/SortControl";
import { ShareActivity } from "../../components/common/ShareActivity";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { WorkoutPrograms } from "./WorkoutPrograms";
import { SavedWorkouts } from "./SavedWorkouts";
import { WorkoutCard } from "./WorkoutCard";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, CalendarDays, CalendarPlus, Bookmark, Layers3, Check, CirclePlus, Pencil, Plus, Search, Copy, Trash2 } from "lucide-react";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { WorkoutForm, type ExerciseOption, type WorkoutInput } from "./WorkoutForm";
import { useNavigate, useParams } from "react-router-dom";

export type Workout = { id: string; title: string; scheduledAt: string; status: string; comments?: string | null; activityType?: ActivityType; distanceKm?: number | null; durationSeconds?: number | null; workoutExercises: { id: string; exerciseId: string | null; exerciseName: string; isCompleted?: boolean; sets: number; reps: number; weight: number | string | null; isBodyweight?: boolean; restSeconds?: number | null }[] };

export const WorkoutsPage = ({ openLogRequest = false, onLogOpened }: { openLogRequest?: boolean; onLogOpened?: () => void }) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const requestId = useRef(0);
  const navigate = useNavigate();
  const { sport: sportPath, view: viewPath } = useParams();
  const sportId = sportPath?.toUpperCase();
  const sport = sportId && activityTypes.some(item => item.id === sportId) ? sportId : "all";
  const view = ["scheduled", "saved", "programs"].includes(viewPath ?? "") ? viewPath! : "completed";
  const programView = view === "programs";
  const savedView = view === "saved";
  const status = view === "scheduled" ? "PENDING" : "COMPLETED";
  const goToView = (nextSport: string, nextView: string) => {
    const sportSlug = nextSport === "all" ? "all" : nextSport.toLowerCase();
    navigate(nextSport === "all" && nextView === "completed" ? "/workouts" : `/workouts/${sportSlug}${nextView === "completed" ? "" : `/${nextView}`}`);
  };
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [exercises, setExercises] = useState<ExerciseOption[]>([]);
  const [open, setOpen] = useState(false);
  const [quickLog, setQuickLog] = useState(false);
  const [reusing, setReusing] = useState<Workout | null>(null);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [routineSource, setRoutineSource] = useState<Workout | null>(null);
  const [routineName, setRoutineName] = useState("");
  const [routineError, setRoutineError] = useState<string | null>(null);
  const beginSaveRoutine = (workout: Workout) => { setSelected(null); setRoutineName(workout.title); setRoutineSource(workout); setRoutineError(null); };
  const [selected, setSelected] = useState<Workout | null>(null);
  const [scheduledConfirmation, setScheduledConfirmation] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  useEffect(() => {
    if (!openLogRequest) return;
    setReusing(null); setEditing(null); setSelected(null); setError(null); setQuickLog(true); setOpen(true);
    onLogOpened?.();
  }, [openLogRequest, onLogOpened]);

  const load = useCallback(async (throwOnError = false) => {
    const currentRequest = ++requestId.current;
    setLoading(true); setPageError(null);
    try {
      const [plans, catalog] = await Promise.all([
        api.request<{ data: Workout[] }>(`/workouts?status=${status}`),
        api.request<{ data: ExerciseOption[] }>("/exercises"),
      ]);
      if (currentRequest === requestId.current) { setWorkouts(plans.data); setExercises(catalog.data); }
    } catch (err) { if (currentRequest === requestId.current) setPageError(err instanceof Error ? err.message : "Could not load workouts"); if (throwOnError) throw err; }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, status]);
  useEffect(() => { void load(); }, [load, dataRevision]);

  const saveWorkout = async (value: WorkoutInput) => {
    setLoading(true); setError(null);
    try {
      const path = editing ? `/workouts/${editing.id}` : "/workouts";
      const result = await api.request<{ data: Workout }>(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify(value) });
      notify.success(value.status === "COMPLETED" ? "Activity saved. Progress has been updated." : value.status === "CANCELLED" ? "Cancelled activity saved." : `Workout scheduled for ${prettyDate(result.data.scheduledAt)}.`);
      setOpen(false); setEditing(null); setReusing(null); setSelected(result.data.status === "PENDING" ? null : result.data); setScheduledConfirmation(result.data.status === "PENDING" ? result.data : null); goToView(result.data.activityType ?? "GYM", result.data.status === "PENDING" ? "scheduled" : "completed");
      if (result.data.status === status) await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save workout"); }
    finally { setLoading(false); }
  };

  const saveRoutine = async (workout: Workout) => {
    if (!routineName.trim()) { setRoutineError("Enter a routine name."); return; }
    if (workout.workoutExercises.some(item => !item.exerciseId)) { setRoutineError("Replace deleted exercises in the workout before saving a routine."); return; }
    setLoading(true); setPageError(null);
    try {
      await api.request("/workouts/templates", { method: "POST", body: JSON.stringify({ activityType: workout.activityType ?? "GYM", title: routineName.trim(), comments: workout.comments ?? "", exercises: workout.workoutExercises.map(item => ({ exerciseId: item.exerciseId, sets: item.sets, reps: item.reps, weight: item.weight == null ? null : Number(item.weight), isBodyweight: item.isBodyweight ?? false, restSeconds: item.restSeconds })) }) });
      setSelected(null); setRoutineSource(null); setSearch(""); goToView(workout.activityType ?? "GYM", "saved"); notify.success("Routine saved. Schedule it again from Saved routines.");
    } catch (err) { setRoutineError(err instanceof Error ? err.message : "Could not save routine"); }
    finally { setLoading(false); }
  };
  const remove = async (workout: Workout) => {
    if (!window.confirm(`Delete “${workout.title}”? This cannot be undone.`)) return;
    setLoading(true); setPageError(null);
    try { await api.request<void>(`/workouts/${workout.id}`, { method: "DELETE" }); setSelected(null); notify.success("Workout deleted."); await load(); }
    catch (err) { setPageError(err instanceof Error ? err.message : "Could not delete workout"); }
    finally { setLoading(false); }
  };

  const startEdit = (workout: Workout) => {
    setReusing(null); setEditing(workout); setSelected(null); setError(null); setOpen(true);
  };
  const reuseWorkout = (workout: Workout) => {
    if (workout.workoutExercises.some((item) => !item.exerciseId)) {
      setPageError("This workout contains a deleted exercise. Edit it and replace the missing exercise before using it again.");
      return;
    }
    setEditing(null); setSelected(null); setReusing(workout); setError(null); setOpen(true);
  };
  const initial = useMemo(() => {
    const source = editing ?? reusing;
    if (!source) return { activityType: (sport === "all" ? "GYM" : sport) as ActivityType, ...(quickLog ? { status: "COMPLETED" } : {}) };
    return {
      activityType: source.activityType ?? "GYM",
      distanceKm: reusing ? null : source.distanceKm,
      title: source.title,
      scheduledAt: reusing ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : source.scheduledAt,
      durationSeconds: reusing ? null : source.durationSeconds,
      comments: source.comments ?? "",
      status: reusing ? "PENDING" : source.status,
      exercises: source.workoutExercises.filter((exercise) => exercise.exerciseId).map((exercise) => ({
        exerciseId: exercise.exerciseId!, isCompleted: reusing ? false : exercise.isCompleted, sets: exercise.sets, reps: exercise.reps, weight: exercise.weight == null ? null : Number(exercise.weight), isBodyweight: exercise.isBodyweight ?? false, restSeconds: exercise.restSeconds ?? undefined,
      })),
    };
  }, [editing, reusing, sport, quickLog]);

  const complete = async (workout: Workout) => {
    setLoading(true); setPageError(null);
    try {
      await api.request(`/workouts/${workout.id}`, { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) });
      setSelected(null); notify.success("Session complete. Your progress has been updated."); goToView(sport, "completed");
      if (status === "COMPLETED") await load();
    } catch (err) { setPageError(err instanceof Error ? err.message : "Could not complete workout"); }
    finally { setLoading(false); }
  };
  const filtered = workouts.filter((workout) => (sport === "all" || (workout.activityType ?? "GYM") === sport) && workout.title.toLowerCase().includes(search.toLowerCase())).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "duration" ? (b.durationSeconds ?? -1) - (a.durationSeconds ?? -1) : sort === "sets" ? b.workoutExercises.reduce((sum, item) => sum + item.sets, 0) - a.workoutExercises.reduce((sum, item) => sum + item.sets, 0) : sort === "newest" ? b.scheduledAt.localeCompare(a.scheduledAt) : a.scheduledAt.localeCompare(b.scheduledAt));
  const pagination = usePagination(filtered, 6, `${status}:${search}:${sort}:${sport}`, () => load(true));
  const visible = pagination.items;
  const createNew = () => { setQuickLog(status === "COMPLETED"); setReusing(null); setEditing(null); setError(null); setOpen(true); };
  return <div className="workouts-page workouts-minimal">
    <header className="workouts-page-heading"><div><h1>Workouts</h1><p>Plan your training. Keep track of every session.</p></div><Button className="workout-create-button" onClick={createNew}>{status === "PENDING" && !savedView && !programView ? <CalendarPlus size={17} /> : <Plus size={17} />}{status === "PENDING" && !savedView && !programView ? "Schedule" : "Log"} {sport === "all" ? "activity" : sport === "GYM" ? "workout" : (sport === "all" ? "All activities" : activityLabel(sport)).toLowerCase()}</Button></header>
    <div className="workout-sport-filters workout-section-navigation activity-pill-navigation" aria-label="Activity section">{[{ id: "all", label: "All" }, ...activityTypes].map((item) => <button key={item.id} type="button" aria-pressed={sport === item.id} onClick={() => { goToView(item.id, view); setSort("newest"); setSearch(""); setPageError(null); }}><ActivityTypeIcon type={item.id === "all" ? "ALL" : item.id} size={15} />{item.label}</button>)}</div>
    <div className="workouts-toolbar"><div className="workouts-status-filter workout-section-tabs" aria-label={`${(sport === "all" ? "All activities" : activityLabel(sport))} section`}>{[{ id: "COMPLETED", label: "Completed" }, { id: "PENDING", label: "Scheduled" }].map((item) => <button type="button" key={item.id} aria-pressed={!savedView && !programView && status === item.id} onClick={() => { goToView(sport, item.id === "PENDING" ? "scheduled" : "completed"); }}>{item.id === "COMPLETED" ? <Check size={15} aria-hidden="true" /> : <CalendarDays size={15} aria-hidden="true" />}<span>{item.label}</span></button>)}<button type="button" aria-label="Saved routines" aria-pressed={savedView} onClick={() => { goToView(sport, "saved"); }}><Bookmark size={15} aria-hidden="true" /><span className="workout-tab-full-label">Saved routines</span><span className="workout-tab-short-label">Saved</span></button><button type="button" aria-label="Recommended programs" aria-pressed={programView} onClick={() => { goToView(sport, "programs"); setSearch(""); }}><Layers3 size={15} aria-hidden="true" /><span>Programs</span></button></div><div className="workout-list-controls"><label className="workouts-search"><Search size={16} aria-hidden="true" /><input aria-label={`Search ${(sport === "all" ? "All activities" : activityLabel(sport))}`} placeholder={programView ? "Search programs" : savedView ? "Search saved workouts" : "Search sessions"} value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button type="button" className="workout-clear-search" aria-label="Clear search" onClick={() => setSearch("")}><X size={14} /></button>}</label>{!savedView && !programView && <SortControl value={sort} onChange={setSort} label="Sort sessions" options={[{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Earliest first" }, { id: "title", label: "Name A–Z" }, { id: "duration", label: "Longest duration" }, ...(sport === "GYM" ? [{ id: "sets", label: "Most sets" }] : [])]} />}</div></div>
    {savedView && <Feedback error={pageError} />}
    {programView ? <WorkoutPrograms key={sport} section={sport as ActivityType | "all"} exercises={exercises} schedule={reuseWorkout} search={search} /> : savedView ? <SavedWorkouts key={sport} sport={sport as ActivityType | "all"} onSportChange={(next) => goToView(next, "saved")} exercises={exercises} schedule={reuseWorkout} search={search} /> : <>
    <Feedback error={pageError} loading={loading && !pagination.pageLoading} />
    {!loading && visible.length > 0 && <div className="workouts-results-header"><span>{filtered.length} {filtered.length === 1 ? "session" : "sessions"}</span></div>}
    <div className="workout-plans-grid">{visible.map((workout) => <WorkoutCard key={workout.id} workout={workout} busy={loading} view={() => setSelected(workout)} edit={() => startEdit(workout)} reuse={() => reuseWorkout(workout)} save={() => beginSaveRoutine(workout)} complete={() => void complete(workout)} remove={() => void remove(workout)} />)}</div>
    <Pagination {...pagination} label="workouts" disabled={loading} />
    {!loading && !pageError && !visible.length && <Card className="workouts-empty"><CardContent><CalendarDays className="mx-auto text-muted" size={28} /><h2 className="mt-4 text-lg font-semibold">{search ? "No matching sessions" : status === "PENDING" ? "Your next session starts here" : "No sessions here yet"}</h2><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">{search ? "Try another workout name." : sport === "GYM" ? "Build a workout with your exercises, sets, and reps." : sport === "all" ? "Log an activity or schedule your next session." : `Add a ${activityLabel(sport).toLowerCase()} session or schedule your next one.`}</p><Button className="mt-5" onClick={createNew}><CirclePlus size={17} />{status === "PENDING" ? "Schedule a session" : "Log a session"}</Button></CardContent></Card>}
    </>}
    {scheduledConfirmation && <div className="scheduled-workout-confirmation" role="status"><div><strong>Workout scheduled for {prettyDate(scheduledConfirmation.scheduledAt)}</strong><p>{scheduledConfirmation.title}</p></div><Button variant="outline" onClick={() => { setSelected(scheduledConfirmation); setScheduledConfirmation(null); }}>View workout</Button><button type="button" aria-label="Dismiss scheduling confirmation" onClick={() => setScheduledConfirmation(null)}>×</button></div>}
    <Dialog open={Boolean(routineSource)} onOpenChange={value => { if (!value && !loading) setRoutineSource(null); }} title="Save as routine" description="Keep this workout as your own reusable session, like Push day or Pull day."><form className="space-y-5" onSubmit={event => { event.preventDefault(); if (routineSource) void saveRoutine(routineSource); }}><Field label="Routine name" value={routineName} onChange={event => setRoutineName(event.target.value)} placeholder="e.g. Push day" required maxLength={200} /><p className="text-xs text-muted">Exercises, sets, reps, weights, rest and notes are copied. The original workout and its progress stay unchanged. Choose Saved routines → Schedule to use it again.</p><Feedback error={routineError} /><Button type="submit" disabled={loading}>Save routine</Button></form></Dialog>
    <Dialog className="workout-editor-dialog" open={open} onOpenChange={(value) => { setOpen(value); if (!value) { setEditing(null); setReusing(null); setError(null); } }} title={editing ? "Edit activity" : reusing ? "Use workout again" : "Log activity"} description={reusing ? "Choose a new date and update your session details." : "Choose your activity and record your session."}>
      <WorkoutForm onCancel={() => setOpen(false)} exercises={exercises} initial={initial} onSubmit={saveWorkout} submitting={loading} error={error} submitLabel={editing ? "Save changes" : "Save activity"} />
    </Dialog>
    <Dialog open={Boolean(selected)} onOpenChange={(value) => { if (!value) setSelected(null); }} title={selected?.title ?? "Session"} description={selected ? `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)} · ${selected.status === "PENDING" ? "Scheduled" : selected.status === "COMPLETED" ? "Completed" : "Cancelled"}` : undefined}>
      {selected && <div className="space-y-5">
        {selected.distanceKm != null && <p className="text-sm text-muted">Distance · {Number(selected.distanceKm).toFixed(2)} km</p>}
        {selected.durationSeconds != null && <p className="text-sm text-muted">Workout duration · {Math.floor(selected.durationSeconds / 60)}m {selected.durationSeconds % 60}s</p>}
        {selected.workoutExercises.map((item, index) => <section key={item.id} className="rounded-xl border border-black/[.06] p-4"><div className="exercise-detail-heading"><h3 className="font-semibold"><span className="mr-2 text-muted">{index + 1}.</span>{item.exerciseName}</h3>{selected.status === "COMPLETED" && <ShareActivity title={item.exerciseName} text={[item.exerciseName, `${item.sets} sets × ${item.reps} reps`, `Weight: ${exerciseWeightLabel(item)}`, ...(item.restSeconds == null ? [] : [`Rest: ${item.restSeconds}s`]), `From ${selected.title}`, "Logged with Laurdo"].join("\n")} />}</div><div className={`mt-3 grid ${selected.status === "COMPLETED" ? "grid-cols-3" : "grid-cols-2"} gap-3`}><div><p className="text-xs text-muted">Sets × reps</p><strong>{item.sets} × {item.reps}</strong></div>{selected.status === "COMPLETED" && <div><p className="text-xs text-muted">Weight</p><strong>{exerciseWeightLabel(item)}</strong></div>}<div><p className="text-xs text-muted">Rest</p><strong>{item.restSeconds == null ? "—" : `${item.restSeconds}s`}</strong></div></div></section>)}
        {selected.comments && <div><h3 className="text-xs font-semibold text-muted">SESSION NOTES</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{selected.comments}</p></div>}
        {selected.status === "COMPLETED" && <ShareActivity title={selected.title} text={[selected.title, `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)} · Completed`, ...(selected.distanceKm == null ? [] : [`Distance: ${selected.distanceKm} km`]), ...(selected.durationSeconds == null ? [] : [`Duration: ${Math.floor(selected.durationSeconds / 60)}m ${selected.durationSeconds % 60}s`]), ...selected.workoutExercises.map((item) => `${item.exerciseName}: ${item.sets} × ${item.reps} · ${exerciseWeightLabel(item)}`), "Logged with Laurdo"].join("\n")} />}
        <Feedback error={pageError} />
        {selected.status === "PENDING" && <Button className="w-full justify-center" disabled={loading || localDateKey(selected.scheduledAt) > localDateKey()} onClick={() => void complete(selected)}><Check size={18} />Mark session complete</Button>}
        <Button className="w-full" variant="outline" disabled={loading || ((selected.activityType ?? "GYM") === "GYM" && !selected.workoutExercises.length)} onClick={() => beginSaveRoutine(selected)}><Bookmark size={16} />Save as routine</Button>
        <Button className="w-full" variant="outline" disabled={loading} onClick={() => reuseWorkout(selected)}><Copy size={16} />Use again on another day</Button>
        <div className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={() => startEdit(selected)}><Pencil size={16} />Edit session</Button><Button variant="ghost" disabled={loading} onClick={() => void remove(selected)}><Trash2 size={16} />Delete</Button></div>
      </div>}
    </Dialog>
  </div>;
};
