import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Layers3, List, MoreVertical, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useApi } from "../../../lib/api-context";
import { useDataRevision } from "../../../lib/data-sync";
import { notify } from "../../../lib/notifications";
import { Button } from "../../../components/ui/button";
import { Dialog } from "../../../components/ui/dialog";
import { Feedback } from "../../../components/common/Feedback";
import { ExerciseGif } from "../../exercises/ExerciseGif";
import { exerciseDisplayName } from "../../exercises/ExerciseGuide";
import { activityLabel, type ActivityType } from "../../../lib/activity-types";
import { ExerciseDetailsDialog } from "../ExerciseDetailsDialog";
import { ProgramEditor, dayLimit, type PersonalProgram } from "./ProgramEditor";
import { programCatalog, programExamples, scheduledSession, type TrainingDay } from "./program-day";
import type { ExerciseOption } from "../WorkoutForm";
import type { Workout } from "../WorkoutsPage";
import type { WorkoutTemplate } from "../routines/SavedWorkouts";

export function PersonalPrograms({ exercises, schedule, startRoutine, search, section, importing, importedDescriptions = [] }: {
  exercises: ExerciseOption[];
  schedule: (workout: Workout) => void;
  startRoutine: (routine: WorkoutTemplate) => void;
  search: string;
  section: ActivityType | "all";
  importedDescriptions?: string[];
  importing?: { day: TrainingDay; close: () => void };
}) {
  const { api } = useApi();
  const revision = useDataRevision();
  const catalog = useMemo(() => programCatalog(exercises), [exercises]);
  const [programs, setPrograms] = useState<PersonalProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ program?: PersonalProgram; addDay?: boolean } | null>(null);
  const [detail, setDetail] = useState<ExerciseOption | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const closeMenus = (event: PointerEvent) => {
      document.querySelectorAll<HTMLDetailsElement>("details[data-program-actions][open]").forEach(menu => {
        if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
      });
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") document.querySelectorAll<HTMLDetailsElement>("details[data-program-actions][open]").forEach(menu => { menu.open = false; });
    };
    document.addEventListener("pointerdown", closeMenus);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenus);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);
  useEffect(() => {
    let active = true;
    api.request<{ data: PersonalProgram[] }>("/workouts/personal-programs")
      .then(result => { if (active) { setPrograms(result.data); setError(null); } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load programs"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, revision]);

  const remove = async (program: PersonalProgram) => {
    if (!window.confirm(`Delete “${program.title}”? Saved routines and scheduled workouts will stay.`)) return;
    setBusy(true);
    try {
      await api.request(`/workouts/personal-programs/${program.id}`, { method: "DELETE" });
      setPrograms(current => current.filter(item => item.id !== program.id));
      notify.success("Program deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete program");
    } finally {
      setBusy(false);
    }
  };

  const editor = editing && <ProgramEditor program={editing.program} addDay={editing.addDay}
    importedDescription={Boolean(editing.program?.description && importedDescriptions.includes(editing.program.description))}
    exercises={exercises} extraDay={importing?.day} section={section}
    onClose={() => setEditing(null)}
    onSaved={program => {
      setPrograms(current => [program, ...current.filter(item => item.id !== program.id)]);
      setEditing(null);
      importing?.close();
    }} />;

  if (importing) return editor || <Dialog open onOpenChange={open => { if (!open) importing.close(); }}
    title="Add day to program" description={importing.day.title} compactMobileHeader>
    <div className="grid gap-2">
      <Button variant="outline" onClick={() => setEditing({})}><Plus size={17} />Create program</Button>
      <Feedback loading={loading} error={error} />
      {programs.map(program => <button key={program.id} type="button" disabled={program.days.length >= dayLimit}
        className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line p-3 text-left hover:bg-soft disabled:opacity-50"
        onClick={() => setEditing({ program })}>
        <span className="min-w-0 wrap-anywhere text-sm font-semibold">{program.title}</span>
        <span className="shrink-0 text-xs text-muted">{program.days.length >= dayLimit ? "Full" : `${program.days.length} days`}</span>
      </button>)}
    </div>
  </Dialog>;

  const visible = programs.filter(program => program.title.toLowerCase().includes(search.toLowerCase())
    && (section === "all" || program.days.some(day => (day.activityType ?? "GYM") === section)));
  return <section className="mb-6 grid min-w-0 gap-3">
    <header className="flex items-center justify-between gap-2">
      <h2 className="text-base font-semibold">My programs</h2>
      <Button variant="ghost" size="sm" className="px-2 text-accent" onClick={() => setEditing({})}><Plus size={16} />Create program</Button>
    </header>
    <Feedback error={error} loading={loading} />
    {!loading && !error && !visible.length && <div className="flex items-center gap-2 bg-surface px-3 py-2.5 text-xs text-muted">
      <Layers3 className="shrink-0 text-accent" size={16} aria-hidden="true" />
      {search ? "No matching programs" : "No programs yet"}
    </div>}
    {visible.map(program => <article className="relative min-w-0 bg-surface px-3.5" key={program.id}>
      <details className="group/program" data-program-overview>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 py-2 pr-12 text-left [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <strong className="block wrap-anywhere text-sm font-semibold">{program.title}</strong>
            <span className="mt-1 block text-xs text-muted">{program.days.length} {program.days.length === 1 ? "day" : "days"}</span>
          </span>
          <span className="shrink-0 text-xs font-medium text-accent group-open/program:hidden">See details</span>
        </summary>
      {program.description && <details className="pb-3 text-xs text-muted">
        <summary className="cursor-pointer">{importedDescriptions.includes(program.description) ? "Program instructions" : "Your notes"}</summary>
        <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{program.description}</p>
      </details>}
      <ol>
        {program.days.map((day, index) => {
          const routine = { ...day, id: `${program.id}-${index}`, title: `${program.title} — ${day.title}`.slice(0, 200) };
          const items = day.exercises.map(item => {
            const saved = catalog.byId.get(item.exerciseId);
            const exercise = saved && !saved.guide ? catalog.find(saved.name) ?? saved : saved;
            return { item, exercise };
          });
          const unavailable = items.some(({ exercise }) => !exercise);
          const gym = (day.activityType ?? "GYM") === "GYM";
          return <li key={index} className="relative border-t border-line">
            <details className="group" data-program-day>
              <summary className={`flex min-h-13 cursor-pointer list-none items-center gap-2 py-2 text-sm [&::-webkit-details-marker]:hidden ${gym ? "pr-20" : "pr-10"}`}>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-accent">{String(index + 1).padStart(2,"0")}</span>
                <span className="min-w-0 flex-1">
                  <strong className="block wrap-anywhere font-medium">{day.title}</strong>
                  <small className="block text-[11px] text-muted">{gym ? `${items.length} ${items.length === 1 ? "exercise" : "exercises"}` : activityLabel(day.activityType)}</small>
                </span>
              </summary>
              <div className="grid gap-2 pb-3">
                {items.map(({ item, exercise }, i) => <button type="button" key={i} disabled={!exercise}
                  className="flex min-h-10 items-center gap-2 bg-soft px-2 text-left text-xs hover:bg-accent-soft"
                  aria-haspopup="dialog" onClick={() => exercise && setDetail(exercise)}>
                  {exercise && <ExerciseGif name={programExamples(exercise.name)[0] ?? exercise.name} compact still />}
                  <span className="min-w-0 flex-1 wrap-anywhere">{exercise ? exerciseDisplayName(exercise) : "Unavailable exercise"}</span>
                  <span className="tabular-nums text-muted">{item.sets} × {item.reps}{item.measurementType === "TIME" ? " sec" : ""}</span>
                </button>)}
                {day.comments && <p className="whitespace-pre-wrap wrap-anywhere text-xs leading-relaxed text-muted">{day.comments}</p>}
              </div>
            </details>
            <div className="absolute top-2 right-0 flex items-center gap-1">
              {gym && <button type="button" aria-label={`Start ${day.title}`} title="Start workout" disabled={busy || unavailable || !items.length}
                className="grid size-9 place-items-center bg-action text-on-bright hover:bg-action-hover disabled:opacity-50" onClick={() => startRoutine(routine)}>
                <Play size={14} fill="currentColor" />
              </button>}
              <button type="button" title="Schedule session" aria-label={`Schedule ${day.title}`} disabled={busy || unavailable}
                className="grid size-9 place-items-center text-accent hover:bg-soft disabled:opacity-50"
                onClick={() => schedule(scheduledSession(routine, exercises))}><CalendarPlus size={17} /></button>
            </div>
            {unavailable && exercises.length > 0 && <p className="pb-3 text-xs text-muted">Edit this day to replace unavailable exercises.</p>}
          </li>;
        })}
      </ol>
      <footer className="flex min-h-11 items-center justify-between gap-2 border-t border-line">
      {program.days.length < dayLimit ? <button type="button" aria-label={`Add day to ${program.title}`}
        className="flex min-h-10 items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        disabled={busy} onClick={() => setEditing({ program, addDay: true })}>
        <Plus size={15} aria-hidden="true" />Add day
      </button> : <span />}
      <button type="button" className="min-h-10 text-xs text-muted hover:text-accent"
        onClick={event => {
          const overview = event.currentTarget.closest<HTMLDetailsElement>("details[data-program-overview]");
          if (overview) { overview.open = false; overview.querySelector("summary")?.focus(); }
        }}>Hide details</button>
      </footer>
      </details>
      <details className="absolute right-3 top-2" data-program-actions>
        <summary aria-label={`More actions for ${program.title}`} title="More actions"
          className="grid size-9 cursor-pointer list-none place-items-center text-muted hover:bg-soft hover:text-accent [&::-webkit-details-marker]:hidden"><MoreVertical size={18} /></summary>
        <div className="absolute right-0 top-full z-20 min-w-40 bg-surface p-1 shadow-lg ring-1 ring-line">
          <button type="button" className="flex min-h-10 w-full items-center gap-2 px-2 text-left text-xs hover:bg-soft"
            onClick={event => {
              const menu = event.currentTarget.closest<HTMLDetailsElement>("details[data-program-actions]");
              const programDetails = menu?.closest("article")?.querySelector<HTMLDetailsElement>("details[data-program-overview]");
              if (programDetails) programDetails.open = true;
              if (menu) menu.open = false;
            }}><List size={15} className="text-accent" />See details</button>
          <button type="button" disabled={busy} className="flex min-h-10 w-full items-center gap-2 px-2 text-left text-xs hover:bg-soft disabled:opacity-50"
            onClick={event => { const menu = event.currentTarget.closest<HTMLDetailsElement>("details[data-program-actions]"); if (menu) menu.open = false; setEditing({ program }); }}><Pencil size={15} className="text-accent" />Edit program</button>
          <button type="button" disabled={busy} className="flex min-h-10 w-full items-center gap-2 px-2 text-left text-xs hover:bg-soft disabled:opacity-50"
            onClick={event => { const menu = event.currentTarget.closest<HTMLDetailsElement>("details[data-program-actions]"); if (menu) menu.open = false; void remove(program); }}><Trash2 size={15} className="text-accent" />Delete</button>
        </div>
      </details>
    </article>)}
    {editor}
    <ExerciseDetailsDialog exercise={detail} onClose={() => setDetail(null)} />
  </section>;
}
