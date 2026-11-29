import { notify } from "../../lib/notifications";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState, type FormEvent } from "react";
import { Footprints, Pencil } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { prettyDate, todayKey } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";

type Steps = { date: string; steps: number; goal: number | null };
export const DailySteps = ({ onSaved, compact = false, className = "" }: { onSaved?: () => void; compact?: boolean; className?: string }) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [data, setData] = useState<Steps | null>(null);
  const [steps, setSteps] = useState("");
  const [goal, setGoal] = useState("");
  const [open, setOpen] = useState(false);
  const [editingDate, setEditingDate] = useState(todayKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const date = todayKey();
  useEffect(() => {
    let active = true;
    api.request<{ data: Steps }>(`/reports/steps?date=${date}`).then((result) => { if (active) { setData(result.data); setError(null); } }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load steps"); });
    return () => { active = false; };
  }, [api, date, dataRevision]);
  const edit = () => { setEditingDate(date); setSteps(String(data?.steps ?? 0)); setGoal(data?.goal?.toString() ?? ""); setError(null); setOpen(true); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const result = await api.request<{ data: Steps }>(`/reports/steps?date=${editingDate}`, { method: "PUT", body: JSON.stringify({ steps: Number(steps), goal: goal ? Number(goal) : null }) });
      if (editingDate === todayKey()) setData(result.data);
      setOpen(false); onSaved?.();
      notify.success(editingDate !== todayKey() ? `Steps saved for ${prettyDate(editingDate)}.` : result.data.goal && result.data.steps >= result.data.goal ? "Steps saved. Daily goal reached!" : "Steps and daily target saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save steps"); }
    finally { setBusy(false); }
  };
  const current = data?.date === date ? data : null;
  const percent = current?.goal ? Math.min(100, current.steps / current.goal * 100) : 0;
  const remaining = current?.goal ? Math.max(0, current.goal - current.steps) : null;
  return <section className={`daily-steps-card steps-refined ${compact ? "daily-steps-compact" : ""} ${className}`}>
    <header className="steps-card-heading"><span><Footprints size={18} aria-hidden="true" /><h2>Today’s steps</h2></span><button type="button" onClick={edit} disabled={!current} title="Edit steps and daily goal" aria-label="Edit today’s steps and daily target"><Pencil size={16} aria-hidden="true" /></button></header>
    <div className="steps-mobile-reference"><div className="steps-mobile-details"><p><strong>{current ? current.steps.toLocaleString() : "—"}</strong>{current?.goal && <span> / {current.goal.toLocaleString()}</span>}</p><small>Daily goal</small>{!current?.goal && <button type="button" onClick={edit} disabled={!current}>Set goal</button>}</div><div className={`steps-mobile-ring${percent === 0 ? " is-empty" : ""}`} role="progressbar" aria-label="Daily step goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={current?.goal ? `${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps` : "No daily goal set"} style={{ background: `conic-gradient(var(--accent) ${percent}%, var(--soft) 0)` }}><span>{Math.round(percent)}%</span></div></div>
    <div className="steps-card-total"><p><strong>{current ? current.steps.toLocaleString() : "—"}</strong><span>steps</span></p><div><span>Daily goal</span>{current?.goal ? <strong>{current.goal.toLocaleString()}</strong> : <button type="button" onClick={edit} disabled={!current}>Set goal</button>}</div></div>
    {current?.goal ? <div className="steps-card-progress"><progress max="100" value={percent} aria-label="Daily step goal progress" aria-valuetext={`${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps`} /><div><span>{remaining === 0 ? "Daily goal reached" : `${remaining?.toLocaleString()} to go`}</span><strong>{Math.round(percent)}%</strong></div></div> : <p className="steps-card-no-goal">Set a daily goal to track your progress.</p>}
    {!open && <Feedback error={error} />}<Dialog open={open} onOpenChange={setOpen} title={editingDate === date ? "Daily steps" : `Steps for ${prettyDate(editingDate)}`} description="Record today’s total and choose your daily goal."><form onSubmit={save} className="space-y-4"><Field label="Steps today" type="number" inputMode="numeric" min="0" max="200000" step="1" required value={steps} onChange={(event) => setSteps(event.target.value)} /><Field label="Daily step goal (optional)" type="number" inputMode="numeric" min="1" max="200000" step="1" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Choose your goal" hint="Your goal applies to future days. Leave blank to remove it." /><Feedback error={error} /><Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save steps"}</Button></form></Dialog></section>;
};
