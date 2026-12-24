import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Bookmark, ChevronDown, ChevronRight, MoreVertical, Plus, Trash2 } from "lucide-react";
import { Feedback } from "../../../components/common/Feedback";
import { Field, TextField } from "../../../components/common/Field";
import { Dialog } from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { activityLabel, type ActivityType } from "../../../lib/activity-types";
import { useApi } from "../../../lib/api-context";
import { notify } from "../../../lib/notifications";
import { WorkoutForm, type ExerciseOption } from "../WorkoutForm";
import type { TrainingDay } from "./program-day";
import { useWorkoutTemplates } from "../routines/useWorkoutTemplates";

export type PersonalProgram = { id: string; title: string; description: string; days: TrainingDay[] };
export const dayLimit = 14;

export function ProgramEditor({ program, extraDay, addDay, importedDescription, exercises, section, onClose, onSaved }: {
  program?: PersonalProgram;
  extraDay?: TrainingDay;
  addDay?: boolean;
  importedDescription?: boolean;
  exercises: ExerciseOption[];
  section: ActivityType | "all";
  onClose: () => void;
  onSaved: (program: PersonalProgram) => void;
}) {
  const { api } = useApi();
  const { templates: saved, error: routineError } = useWorkoutTemplates();
  const templates = saved.filter(item => section === "all" || (item.activityType ?? "GYM") === section);
  const [title, setTitle] = useState(program?.title ?? "");
  const [description, setDescription] = useState(program?.description ?? "");
  const [days, setDays] = useState(() => [...(program?.days ?? []), ...(extraDay ? [extraDay] : [])]);
  const [dayIndex, setDayIndex] = useState<number | null>(addDay ? days.length : null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savedRoutineOpen, setSavedRoutineOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (busy || !title.trim() || !days.length) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.request<{ data: PersonalProgram }>(program ? `/workouts/personal-programs/${program.id}` : "/workouts/personal-programs", {
        method: program ? "PATCH" : "POST",
        body: JSON.stringify({ title, description, days }),
      });
      notify.success(`“${result.data.title}” saved to My programs.`);
      onSaved(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save program");
    } finally {
      setBusy(false);
    }
  };

  const move = (index: number, offset: number) => {
    const next = [...days];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setDays(next);
  };
  const editingDay = dayIndex === null ? undefined : days[dayIndex];
  const defaultActivity = section === "all" ? program?.days[0]?.activityType ?? "GYM" : section;
  const initial = useMemo(() => editingDay ?? { activityType: defaultActivity }, [editingDay, defaultActivity]);
  const close = () => {
    if (busy) return;
    if (pickerOpen) setPickerOpen(false);
    else if (savedRoutineOpen) setSavedRoutineOpen(false);
    else if (dayIndex !== null) setDayIndex(null);
    else onClose();
  };

  return <Dialog open key={dayIndex ?? "program"} onOpenChange={open => { if (!open) close(); }}
    title={dayIndex === null ? program ? "Edit program" : "Create program" : editingDay ? "Edit day" : "Add day"}
    compactMobileHeader className={dayIndex === null ? "!bg-canvas !flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0" : "!bg-canvas"}
    contentClassName={dayIndex === null ? "!mt-4 !flex !min-h-0 !flex-1 !flex-col !overflow-hidden" : "!mt-4"}>
    {dayIndex !== null ? <WorkoutForm
      templateMode programDay activityTypeLocked exercises={exercises}
      exercisePickerOpen={pickerOpen} onExercisePickerOpenChange={setPickerOpen}
      initial={initial}
      submitting={false} error={null} onCancel={close}
      submitLabel={editingDay ? "Update day" : "Add day"}
      onSubmit={async value => {
        const next = [...days];
        next[dayIndex] = { title: value.title.trim(), activityType: value.activityType, comments: value.comments, exercises: value.exercises };
        setDays(next);
        setDayIndex(null);
      }}
    /> : <form className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain pb-4">
      <Field label="Program name" value={title} onChange={event => setTitle(event.target.value)}
        required maxLength={200} placeholder="e.g. My strength plan" />
      <section className="grid min-w-0 gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Training days</h3>
          <span className="rounded-full bg-soft px-2 py-1 text-[11px] tabular-nums text-muted">{days.length} / {dayLimit}</span>
        </div>
        <ol className="grid gap-2">
          {days.map((day, index) => <li key={index} className="flex min-w-0 items-center gap-1 rounded-xl border border-line bg-surface p-2">
            <button type="button" onClick={() => setDayIndex(index)} aria-label={`Edit day ${index + 1}, ${day.title}`}
              className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-xs font-semibold tabular-nums text-accent">{String(index + 1).padStart(2,"0")}</span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-sm font-semibold">{day.title}</strong>
                <small className="mt-0.5 block text-xs text-muted">{day.exercises.length ? `${day.exercises.length} ${day.exercises.length === 1 ? "exercise" : "exercises"}` : activityLabel(day.activityType)}</small>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
            </button>
            <details className="relative shrink-0">
              <summary aria-label={`Actions for day ${index + 1}`} className="grid size-11 cursor-pointer list-none place-items-center rounded-lg text-muted hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"><MoreVertical size={18} aria-hidden="true" /></summary>
              <div className={`absolute right-0 z-30 grid w-40 gap-0.5 rounded-xl border border-line bg-surface p-1.5 shadow-xl ${days.length > 3 && index >= days.length - 2 ? "bottom-full mb-1" : "top-full mt-1"}`}>
                <button type="button" disabled={!index} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-left text-xs text-ink hover:bg-soft disabled:opacity-40" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); move(index, -1); }}><ArrowUp size={15} />Move up</button>
                <button type="button" disabled={index === days.length - 1} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-left text-xs text-ink hover:bg-soft disabled:opacity-40" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); move(index, 1); }}><ArrowDown size={15} />Move down</button>
                <button type="button" className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-left text-xs text-red-400 hover:bg-red-500/10" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setDays(days.filter((_, i) => i !== index)); }}><Trash2 size={15} />Remove day</button>
              </div>
            </details>
          </li>)}
        </ol>
        {days.length < dayLimit && <>
          {templates.length > 0 && <div className="overflow-hidden rounded-lg border border-line bg-surface" onKeyDown={event => { if (event.key === "Escape" && savedRoutineOpen) { event.stopPropagation(); setSavedRoutineOpen(false); } }}>
            <button type="button" className="flex min-h-12 w-full items-center gap-2.5 px-3 text-left text-sm text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent" aria-expanded={savedRoutineOpen} aria-controls="saved-program-routines" onClick={() => setSavedRoutineOpen(open => !open)}>
              <Bookmark size={16} className="shrink-0 text-accent" aria-hidden="true" />
              <span className="min-w-0 flex-1">Add from saved routines</span>
              <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${savedRoutineOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {savedRoutineOpen && <ul id="saved-program-routines" className="max-h-52 space-y-0.5 overflow-y-auto border-t border-line p-1.5">
              {templates.map(routine => <li key={routine.id}><button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent" onClick={() => {
                setDays(current => [...current, { title: routine.title, activityType: routine.activityType ?? "GYM", comments: routine.comments, exercises: routine.exercises }]);
                setSavedRoutineOpen(false);
              }}><span className="min-w-0 truncate">{routine.title}</span><span className="shrink-0 text-xs text-muted">{routine.exercises.length} exercises</span></button></li>)}
            </ul>}
          </div>}
          <Button variant="outline" type="button" onClick={() => setDayIndex(days.length)} className="min-h-12 justify-center border-dashed bg-transparent text-sm">
            <Plus size={17} className="text-accent" />Add day
          </Button>
          {routineError && <p className="text-xs text-muted" role="status">Saved routines unavailable. You can still add a day.</p>}
        </>}
      </section>
      <TextField label={importedDescription ? "Program instructions" : "Your notes (optional)"} rows={2}
        hint={importedDescription ? "These instructions were saved with this program. You can edit them." : undefined}
        placeholder="Add your own reminders" value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} />
      <Feedback error={error} />
      </div>
      <div className="-mx-5 shrink-0 bg-canvas px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:-mx-7 md:px-7">
        <Button type="submit" className="min-h-12 w-full" disabled={busy || !title.trim() || !days.length}>
          {busy ? "Saving…" : "Save program"}
        </Button>
      </div>
    </form>}
  </Dialog>;
}
