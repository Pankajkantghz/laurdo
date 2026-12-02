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

export const WorkoutForm = ({ exercises, initial, onSubmit, submitting, error, submitLabel, onCancel, templateMode = false }: {
  exercises: ExerciseOption[]; initial?: Partial<WorkoutInput>; onSubmit: (value: WorkoutInput) => Promise<void>;
  submitting: boolean; error: string | null; submitLabel: string; onCancel?: () => void; templateMode?: boolean;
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
  return <form className={`workout-editor-form ${templateMode ? "routine-editor-form" : ""}`} onSubmit={submit}>
    <section className="workout-session-fields"><h3 className="sr-only">Plan your session</h3>
      <SelectField label="Activity type" value={activityType} onChange={value => { const next = value as ActivityType; setActivityType(next); if (!templateMode && !initial?.status) setStatus(next === "GYM" ? "PENDING" : "COMPLETED"); }} options={activityTypes.map(item => ({ value: item.id, label: item.label }))} />
      <Field label={templateMode ? "Routine name" : "Session name"} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={activityType === "GYM" ? (templateMode ? "e.g. Push day, Upper body, Strength" : "e.g. Monday push day") : `e.g. Morning ${activityLabel(activityType).toLowerCase()}`} required maxLength={200} />
      {!templateMode && <><Field label="Date and time" type="datetime-local" max={status === "COMPLETED" ? toLocalDateTime() : undefined} value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />
      <SelectField label="Session status" hint="Completed sessions appear in Progress. Scheduled sessions appear after you mark them complete." value={status} onChange={setStatus} options={[{ value: "PENDING", label: "Scheduled" }, { value: "COMPLETED", label: "Completed" }]} /></>}
    </section>
    {activityType === "GYM" && <section className="workout-exercise-section"><div className="workout-exercise-section-title"><h3>Exercises</h3><span>{rows.filter(row => row.exerciseId).length} {rows.filter(row => row.exerciseId).length === 1 ? "exercise" : "exercises"} · {totalSets} sets</span></div>
      {rows.map((row, index) => <fieldset key={row.key} className={`exercise-edit-card ${row.isCompleted ? "exercise-edit-complete" : ""}`} disabled={submitting}>
        <legend className="sr-only">Exercise {index + 1}</legend>
        <div className="exercise-edit-heading"><span className="exercise-number">{String(index + 1).padStart(2, "0")}</span><div className="flex-1"><h4 className="text-sm font-semibold">{templateMode ? exercises.find(exercise => exercise.id === row.exerciseId)?.name ?? "Choose an exercise" : `Exercise ${index + 1}`}</h4><p className="mt-1 text-[11px] text-muted">{row.sets || 0} sets · {row.reps || 0} reps · {row.isBodyweight ? "Bodyweight" : row.weight ? `${row.weight} kg` : "Weight not recorded"}</p></div><Button type="button" variant="ghost" size="icon" aria-label={`Remove exercise ${index + 1}`} onClick={() => setRows((current) => current.length > 1 ? current.filter((item) => item.key !== row.key) : [newRow()])}><Trash2 size={17} /></Button></div>
        <div className="workout-exercise-fields">
          <div className="workout-exercise-picker"><ExercisePicker exercises={exercises} value={row.exerciseId} onChange={(id) => updateRow(index, "exerciseId", id)} /></div>
          <CountControl label="Sets" value={row.sets} onChange={(value) => updateRow(index, "sets", value)} />
          <CountControl label="Reps / set" value={row.reps} onChange={(value) => updateRow(index, "reps", value)} />
          <div className="exercise-weight-field"><Field label="Weight (kg) · optional" type="number" inputMode="decimal" min="0" max="9999.99" step="0.01" value={row.weight} placeholder="Not recorded" disabled={row.isBodyweight} onChange={(event) => updateRow(index, "weight", event.target.value)} /><label className="mt-2 flex items-center gap-2 text-[11px] text-muted"><input type="checkbox" checked={row.isBodyweight} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, isBodyweight: event.target.checked, weight: event.target.checked ? "" : item.weight } : item))} />Bodyweight</label>{!templateMode && status === "COMPLETED" && !row.weight && !row.isBodyweight && suggestions[row.exerciseId] && <button type="button" className="mt-2 text-left text-[11px] text-muted" onClick={() => { const last = suggestions[row.exerciseId]; if (last) setRows(current => current.map(item => item.key === row.key ? { ...item, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight } : item)); }}>Use last: {suggestions[row.exerciseId]?.isBodyweight ? "Bodyweight" : `${suggestions[row.exerciseId]?.weight} kg`}</button>}</div>
          <Field label="Rest (seconds)" type="number" inputMode="numeric" min="0" step="1" placeholder="Optional" value={row.restSeconds} onChange={(event) => updateRow(index, "restSeconds", event.target.value)} />
        </div>
        {!templateMode && <label className="workout-exercise-completion"><input type="checkbox" className="h-5 w-5 accent-[#fc4c02]" checked={row.isCompleted} onChange={(event) => setRows((current) => current.map((item) => item.key === row.key ? { ...item, isCompleted: event.target.checked } : item))} />{row.isCompleted ? "Exercise completed" : "Mark exercise complete"}</label>}
      </fieldset>)}
      <Button className="w-full justify-center border-dashed" variant="outline" type="button" disabled={submitting} onClick={() => setRows((current) => [...current, newRow()])}><Plus size={18} />Add exercise</Button>
    </section>}
    {!templateMode && activityType !== "GYM" && activityType !== "YOGA" && <Field label="Distance (km)" type="number" inputMode="decimal" min="0.01" max="9999.99" step="0.01" value={distance} onChange={(event) => setDistance(event.target.value)} required={!templateMode && status === "COMPLETED" && activityType !== "OTHER"} placeholder="e.g. 5.00" />}
    {!templateMode && <Field label="Workout duration (minutes)" type="number" inputMode="decimal" min="0.1" max="1440" step="any" required={status === "COMPLETED" && activityType !== "GYM"} value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="e.g. 45" hint={status === "PENDING" ? "Optional when scheduling. Enter actual duration after training." : activityType === "GYM" ? "Optional. Total session duration." : "Total duration of this activity."} />}
    <details className="workout-notes" open={templateMode && activityType !== "GYM" ? true : initial?.comments ? true : undefined}><summary>{templateMode ? "Routine notes" : "Session notes"}<span>Optional</span></summary><TextField label="Notes" value={comments} onChange={(event) => setComments(event.target.value)} placeholder={templateMode && activityType !== "GYM" ? "Describe your session, intervals, target distance, or duration" : "Focus, reminders, or how you’re feeling"} rows={2} maxLength={2000} /></details>
    <Feedback error={dateError ?? error} loading={submitting} />
    <div className="workout-save-bar"><p>{activityType === "GYM" ? `${rows.filter((row) => row.exerciseId).length} ${rows.filter((row) => row.exerciseId).length === 1 ? "exercise" : "exercises"} · ${totalSets} sets` : templateMode ? `${activityLabel(activityType)} routine` : `${activityLabel(activityType)} · ${duration || 0} min`}</p><div>{onCancel && <Button type="button" variant="outline" disabled={submitting} onClick={onCancel}>Cancel</Button>}<Button className="justify-center" type="submit" disabled={submitting}><Save size={15} aria-hidden="true" />{submitting ? "Saving workout…" : submitLabel}</Button></div></div>
  </form>;
};
