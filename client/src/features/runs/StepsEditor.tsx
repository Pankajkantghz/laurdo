import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState, type FormEvent } from "react";
import { useApi } from "../../lib/api-context";
import { useToday } from "../../lib/date-context";
import { prettyDate } from "../../lib/api";
import { notify } from "../../lib/notifications";
import { Dialog } from "../../components/ui/dialog";
import { Feedback } from "../../components/common/Feedback";
import { CalendarDays, Minus, Plus } from "lucide-react";
import { CalendarDatePicker } from "../../components/common/CalendarDatePicker";
import { useLanguage } from "../../lib/language";

export type DailyStepRecord = { date: string; steps: number; goal: number | null };
export const StepsEditor = ({ open, initialDate, onOpenChange, onSaved }: { open: boolean; initialDate: string; onOpenChange: (open: boolean) => void; onSaved?: (record: DailyStepRecord) => void }) => {
  const { api } = useApi();
  const { locale } = useLanguage();
  const today = useToday();
  const [date, setDate] = useState(initialDate);
  const [steps, setSteps] = useState("");
  const [goal, setGoal] = useState("");
  const [loadedSteps, setLoadedSteps] = useState<number | null>(null);
  const [goalChanged, setGoalChanged] = useState(false);
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  useEffect(() => { if (open) { setDate(initialDate); setLoadedDate(null); setError(null); } }, [open, initialDate]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadedDate(null); setError(null); setGoalChanged(false);
    if (!date || date > today) { setLoading(false); return; }
    setLoading(true); setSteps("");
    api.request<{ data: DailyStepRecord }>(`/reports/steps?date=${encodeURIComponent(date)}`)
      .then(result => { if (active) { setSteps(String(result.data.steps)); setLoadedSteps(result.data.steps); setGoal(result.data.goal?.toString() ?? ""); setLoadedDate(date); } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load steps for this date"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, open, date, today]);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!date || date > today) { setError("Choose today or an earlier date."); return; }
    if (loading || loadedDate !== date) return;
    if (Number(steps) === loadedSteps && !goalChanged) { onOpenChange(false); return; }
    setSaving(true); setError(null);
    try {
      const result = await api.request<{ data: DailyStepRecord }>(`/reports/steps?date=${encodeURIComponent(date)}`, { method: "PUT", body: JSON.stringify({ ...(Number(steps) !== loadedSteps ? { steps: Number(steps) } : {}), ...(goalChanged ? { goal: goal ? Number(goal) : null } : {}) }) });
      onSaved?.(result.data); onOpenChange(false);
      notify.success(`Steps saved for ${date === today ? "today" : prettyDate(date)}.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save steps"); }
    finally { setSaving(false); }
  };
  return <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }} title="Log daily steps"
    page hideHeader className="steps-editor-page !p-0" contentClassName="!mt-0 !max-w-[520px]">
    <div className="flex min-h-dvh flex-col gap-4 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
      <header className="flex min-h-11 items-center gap-3">
        <BackButton onClick={() => onOpenChange(false)} disabled={saving} />
        <h1 className="text-lg font-bold text-ink">Log daily steps</h1>
      </header>
      <p className="text-sm leading-relaxed text-muted">Choose today or an earlier date to add or update that day’s total.</p>
      <form onSubmit={event => void save(event)} className="flex flex-1 flex-col gap-3">
        <div className="bg-surface p-4">
          <label htmlFor="daily-step-count" className="block text-center text-xs text-muted">{date === today ? "Steps today" : "Steps on selected date"}</label>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" aria-label="Decrease steps" disabled={loading || saving || loadedDate !== date}
              onClick={() => setSteps(String(Math.max(0, Number(steps || 0) - 100)))} className="grid size-11 shrink-0 place-items-center bg-soft text-ink disabled:opacity-50"><Minus size={19} /></button>
            <input id="daily-step-count" type="number" inputMode="numeric" min="0" max="200000" step="1" required disabled={loading || saving || loadedDate !== date}
              value={steps} onChange={event => setSteps(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-center text-4xl font-bold tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
            <button type="button" aria-label="Increase steps" disabled={loading || saving || loadedDate !== date}
              onClick={() => setSteps(String(Math.min(200000, Number(steps || 0) + 100)))} className="grid size-11 shrink-0 place-items-center bg-soft text-ink disabled:opacity-50"><Plus size={19} /></button>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-muted">Enter the full daily total. Saving replaces the total for this date.</p>
        <button type="button" onClick={() => setDateOpen(true)} disabled={saving} className="flex min-h-12 items-center justify-between gap-2 bg-surface px-3 text-left text-sm">
          <span className="text-muted">Date</span><strong className="flex items-center gap-1.5 text-xs">{date === today ? "Today, " : ""}{prettyDate(date)} <CalendarDays size={15} /></strong>
        </button>
        <p className="text-xs leading-relaxed text-muted">Forgot a day? Choose its date here.</p>
        <label className="flex min-h-12 items-center justify-between gap-2 bg-surface px-3 text-sm text-muted">
          Daily step goal (optional)
          <input type="number" inputMode="numeric" min="1" max="200000" step="1" disabled={loading || saving || loadedDate !== date}
            value={goal} onChange={event => { setGoal(event.target.value); setGoalChanged(true); }} placeholder="Set goal"
            className="w-24 min-w-0 bg-transparent text-right text-sm font-bold text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
        </label>
        <p className="text-xs leading-relaxed text-muted">This goal applies to all days. Clear it to remove the goal.</p>
        <p className="bg-surface px-3 py-3 text-xs leading-relaxed text-muted">
          Automatic steps can be enabled in the Laurdo Android companion app. Sign in there and select Enable automatic steps. Editing a day’s total keeps your manual value for that day.
        </p>
        <Feedback loading={loading} error={error} />
        <div className="mt-auto grid gap-2 pt-6">
          <button type="submit" disabled={saving || loading || loadedDate !== date || date > today}
            className="min-h-12 bg-action px-4 font-semibold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save steps"}</button>
          <button type="button" disabled={saving} onClick={() => onOpenChange(false)} className="min-h-11 text-sm font-semibold text-accent">Cancel</button>
        </div>
      </form>
      <Dialog open={dateOpen} onOpenChange={setDateOpen} title="Choose date" popup squarePopup>
        <CalendarDatePicker selected={date} today={today} maxDate={today} locale={locale} onSelect={value => { setDate(value); setDateOpen(false); }} />
      </Dialog>
    </div>
  </Dialog>;
};
