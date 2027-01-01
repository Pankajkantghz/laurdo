import { StepsIcon } from "../../components/common/StepsIcon";
import { StepsEditor } from "./StepsEditor";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useToday } from "../../lib/date-context";
import { Feedback } from "../../components/common/Feedback";

type Steps = { date: string; steps: number; goal: number | null; source?: "manual" | "device" | null };
export const DailySteps = ({ onSaved, compact = false, homeCard = false, className = "", selectedDate }: { onSaved?: () => void; compact?: boolean; homeCard?: boolean; className?: string; selectedDate?: string }) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [data, setData] = useState<Steps | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = useToday();
  const date = selectedDate ?? today;
  useEffect(() => {
    let active = true;
    api.request<{ data: Steps }>(`/reports/steps?date=${date}`).then((result) => { if (active) { setData(result.data); setError(null); } }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load steps"); });
    return () => { active = false; };
  }, [api, date, dataRevision]);
  const todayIsSelected = date === today;
  useEffect(() => {
    if (!todayIsSelected) return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      api.request<{ data: Steps }>(`/reports/steps?date=${date}`, {}, false)
        .then(result => { if (active) setData(result.data); }).catch(() => {});
    };
    const timer = window.setInterval(refresh, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [api, date, todayIsSelected]);
  const edit = () => { setError(null); setOpen(true); };
  const current = data?.date === date ? data : null;
  const percent = current?.goal ? Math.min(100, current.steps / current.goal * 100) : 0;
  const remaining = current?.goal ? Math.max(0, current.goal - current.steps) : null;
  if (homeCard) return <section className={`home-daily-steps bg-surface p-3 ${className}`} aria-label="Daily steps">
    <button type="button" onClick={edit} disabled={!current} className="flex min-h-11 w-full items-center gap-3 text-left disabled:opacity-70" aria-label="Log steps or change daily step goal">
      <span className="grid size-10 shrink-0 place-items-center bg-action text-on-bright"><StepsIcon size={22} /></span>
      <span className="min-w-0 flex-1"><span className="block text-xs text-muted">{current?.source === "device" ? "Daily steps · synced" : "Daily steps"}</span><span className="flex items-baseline gap-1 whitespace-nowrap"><strong className="text-xl font-bold leading-none text-accent tabular-nums">{current ? current.steps.toLocaleString() : "—"}</strong><span className="text-xs text-muted">/ {current?.goal ? current.goal.toLocaleString() : "Set goal"}</span></span></span>
      <strong className="text-sm font-bold text-accent tabular-nums">{current?.goal ? `${Math.round(percent)}%` : "—"}</strong>
    </button>
    <div className="mt-2 grid grid-cols-10 gap-1" role="progressbar" aria-label="Daily step goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={current?.goal ? `${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps` : "No daily goal set"}>
      {Array.from({ length: 10 }, (_, index) => <span key={index} className="h-1" style={{ background: `linear-gradient(to right, var(--accent) ${Math.max(0, Math.min(100, (percent - index * 10) * 10))}%, var(--line) 0)` }} />)}
    </div>
    {!open && <Feedback error={error} />}
    <StepsEditor open={open} initialDate={date} onOpenChange={setOpen} onSaved={record => { setData(previous => record.date === date ? record : previous ? { ...previous, goal: record.goal } : previous); onSaved?.(); }} />
  </section>;
  return <section className={`${compact ? "mb-0 w-full flex-none rounded-none border-0 bg-transparent p-0 shadow-none" : "mb-6 rounded-xl border border-line bg-surface p-5 max-md:mb-4.5"} ${className}`}>
    <header className="flex items-center justify-between gap-3"><span className="flex min-w-0 items-center gap-2.25 [&>svg]:shrink-0 [&>svg]:text-moss"><StepsIcon size={18} /><h2 className={compact ? "text-base font-bold max-md:text-[13px]" : "text-[13px] font-medium"}>Today’s steps</h2></span><button className={`-my-1.5 -mr-1.5 grid size-11 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 ${compact ? "max-md:size-8" : ""}`} type="button" onClick={edit} disabled={!current} title="Log steps for today or an earlier date" aria-label="Log steps for today or an earlier date"><Pencil size={16} aria-hidden="true" /></button></header>
    <div className={compact ? "mt-6 flex items-center justify-between gap-3 max-md:mt-4" : "hidden"}><div><p className="flex items-baseline gap-1.25 whitespace-nowrap"><strong className="text-[38px] font-semibold leading-[1.1] tracking-[-.04em] max-md:text-[34px]">{current ? current.steps.toLocaleString() : "—"}</strong>{current?.goal && <span className="text-lg font-semibold text-muted"> / {current.goal.toLocaleString()}</span>}</p><small className="mt-1.25 block text-xs text-muted">Daily goal</small><button className={`mt-3.5 min-h-9 rounded-lg border border-moss px-3.5 py-1.5 text-xs font-semibold text-moss max-md:min-h-8 max-md:px-3 disabled:opacity-50 ${current?.goal ? "hidden" : ""}`} type="button" onClick={edit} disabled={!current}>{current?.goal ? "Edit goal" : "Set goal"}</button></div><div className={`relative grid aspect-square w-[clamp(90px,28vw,112px)] max-md:!w-[96px] flex-none place-items-center rounded-full p-2.25 ${percent === 0 ? "before:absolute before:left-1/2 before:top-0 before:z-10 before:size-2.25 before:-translate-x-1/2 before:rounded-full before:bg-moss before:content-['']" : ""}`} role="progressbar" aria-label="Daily step goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={current?.goal ? `${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps` : "No daily goal set"}><svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="var(--soft)" /><circle cx="50" cy="50" r="46" fill="none" stroke="var(--accent)" strokeWidth="8" strokeDasharray={2 * Math.PI * 46} strokeDashoffset={2 * Math.PI * 46 * (1 - percent / 100)} /></svg><span className="relative z-0 grid size-full place-items-center rounded-full bg-surface text-[19px] font-bold max-md:text-base">{Math.round(percent)}%</span></div></div>
    {!compact && <div className="mt-6 flex items-end justify-between gap-4 tabular-nums"><p><strong className="block text-[34px] font-semibold leading-[1.1] tracking-[-.04em]">{current ? current.steps.toLocaleString() : "—"}</strong><span className="mt-1.5 block text-[11px] text-muted">steps</span></p><div className="flex flex-col gap-1.75 pb-px text-right"><span className="text-[10px] text-muted">Daily goal</span>{current?.goal ? <strong className="text-[15px] font-medium">{current.goal.toLocaleString()}</strong> : <button className="min-h-7.5 text-xs text-moss disabled:opacity-50" type="button" onClick={edit} disabled={!current}>Set goal</button>}</div></div>}
    {!compact && (current?.goal ? <div className="mt-5.5"><progress className="block h-1.25 w-full appearance-none overflow-hidden rounded-[5px] border-0 bg-soft accent-moss [&::-moz-progress-bar]:rounded-[5px] [&::-moz-progress-bar]:bg-moss [&::-webkit-progress-bar]:rounded-[5px] [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:rounded-[5px] [&::-webkit-progress-value]:bg-moss" max="100" value={percent} aria-label="Daily step goal progress" aria-valuetext={`${current.steps.toLocaleString()} of ${current.goal.toLocaleString()} steps`} /><div className="mt-2.5 flex items-center justify-between gap-3 text-[11px] text-muted"><span>{remaining === 0 ? "Daily goal reached" : `${remaining?.toLocaleString()} to go`}</span><strong className="text-[10px] font-medium">{Math.round(percent)}%</strong></div></div> : <p className="mt-5 text-[11px] leading-relaxed text-muted">Set a daily goal to track your progress.</p>)}
    {!open && <Feedback error={error} />}<StepsEditor open={open} initialDate={date} onOpenChange={setOpen} onSaved={record => { setData(previous => record.date === date ? record : previous ? { ...previous, goal: record.goal } : previous); onSaved?.(); }} /></section>;
};
