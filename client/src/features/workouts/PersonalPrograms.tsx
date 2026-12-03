import { useEffect, useState } from "react";
import { Plus, Lock, Pencil, Trash2, ArrowUp, ArrowDown, CalendarPlus, Layers3 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useDataRevision } from "../../lib/data-sync";
import { notify } from "../../lib/notifications";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field, TextField, SelectField } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { activityLabel, type ActivityType } from "../../lib/activity-types";
import type { ExerciseOption, WorkoutInput } from "./WorkoutForm";
import type { Workout } from "./WorkoutsPage";

type Day = { title: string; activityType: ActivityType; comments: string; exercises: WorkoutInput["exercises"] };
type Routine = Day & { id: string };
type Program = { id: string; title: string; description: string; days: Day[] };
export const PersonalPrograms = ({ exercises, schedule, search, section }: { exercises: ExerciseOption[]; schedule: (workout: Workout) => void; search: string; section: ActivityType | "all" }) => {
  const { api } = useApi();
  const revision = useDataRevision();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [days, setDays] = useState<Day[]>([]);
  const [routineId, setRoutineId] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true; setLoading(true);
    Promise.all([api.request<{ data: Program[] }>("/workouts/personal-programs"), api.request<{ data: Routine[] }>("/workouts/templates")]).then(([plans, saved]) => {
      if (active) { setPrograms(plans.data); setRoutines(saved.data); setError(null); }
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load personal programs"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, revision]);
  const edit = (program?: Program) => { setEditing(program?.id ?? null); setTitle(program?.title ?? ""); setDescription(program?.description ?? ""); setDays(program?.days ?? []); setRoutineId(""); setFormError(null); setOpen(true); };
  const save = async () => {
    if (!days.length) { setFormError("Add at least one routine day."); return; }
    setBusy(true); setFormError(null);
    try {
      const result = await api.request<{ data: Program }>(`/workouts/personal-programs${editing ? `/${editing}` : ""}`, { method: editing ? "PATCH" : "POST", body: JSON.stringify({ title, description, days }) });
      setPrograms(current => [result.data, ...current.filter(item => item.id !== result.data.id)]); setOpen(false); notify.success("Personal program saved. Only you can access it.");
    } catch (err) { setFormError(err instanceof Error ? err.message : "Could not save program"); } finally { setBusy(false); }
  };
  const remove = async (program: Program) => {
    if (!window.confirm(`Delete “${program.title}”? Saved routines and scheduled workouts will stay.`)) return;
    setBusy(true);
    try { await api.request(`/workouts/personal-programs/${program.id}`, { method: "DELETE" }); setPrograms(current => current.filter(item => item.id !== program.id)); notify.success("Personal program deleted."); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not delete program"); } finally { setBusy(false); }
  };
  const move = (index: number, offset: number) => setDays(current => { const next = [...current]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; return next; });
  const visible = programs.filter(program => program.title.toLowerCase().includes(search.toLowerCase()) && (section === "all" || program.days.some(day => day.activityType === section)));
  return <section className="mb-8 grid gap-5"><header className="flex items-center justify-between gap-4"><div><h2 className="text-lg font-semibold">My programs</h2><p className="mt-1.25 flex items-center gap-1.25 text-[11px] text-muted"><Lock size={12} />Private to your account</p></div><Button onClick={() => edit()}><Plus size={16} />Create program</Button></header>
    <Feedback error={error} loading={loading} />
    {!loading && !error && !visible.length && <div className="flex items-center gap-4 rounded-xl border border-line bg-surface px-5 py-5 max-[600px]:items-start max-[600px]:px-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-moss"><Layers3 size={19} aria-hidden="true" /></span><div><h3 className="text-sm font-semibold">Build your own training plan</h3><p className="mt-1 text-xs leading-relaxed text-muted">Combine saved routines into a personal schedule. Choose when to train each day.</p></div></div>}
    {visible.map(program => <article className="rounded-xl border border-line bg-surface p-6 max-[600px]:p-4" key={program.id}><header className="flex items-center justify-between gap-4"><div><h3 className="text-base font-semibold">{program.title}</h3><p className="text-xs text-muted">{program.days.length} routine days · Personal</p></div><div><Button variant="ghost" size="icon" aria-label={`Edit ${program.title}`} onClick={() => edit(program)} disabled={busy}><Pencil size={16} /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${program.title}`} onClick={() => void remove(program)} disabled={busy}><Trash2 size={16} /></Button></div></header>{program.description && <p className="mt-3 whitespace-pre-wrap text-xs text-muted">{program.description}</p>}<ol className="mt-5 grid gap-3">{program.days.map((day, index) => <li className="flex items-start gap-3.5 border-t border-line pt-4 max-[600px]:flex-wrap" key={index}><span className="pt-0.75 text-[13px] text-moss">{index + 1}</span><div className="min-w-0 flex-1"><strong className="text-[13px]">{day.title}</strong><small className="mt-1 block text-[11px] text-muted">{activityLabel(day.activityType)} · {day.exercises.length} exercises</small><details className="mt-2.5 text-xs text-muted"><summary className="cursor-pointer">View session</summary><ul className="my-2.5 grid gap-2">{day.exercises.map((item, i) => <li key={i}>{exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Unavailable exercise"} · {item.sets} × {item.reps}</li>)}</ul>{day.comments && <p>{day.comments}</p>}</details></div><Button variant="outline" disabled={busy || day.exercises.some(item => !exercises.some(exercise => exercise.id === item.exerciseId))} onClick={() => schedule({ id: program.id, title: `${program.title} — ${day.title}`, comments: day.comments, activityType: day.activityType, status: "PENDING", scheduledAt: new Date().toISOString(), workoutExercises: day.exercises.map((item, i) => ({ ...item, id: String(i), exerciseName: exercises.find(exercise => exercise.id === item.exerciseId)?.name ?? "Exercise" })) })}><CalendarPlus size={15} />Schedule</Button></li>)}</ol></article>)}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }} title={editing ? "Edit personal program" : "Create personal program"} description="Combine saved routines into your own training plan. Only you can access this program."><form className="grid gap-5" onSubmit={event => { event.preventDefault(); void save(); }}><Field className="grid w-full gap-2 [&>input]:w-full" label="Program name" value={title} onChange={event => setTitle(event.target.value)} required maxLength={200} placeholder="e.g. My Push / Pull / Legs" /><TextField className="grid w-full gap-2 [&>textarea]:w-full" label="Notes · optional" value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} />
      <div className="flex items-end gap-3 max-[600px]:flex-wrap"><div className="min-w-0 flex-1"><SelectField label="Add a saved routine" value={routineId} onChange={setRoutineId} options={[{ value: "", label: "Choose routine" }, ...routines.map(item => ({ value: item.id, label: item.title }))]} /></div><Button type="button" variant="outline" disabled={!routineId || days.length >= 14} onClick={() => { const routine = routines.find(item => item.id === routineId); if (routine) { setDays(current => [...current, { title: routine.title, activityType: routine.activityType ?? "GYM", comments: routine.comments, exercises: routine.exercises }]); setRoutineId(""); } }}>Add day</Button></div>
      {!routines.length && <p>Create routines first in Workouts → Saved routines → New routine, or save a completed workout as a routine.</p>}
      <ol className="grid gap-3">{days.map((day, index) => <li className="flex items-end gap-2 max-[600px]:flex-wrap" key={index}><div className="min-w-0 flex-1"><Field className="grid w-full gap-2 [&>input]:w-full" label={`Day ${index + 1}`} value={day.title} maxLength={200} required onChange={event => setDays(current => current.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} /></div><div><Button type="button" size="icon" variant="ghost" aria-label={`Move day ${index + 1} up`} disabled={!index} onClick={() => move(index, -1)}><ArrowUp size={15} /></Button><Button type="button" size="icon" variant="ghost" aria-label={`Move day ${index + 1} down`} disabled={index === days.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></Button><Button type="button" size="icon" variant="ghost" aria-label={`Remove day ${index + 1}`} onClick={() => setDays(current => current.filter((_, i) => i !== index))}><Trash2 size={15} /></Button></div></li>)}</ol>
      <p>Program days are saved copies of your routines. Editing a source routine won’t change an existing program. You choose the date when scheduling each day.</p><Feedback error={formError} /><Button disabled={busy || !title.trim() || !days.length} type="submit">Save personal program</Button></form></Dialog>
  </section>;
};
