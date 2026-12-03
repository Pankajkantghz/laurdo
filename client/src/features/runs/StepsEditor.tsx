import { useEffect, useState, type FormEvent } from "react";
import { useApi } from "../../lib/api-context";
import { useToday } from "../../lib/date-context";
import { prettyDate } from "../../lib/api";
import { notify } from "../../lib/notifications";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { Button } from "../../components/ui/button";

export type DailyStepRecord = { date: string; steps: number; goal: number | null };
const stepFieldClass = "grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(180px,1fr)] items-center gap-x-4 gap-y-1 [&>label]:mb-0 [&>label]:text-xs [&>input]:w-full [&>input]:min-w-0 [&>small]:col-start-2 max-sm:grid-cols-1 max-sm:gap-y-2 max-sm:[&>small]:col-start-1";
export const StepsEditor = ({ open, initialDate, onOpenChange, onSaved }: { open: boolean; initialDate: string; onOpenChange: (open: boolean) => void; onSaved?: (record: DailyStepRecord) => void }) => {
  const { api } = useApi();
  const today = useToday();
  const [date, setDate] = useState(initialDate);
  const [steps, setSteps] = useState("");
  const [goal, setGoal] = useState("");
  const [goalChanged, setGoalChanged] = useState(false);
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (open) { setDate(initialDate); setLoadedDate(null); setError(null); } }, [open, initialDate]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadedDate(null); setError(null); setGoalChanged(false);
    if (!date || date > today) { setLoading(false); return; }
    setLoading(true); setSteps("");
    api.request<{ data: DailyStepRecord }>(`/reports/steps?date=${encodeURIComponent(date)}`)
      .then(result => { if (active) { setSteps(String(result.data.steps)); setGoal(result.data.goal?.toString() ?? ""); setLoadedDate(date); } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load steps for this date"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, open, date, today]);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!date || date > today) { setError("Choose today or an earlier date."); return; }
    if (loading || loadedDate !== date) return;
    setSaving(true); setError(null);
    try {
      const result = await api.request<{ data: DailyStepRecord }>(`/reports/steps?date=${encodeURIComponent(date)}`, { method: "PUT", body: JSON.stringify({ steps: Number(steps), ...(goalChanged ? { goal: goal ? Number(goal) : null } : {}) }) });
      onSaved?.(result.data); onOpenChange(false);
      notify.success(`Steps saved for ${date === today ? "today" : prettyDate(date)}.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save steps"); }
    finally { setSaving(false); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }} title="Log daily steps" description="Choose today or an earlier date to add or update that day’s total."><form onSubmit={event => void save(event)} className="space-y-4"><Field className={stepFieldClass} label="Date" type="date" required max={today} disabled={saving} value={date} onChange={event => setDate(event.target.value)} hint="Forgot a day? Choose its date here." />{date < today && <p className="text-xs leading-5 text-muted">Editing steps for {prettyDate(date)}. Today’s total stays unchanged.</p>}<Field className={stepFieldClass} label={date === today ? "Steps today" : "Steps on selected date"} type="number" inputMode="numeric" min="0" max="200000" step="1" required disabled={loading || saving || loadedDate !== date} value={steps} onChange={event => setSteps(event.target.value)} hint="Enter the full daily total. Saving replaces the total for this date." /><Field className={stepFieldClass} label="Daily step goal (optional)" type="number" inputMode="numeric" min="1" max="200000" step="1" disabled={loading || saving || loadedDate !== date} value={goal} onChange={event => { setGoal(event.target.value); setGoalChanged(true); }} placeholder="Choose your goal" hint="This is your current goal for all days. Editing an older step total won’t change it unless you edit this field. Clear it to remove the goal." /><Feedback loading={loading} error={error} /><div className="flex justify-end gap-3"><Button variant="outline" type="button" disabled={saving} onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving || loading || loadedDate !== date || date > today}>{saving ? "Saving…" : "Save steps"}</Button></div></form></Dialog>;
};
