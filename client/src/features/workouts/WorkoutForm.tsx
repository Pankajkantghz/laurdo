import { useApi } from "../../lib/api-context";
import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Field, SelectField, TextField } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { ExercisePicker } from "./ExercisePicker";
import { CountControl } from "./CountControl";

export type ExerciseOption = { id: string; name: string; category?: string; movementFocus?: string | null };
export type WorkoutInput = { title: string; scheduledAt: string; comments: string; activityType?: ActivityType; distanceKm?: number | null; durationSeconds?: number | null; status?: string; exercises: { exerciseId: string; isCompleted?: boolean; sets: number; reps: number; weight: number | null; isBodyweight?: boolean; restSeconds?: number }[] };
type Row = { isCompleted: boolean; key: string; exerciseId: string; sets: string; reps: string; weight: string; isBodyweight: boolean; restSeconds: string };
let rowSequence = 0;
const nextRowKey = () => `exercise-row-${++rowSequence}`;
const newRow = (): Row => ({ isCompleted: false, key: nextRowKey(), exerciseId: "", sets: "3", reps: "8", weight: "", isBodyweight: false, restSeconds: "" });
const toLocalDateTime = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export const WorkoutForm = ({ exercises, initial, onSubmit, submitting, error, submitLabel, scheduledSubmitLabel, onCancel, templateMode = false }: {
  exercises: ExerciseOption[]; initial?: Partial<WorkoutInput>; onSubmit: (value: WorkoutInput) => Promise<void>;
  submitting: boolean; error: string | null; submitLabel: string; scheduledSubmitLabel?: string; onCancel?: () => void; templateMode?: boolean;
}) => {
  const { api } = useApi();
  const [suggestions, setSuggestions] = useState<Record<string, { weight: number | string | null; isBodyweight: boolean } | null>>({});
  const [activityType, setActivityType] = useState<ActivityType>(initial?.activityType ?? "GYM");
  const [distance, setDistance] = useState(initial?.distanceKm?.toString() ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [scheduledAt, setScheduledAt] = useState(toLocalDateTime(initial?.scheduledAt));
  const [duration, setDuration] = useState(initial?.durationSeconds ? String(initial.durationSeconds / 60) : "");
  const [comments, setComments] = useState(initial?.comments ?? "");
  const [status, setStatus] = useState(initial?.status ?? (initial?.activityType && initial.activityType !== "GYM" ? "COMPLETED" : "PENDING"));
  const [dateError, setDateError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>(initial?.exercises?.map((item) => ({
    isCompleted: item.isCompleted ?? false, key: nextRowKey(), exerciseId: item.exerciseId, sets: String(item.sets), reps: String(item.reps),
    weight: item.weight && Number(item.weight) > 0 ? String(item.weight) : "", isBodyweight: item.isBodyweight ?? false, restSeconds: item.restSeconds === undefined ? "" : String(item.restSeconds),
  })) ?? [newRow()]);

  useEffect(() => {
    setActivityType(initial?.activityType ?? "GYM"); setDistance(initial?.distanceKm?.toString() ?? "");
    setTitle(initial?.title ?? "");
    setScheduledAt(toLocalDateTime(initial?.scheduledAt));
    setDuration(initial?.durationSeconds ? String(initial.durationSeconds / 60) : "");
    setComments(initial?.comments ?? "");
    setStatus(initial?.status ?? (initial?.activityType && initial.activityType !== "GYM" ? "COMPLETED" : "PENDING"));
    setRows(initial?.exercises?.map((item) => ({ isCompleted: item.isCompleted ?? false, key: nextRowKey(), exerciseId: item.exerciseId, sets: String(item.sets), reps: String(item.reps), weight: item.weight && Number(item.weight) > 0 ? String(item.weight) : "", isBodyweight: item.isBodyweight ?? false, restSeconds: item.restSeconds === undefined ? "" : String(item.restSeconds) })) ?? [newRow()]);
  }, [initial]);

  const exerciseKey = [...new Set(rows.map(row => row.exerciseId).filter(Boolean))].sort().join(",");
  useEffect(() => {
    if (templateMode || status !== "COMPLETED" || !exerciseKey) return;
    let active = true;
    void Promise.all(exerciseKey.split(",").map(async id => {
      try {
        const result = await api.request<{ data: { weight: number | string | null; isBodyweight: boolean } | null }>(`/workouts/exercise-history/${id}`);
        if (active) setSuggestions(current => ({ ...current, [id]: result.data }));
      } catch { /* Logging remains available when suggestions cannot load. */ }
    }));
    return () => { active = false; };
  }, [api, exerciseKey, templateMode, status]);

  const updateRow = (index: number, field: keyof Row, value: string) => setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value, ...(field === "exerciseId" && row.exerciseId !== value ? { weight: "", isBodyweight: false } : {}) } : row));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!templateMode && status === "COMPLETED" && new Date(scheduledAt).getTime() > Date.now()) {
      setDateError("Future workouts cannot be completed. Choose the current time or an earlier date and time, or save as Scheduled.");
      return;
    }
    setDateError(null);
    await onSubmit({
      title,
      activityType,
      distanceKm: activityType !== "GYM" && activityType !== "YOGA" && distance ? Number(distance) : null,
      scheduledAt: new Date(scheduledAt).toISOString(),
      comments,
      durationSeconds: duration ? Math.round(Number(duration) * 60) : null,
      status,
      exercises: (activityType === "GYM" ? rows.filter((row) => row.exerciseId) : []).map((row) => ({
        exerciseId: row.exerciseId,
        isCompleted: row.isCompleted,
        sets: Number(row.sets),
        reps: Number(row.reps),
        weight: row.isBodyweight || !row.weight.trim() || Number(row.weight) === 0 ? null : Number(row.weight),
        isBodyweight: row.isBodyweight,
        ...(row.restSeconds ? { restSeconds: Number(row.restSeconds) } : {}),
      })),
    });
  };

  const totalSets = rows.filter((row) => row.exerciseId).reduce((sum, row) => sum + Number(row.sets || 0), 0);
  return <form className={`flex flex-col gap-5.5 [&_.label]:text-[11px] ${templateMode ? "gap-6 max-md:gap-5 max-md:[&_.workout-session-fields_input]:text-base max-md:[&_.input]:text-base [&_.input]:h-12 [&_.input]:mt-2 [&_.input]:border-transparent [&_.input]:bg-soft [&_.input]:text-[15px] [&_.input:focus-visible]:outline-2 [&_.input:focus-visible]:outline-offset-2 [&_.input:focus-visible]:outline-accent [&_input[type=number]]:[appearance:textfield] [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-inner-spin-button]:m-0 [&_input[type=number]::-webkit-outer-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:m-0" : ""}`} onSubmit={submit}>
    <div className="flex min-w-0 flex-col gap-5.5 max-md:gap-5 max-md:[&_.field_input]:!rounded-lg max-md:[&_.field_input]:!border max-md:[&_.field_input]:!border-line max-md:[&_.field_input]:!bg-surface max-md:[&_.field_input]:!min-h-12 max-md:[&_.themed-select-trigger]:!min-h-12 max-md:[&_.themed-select-trigger]:!rounded-lg max-md:[&_.field_textarea]:!border max-md:[&_.field_textarea]:!border-line max-md:[&_.field_textarea]:!bg-surface">
    <section className={`grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 max-md:grid-cols-1 [&>.field:first-of-type]:col-span-full ${templateMode ? "grid-cols-1 gap-4.5" : ""}`}><h3 className="sr-only">Plan your session</h3>
      <SelectField label="Activity type" value={activityType} onChange={value => { const next = value as ActivityType; setActivityType(next); if (!templateMode && !initial?.status) setStatus(next === "GYM" ? "PENDING" : "COMPLETED"); }} options={activityTypes.map(item => ({ value: item.id, label: item.label }))} />
      <Field label={templateMode ? "Routine name" : "Session name"} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={activityType === "GYM" ? (templateMode ? "e.g. Push day, Upper body, Strength" : "e.g. Monday push day") : `e.g. Morning ${activityLabel(activityType).toLowerCase()}`} required maxLength={200} />
      {!templateMode && <><Field label="Date and time" type="datetime-local" max={status === "COMPLETED" ? toLocalDateTime() : undefined} value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />
      <SelectField label="Session status" hint="Completed sessions appear in Progress. Scheduled sessions appear after you mark them complete." value={status} onChange={setStatus} options={[{ value: "PENDING", label: "Scheduled" }, { value: "COMPLETED", label: "Completed" }]} /></>}
    </section>
    {activityType === "GYM" && <section className={`flex flex-col gap-3.5 ${templateMode ? "border-0 pt-0" : ""}`}><div className={`flex items-center justify-between border-t border-line pt-5 ${templateMode ? "mb-3.5 border-0 pt-0" : ""}`}><h3 className="text-sm font-semibold">Exercises</h3><span className="text-[11px] text-muted">{rows.filter(row => row.exerciseId).length} {rows.filter(row => row.exerciseId).length === 1 ? "exercise" : "exercises"} · {totalSets} sets</span></div>
      {rows.map((row, index) => <fieldset key={row.key} className={`exercise-edit-card ${templateMode ? "mb-3 rounded-xl border border-line bg-surface p-4.5 max-md:p-3.5" : ""} ${row.isCompleted ? "exercise-edit-complete" : ""}`} disabled={submitting}>
        <legend className="sr-only">Exercise {index + 1}</legend>
        <div className="mb-3.5 flex items-center gap-2.5"><span className="grid size-7.5 place-items-center rounded-lg bg-accent-soft text-[11px] font-[750] text-moss">{String(index + 1).padStart(2, "0")}</span><div className="flex-1"><h4 className="text-sm font-semibold">{templateMode ? exercises.find(exercise => exercise.id === row.exerciseId)?.name ?? "Choose an exercise" : `Exercise ${index + 1}`}</h4><p className="mt-1 text-[11px] text-muted">{row.sets || 0} sets · {row.reps || 0} reps · {row.isBodyweight ? "Bodyweight" : row.weight ? `${row.weight} kg` : "Weight not recorded"}</p></div><Button type="button" variant="ghost" size="icon" aria-label={`Remove exercise ${index + 1}`} onClick={() => setRows((current) => current.length > 1 ? current.filter((item) => item.key !== row.key) : [newRow()])}><Trash2 size={17} /></Button></div>
        <div className={`grid grid-cols-4 items-start gap-x-3 gap-y-3.5 max-md:grid-cols-2 ${templateMode ? "gap-x-3 gap-y-4" : ""}`}>
          <div className="col-span-full"><ExercisePicker exercises={exercises} value={row.exerciseId} onChange={(id) => updateRow(index, "exerciseId", id)} /></div>
          <CountControl label="Sets" value={row.sets} onChange={(value) => updateRow(index, "sets", value)} />
          <CountControl label="Reps / set" value={row.reps} onChange={(value) => updateRow(index, "reps", value)} />
          <div className="exercise-weight-field"><Field label="Weight (kg) · optional" type="number" inputMode="decimal" min="0" max="9999.99" step="0.01" value={row.weight} placeholder="Not recorded" disabled={row.isBodyweight} onChange={(event) => updateRow(index, "weight", event.target.value)} /><label className="mt-2 flex items-center gap-2 text-[11px] text-muted"><input type="checkbox" checked={row.isBodyweight} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, isBodyweight: event.target.checked, weight: event.target.checked ? "" : item.weight } : item))} />Bodyweight</label>{!templateMode && status === "COMPLETED" && !row.weight && !row.isBodyweight && suggestions[row.exerciseId] && <button type="button" className="mt-2 text-left text-[11px] text-muted" onClick={() => { const last = suggestions[row.exerciseId]; if (last) setRows(current => current.map(item => item.key === row.key ? { ...item, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight } : item)); }}>Use last: {suggestions[row.exerciseId]?.isBodyweight ? "Bodyweight" : `${suggestions[row.exerciseId]?.weight} kg`}</button>}</div>
          <Field label="Rest (seconds)" type="number" inputMode="numeric" min="0" step="1" placeholder="Optional" value={row.restSeconds} onChange={(event) => updateRow(index, "restSeconds", event.target.value)} />
        </div>
        {!templateMode && <label className="mt-3 flex min-h-10 cursor-pointer items-center gap-2 border-t border-line pt-2.5 text-[11px] text-muted"><input type="checkbox" className="h-4 w-4 accent-moss" checked={row.isCompleted} onChange={(event) => setRows((current) => current.map((item) => item.key === row.key ? { ...item, isCompleted: event.target.checked } : item))} />{row.isCompleted ? "Exercise completed" : "Mark exercise complete"}</label>}
      </fieldset>)}
      <Button className={`w-full justify-center border-dashed ${templateMode ? "min-h-11 border-dashed bg-transparent text-accent" : ""}`} variant="outline" type="button" disabled={submitting} onClick={() => setRows((current) => [...current, newRow()])}><Plus size={18} />Add exercise</Button>
    </section>}
    {!templateMode && activityType !== "GYM" && activityType !== "YOGA" && <Field label="Distance (km)" type="number" inputMode="decimal" min="0.01" max="9999.99" step="0.01" value={distance} onChange={(event) => setDistance(event.target.value)} required={!templateMode && status === "COMPLETED" && activityType !== "OTHER"} placeholder="e.g. 5.00" />}
    {!templateMode && <Field label="Workout duration (minutes)" type="number" inputMode="decimal" min="0.1" max="1440" step="any" required={status === "COMPLETED" && activityType !== "GYM"} value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="e.g. 45" hint={status === "PENDING" ? "Optional when scheduling. Enter actual duration after training." : activityType === "GYM" ? "Optional. Total session duration." : "Total duration of this activity."} />}
    <details className={`border-t border-line [&_.field]:pt-2 ${templateMode ? "border-0 [&_summary]:min-h-8 [&_summary]:py-1.5 [&_summary]:text-subtle" : ""}`} open={templateMode && activityType !== "GYM" ? true : initial?.comments ? true : undefined}><summary className="min-h-11 cursor-pointer py-3.5 text-xs">{templateMode ? "Routine notes" : "Session notes"}<span className="float-right text-[10px] text-muted">Optional</span></summary><TextField className="[&_textarea]:min-h-28 [&_textarea]:resize-none [&_textarea]:overflow-hidden [&_textarea]:[field-sizing:content]" label="Notes" value={comments} onChange={(event) => setComments(event.target.value)} placeholder={templateMode && activityType !== "GYM" ? "Describe your session, intervals, target distance, or duration" : "Focus, reminders, or how you’re feeling"} rows={2} maxLength={2000} /></details>
    </div>
    <Feedback error={dateError ?? error} loading={submitting} />
    <div className={`sticky bottom-0 z-10 -mx-6 -mb-6 mt-1 flex items-center justify-between gap-4 border-t border-line bg-surface px-6 py-4 max-md:-mx-4.5 max-md:-mb-4.5 max-md:flex-wrap max-md:gap-2 max-md:px-4.5 max-md:py-3.5 max-md:pb-[max(14px,env(safe-area-inset-bottom))] ${templateMode ? "md:-mx-7 md:-mb-7 md:px-7" : ""}`}><p className="text-[10px] leading-[1.7] text-subtle max-md:w-full">{activityType === "GYM" ? `${rows.filter((row) => row.exerciseId).length} ${rows.filter((row) => row.exerciseId).length === 1 ? "exercise" : "exercises"} · ${totalSets} sets` : templateMode ? `${activityLabel(activityType)} routine` : `${activityLabel(activityType)} · ${duration || 0} min`}</p><div className="flex gap-2.5 max-md:w-full">{onCancel && <Button className="min-h-11 flex-1 text-xs max-md:whitespace-normal max-md:min-w-0 max-md:p-3" type="button" variant="outline" disabled={submitting} onClick={onCancel}>Cancel</Button>}<Button className="min-h-11 flex-1 justify-center text-xs max-md:whitespace-normal max-md:min-w-0 max-md:p-3" type="submit" disabled={submitting}><Save size={15} aria-hidden="true" />{submitting ? "Saving workout…" : status === "PENDING" && !templateMode ? scheduledSubmitLabel ?? submitLabel : submitLabel}</Button></div></div>
  </form>;
};
