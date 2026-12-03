import { chartRanges } from "../../lib/chart-range";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { BarChart } from "../../components/common/BarChart";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";
import { prettyDate, todayKey } from "../../lib/api";

type History = { days: number; from: string; to: string; allTimeSteps: number; totalSteps: number; averageSteps: number; activeDays: number; entries: { date: string; steps: number }[] };
export const StepsHistory = ({ revision, showGoalProgress = true, until = todayKey(), className = "" }: { revision: number; showGoalProgress?: boolean; until?: string; className?: string }) => {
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
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-6 max-md:px-4.5 max-md:py-5 ${showGoalProgress ? "mb-6 max-md:mb-4.5" : "mb-0"} ${className}`}>
      <header className="flex items-center justify-between gap-4.5 max-md:flex-wrap max-md:gap-3">
        <div>
          <h2 className="text-base font-semibold">Step history</h2>
          <p className="mt-1.5 text-xs text-muted">{monthly ? "Monthly totals" : "Daily totals"} through {prettyDate(until)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Step history period">
          {chartRanges.map((value) => (
            <button
              className="min-h-8 rounded-md px-1 text-[11px] text-muted hover:text-ink aria-pressed:font-semibold aria-pressed:text-accent"
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
            >
              {value === "ALL" ? "All" : value}
            </button>
          ))}
        </div>
      </header>
      <Feedback loading={loading} error={error} />
      {history && !loading && !error && (
        <>
          {showGoalProgress && periodGoal && (
            <div className="mt-5.5">
              <div className="flex justify-between gap-3 text-xs">
                <span>Selected period</span>
                <strong className="font-semibold text-moss">{Math.round(progress)}% of goal</strong>
              </div>
              <progress
                className="my-3 block h-2.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-soft [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-moss [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-moss"
                value={history.totalSteps}
                max={periodGoal}
                aria-label="Step goal progress over the selected period"
              />
              <p className="text-xs text-muted">
                {history.totalSteps.toLocaleString()} / {periodGoal.toLocaleString()} steps
                <span className="mt-1.5 block text-[11px]">Based on your current {goal?.toLocaleString()} steps/day goal</span>
              </p>
            </div>
          )}
          <dl className="mt-6 mb-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 sm:gap-x-6 md:mb-6">
            {[{ label: "All-time steps", value: history.allTimeSteps }, { label: "Period total", value: history.totalSteps }, { label: "Daily average", value: history.averageSteps }, { label: "Active days", value: history.activeDays }].map((stat) => (
              <div className="min-w-0" key={stat.label}>
                <dt className="text-[11px] leading-relaxed text-muted md:text-xs">{stat.label}</dt>
                <dd className="mt-2 wrap-anywhere text-xl font-semibold tabular-nums tracking-[-0.035em] md:mt-2.5 md:text-[clamp(20px,2.3vw,28px)]">{stat.value.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          <div className="mx-auto max-w-160 [&_svg]:max-h-62.5">
            <BarChart key={`${range}:${until}`} label="Steps by date" unit="steps" points={chartPoints} />
          </div>
        </>
      )}
    </section>
  );
};
