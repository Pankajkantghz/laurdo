import { StepsIcon } from "../../components/common/StepsIcon";
import { StepsEditor } from "./StepsEditor";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";
import { Feedback } from "../../components/common/Feedback";

type Steps = { date: string; steps: number; goal: number | null };
export const DailySteps = ({ onSaved, compact = false, className = "" }: { onSaved?: () => void; compact?: boolean; className?: string }) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [data, setData] = useState<Steps | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const date = todayKey();
  useEffect(() => {
    let active = true;
    api.request<{ data: Steps }>(`/reports/steps?date=${date}`).then((result) => { if (active) { setData(result.data); setError(null); } }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load steps"); });
    return () => { active = false; };
  }, [api, date, dataRevision]);
  const edit = () => { setError(null); setOpen(true); };
  const current = data?.date === date ? data : null;
  const percent = current?.goal ? Math.min(100, current.steps / current.goal * 100) : 0;
  const remaining = current?.goal ? Math.max(0, current.goal - current.steps) : null;
  return <section className={`daily-steps-card steps-refined ${compact ? "daily-steps-compact" : ""} ${className}`}>
    <header className="steps-card-heading"><span><StepsIcon size={18} /><h2>Today’s steps</h2></span><button type="button" onClick={edit} disabled={!current} title="Log steps for today or an earlier date" aria-label="Log steps for today or an earlier date"><Pencil size={16} aria-hidden="true" /></button></header>
    <div className="steps-mobile-reference"><div className="steps-mobile-details"><p><strong>{current ? current.steps.toLocaleString() : "—"}</strong>{current?.goal && <span> / {current.goal.toLocaleString()}</span>}</p><small>Daily goal</small>{!current?.goal && <button type="button" onClick={edit} disabled={!current}>Set goal</button>}</div><div className={`steps-mobile-ring${percent === 0 ? " is-empty" : ""}`} role="progressbar" aria-label="Daily step goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={current?.goal ? `${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps` : "No daily goal set"} style={{ background: `conic-gradient(var(--accent) ${percent}%, var(--soft) 0)` }}><span>{Math.round(percent)}%</span></div></div>
    <div className="steps-card-total"><p><strong>{current ? current.steps.toLocaleString() : "—"}</strong><span>steps</span></p><div><span>Daily goal</span>{current?.goal ? <strong>{current.goal.toLocaleString()}</strong> : <button type="button" onClick={edit} disabled={!current}>Set goal</button>}</div></div>
    {current?.goal ? <div className="steps-card-progress"><progress max="100" value={percent} aria-label="Daily step goal progress" aria-valuetext={`${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps`} /><div><span>{remaining === 0 ? "Daily goal reached" : `${remaining?.toLocaleString()} to go`}</span><strong>{Math.round(percent)}%</strong></div></div> : <p className="steps-card-no-goal">Set a daily goal to track your progress.</p>}
    {!open && <Feedback error={error} />}<StepsEditor open={open} initialDate={date} onOpenChange={setOpen} onSaved={record => { if (record.date === date) setData(record); onSaved?.(); }} /></section>;
};
