import { StepsEditor } from "../runs/StepsEditor";
import { Pencil } from "lucide-react";
import { StepsIcon } from "../../components/common/StepsIcon";
import { useToday } from "../../lib/date-context";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { Feedback } from "../../components/common/Feedback";
import { publishDataChange } from "../../lib/data-sync";

type Movement = { steps: number; goal: number | null };
export const DailyMovementSummary = ({ date }: { date: string }) => {
  const { api } = useApi();
  const today = useToday();
  const [editing, setEditing] = useState(false);
  const dataRevision = useDataRevision();
  const [data, setData] = useState<Movement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null);
    api.request<{ data: Movement }>(`/reports/steps?date=${encodeURIComponent(date)}`).then((result) => { if (active) setData(result.data); }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load daily movement"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, date, dataRevision]);
  const percent = data?.goal ? Math.min(100, Math.max(0, data.steps / data.goal * 100)) : 0;
  return <section className="bg-surface p-3.5">
    <header className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><span className="text-accent"><StepsIcon size={18} /></span>{date === today ? "Today’s steps" : "Steps overview"}</h3><div className="flex items-center gap-2"><span className="text-[11px] text-muted">{date === today ? "" : prettyDate(date)}</span><button type="button" className="grid size-10 place-items-center text-muted hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50" disabled={date > today} onClick={() => setEditing(true)} aria-label="Edit steps for selected date" title="Edit steps"><Pencil size={16} aria-hidden="true" /></button></div></header>
    <Feedback error={error} />
    <div className="mt-5 flex items-center justify-between gap-4"><div><p className="flex flex-wrap items-baseline gap-1 tabular-nums"><strong className="text-4xl font-semibold leading-none">{loading || error ? "—" : data?.steps.toLocaleString() ?? "0"}</strong>{data?.goal != null && <span className="text-base font-semibold text-muted">/ {data.goal.toLocaleString()}</span>}</p><p className="mt-2 text-xs text-muted">Daily goal{data?.goal == null ? " not set" : ""}</p></div><div className="relative grid size-24 shrink-0 place-items-center" role="progressbar" aria-label="Daily step goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--soft)" strokeWidth="6" /><circle cx="50" cy="50" r="44" fill="none" stroke="var(--accent)" strokeWidth="6" strokeDasharray={2 * Math.PI * 44} strokeDashoffset={2 * Math.PI * 44 * (1 - percent / 100)} /></svg><strong className="text-base">{Math.round(percent)}%</strong></div></div>
    <StepsEditor open={editing} initialDate={date} onOpenChange={setEditing} onSaved={record => { if (record.date === date) setData(record); else setData(previous => previous ? { ...previous, goal: record.goal } : previous); publishDataChange(); }} />
  </section>;
};
