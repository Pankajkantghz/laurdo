import { chartRanges } from "../../lib/chart-range";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { BarChart } from "../../components/common/BarChart";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";
import { prettyDate, todayKey } from "../../lib/api";

type History = { days: number; from: string; to: string; allTimeSteps: number; totalSteps: number; averageSteps: number; activeDays: number; entries: { date: string; steps: number }[] };
export const StepsHistory = ({ revision, showGoalProgress = true, until = todayKey() }: { revision: number; showGoalProgress?: boolean; until?: string }) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [range, setRange] = useState("1M");
  const [goal, setGoal] = useState<number | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true; setLoading(true); setError(null);
    api.request<{ data: History }>(`/reports/steps/history?range=${range}&date=${encodeURIComponent(until)}`).then((result) => { if (active) setHistory(result.data); }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load step history"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, range, revision, dataRevision, until]);
  useEffect(() => {
    let active = true;
    if (!showGoalProgress) { setGoal(null); return () => { active = false; }; }
    api.request<{ data: { goal: number | null } }>(`/reports/steps?date=${encodeURIComponent(until)}`).then((result) => { if (active) setGoal(result.data.goal); }).catch(() => { if (active) setGoal(null); });
    return () => { active = false; };
  }, [api, revision, showGoalProgress, dataRevision, until]);
  const periodGoal = goal ? goal * (history?.days ?? 0) : null;
  const progress = periodGoal && history ? Math.min(100, history.totalSteps / periodGoal * 100) : 0;
  const monthly = ["1Y", "5Y", "ALL"].includes(range);
  const totals = new Map<string, number>();
  for (const item of history?.entries ?? []) {
    const key = monthly ? item.date.slice(0, 7) : item.date;
    totals.set(key, (totals.get(key) ?? 0) + item.steps);
  }
  const chartPoints = [...totals].map(([date, value]) => ({ date: monthly ? undefined : date, label: monthly ? new Date(`${date}-01T12:00:00`).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : prettyDate(date), value }));
  return <section className="steps-history-card"><header><div><h2>Step history</h2><p>{monthly ? "Monthly totals" : "Daily totals"} through {prettyDate(until)}</p></div><div className="nutrition-chart-ranges" role="group" aria-label="Step history period">{chartRanges.map((value) => <button key={value} type="button" aria-pressed={range === value} onClick={() => setRange(value)}>{value === "ALL" ? "All" : value}</button>)}</div></header><Feedback loading={loading} error={error} />{history && !loading && !error && <>{showGoalProgress && periodGoal && <div className="steps-period-progress"><div><span>Selected period</span><strong>{Math.round(progress)}% of goal</strong></div><progress value={history.totalSteps} max={periodGoal} aria-label={`Step goal progress over the selected period`} /><p>{history.totalSteps.toLocaleString()} / {periodGoal.toLocaleString()} steps<span>Based on your current {goal?.toLocaleString()} steps/day goal</span></p></div>}<dl className="steps-history-stats">{[{ label: "All-time steps", value: history.allTimeSteps }, { label: "Period total", value: history.totalSteps }, { label: "Daily average", value: history.averageSteps }, { label: "Active days", value: history.activeDays }].map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value.toLocaleString()}</dd></div>)}</dl><BarChart key={`${range}:${until}`} label="Steps by date" unit="steps" points={chartPoints} /></>}</section>;
};
