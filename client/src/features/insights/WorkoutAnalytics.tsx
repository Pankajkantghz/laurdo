import { InsightHabitTracker } from "./InsightHabitTracker";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Dumbbell, Plus, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../lib/language";
import { Dialog } from "../../components/ui/dialog";
import { MuscleBalanceRadar } from "./MuscleBalanceRadar";
import type { MuscleHistoryDay } from "./muscle-balance-data";
import { periodData, quarterlyChartData, summarize, weekOf, type WorkoutHistoryPoint, type WorkoutRange } from "./workout-analytics-data";
export type { WorkoutHistoryPoint } from "./workout-analytics-data";

type ExerciseRecord = {
  id: string; label: string; maxWeight: number; sessionsCount: number;
  progression: { date: string; maxWeight: number }[];
  bestSet?: { weight: number; reps: number } | null; estimatedOneRepMax?: number | null;
};
type Muscle = { category: string; label: string; totalSets: number };
type Choice = { id: string; name: string };
const rangeChoices: [WorkoutRange, string][] = [
  ["1W", "Weekly"], ["1M", "Monthly"], ["6M", "6 months"], ["3M", "Quarterly"], ["1Y", "Yearly"], ["ALL", "All time"],
];
const rangeCaptions: Record<WorkoutRange, string> = {
  TODAY: "Today", "6M": "Last 6 months",
  "1W": "Last 7 days", "1M": "Last month", "4W": "Last 4 weeks",
  "3M": "This quarter", "1Y": "Last 12 months", ALL: "All time",
};
export function WorkoutAnalytics({ history, exercises, until, compact = false, selected, choices = [], muscles = [], muscleHistory, weeklyGoal, onSelect, onAdd, onRemove }: {
  history: WorkoutHistoryPoint[]; exercises: ExerciseRecord[]; until: string; compact?: boolean;
  selected?: string; choices?: Choice[]; muscles?: Muscle[]; muscleHistory?: MuscleHistoryDay[]; weeklyGoal?: number; onSelect?: (id: string) => void; onAdd?: () => void; onRemove?: (id: string) => void;
}) {
  const { t, locale } = useLanguage();
  const [range, setRange] = useState<WorkoutRange>("TODAY");
  const [chartRange, setChartRange] = useState<WorkoutRange>("TODAY");
  const [metric, setMetric] = useState<"workouts" | "seconds" | "volume" | "sets">("sets");
  const [reportOpen, setReportOpen] = useState(false);
  const [month, setMonth] = useState(until.slice(0, 7));
  const { from, totals, previous, hasPrevious } = periodData(history, until, range);
  const chartData = chartRange === "3M" ? quarterlyChartData(history, until) : periodData(history, until, chartRange);
  const { buckets } = chartData;
  const number = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  const labelDate = (date: string, monthly = false) => new Date(date + "T00:00:00Z").toLocaleDateString(locale, monthly
    ? { month: "short", year: "2-digit", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
  const valueOf = (item: ReturnType<typeof summarize>) => metric === "seconds" ? item.seconds / 60 : item[metric];
  const chartMax = Math.max(1, ...buckets.map(bucket => valueOf(bucket.totals)));
  const standardLifts = [
    { key: "squat", label: "Squat", match: /^(barbell )?(back |full )?squat$/i },
    { key: "bench", label: "Bench", match: /^(barbell )?bench press( - medium grip)?$/i },
    { key: "deadlift", label: "Deadlift", match: /^(barbell |conventional )?deadlift$/i },
  ].map(item => ({ ...item, id: [...exercises].sort((a, b) => b.sessionsCount - a.sessionsCount).find(e => item.match.test(e.label))?.id ?? `standard:${item.key}` }));
  const activeId = selected ?? standardLifts[0].id;
  const strengthTabs = [
    ...standardLifts.map(option => ({ id: option.id, label: t(option.label) })),
    ...choices.filter(choice => !standardLifts.some(option => option.id === choice.id))
      .map(choice => ({ id: choice.id, label: exercises.find(exercise => exercise.id === choice.id)?.label ?? choice.name })),
  ];
  const strengthTabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = strengthTabsRef.current;
    const button = strip?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!strip || !button) return;
    const stripBounds = strip.getBoundingClientRect();
    const buttonBounds = button.getBoundingClientRect();
    if (buttonBounds.left < stripBounds.left || buttonBounds.right > stripBounds.right) {
      strip.scrollLeft += buttonBounds.left - stripBounds.left - (strip.clientWidth - button.clientWidth) / 2;
    }
  }, [activeId]);
  const monthName = new Date(until.slice(0, 7) + "-01T00:00:00Z").toLocaleDateString(locale, { month: "long", timeZone: "UTC" });
  const lift = exercises.find(e => e.id === activeId);
  const liftPoints = [...new Map((lift?.progression ?? []).filter(p => p.date >= (range === "TODAY" ? "0000-01-01" : from) && p.date <= until && p.maxWeight > 0)
    .map(p => [p.date, Math.max(p.maxWeight, ...(lift?.progression.filter(q => q.date === p.date).map(q => q.maxWeight) ?? []))])).entries()]
    .sort(([a], [b]) => a.localeCompare(b));
  const firstWeight = liftPoints[0]?.[1];
  const lastWeight = liftPoints.at(-1)?.[1];
  const weightChange = firstWeight != null && lastWeight != null && liftPoints.length > 1 ? lastWeight - firstWeight : null;
  const strengthGrouping = liftPoints.length > 60 ? "month" : liftPoints.length > 8 ? "week" : "day";
  const strengthBuckets = new Map<string, [string, number]>();
  for (const point of liftPoints) {
    const key = strengthGrouping === "month" ? point[0].slice(0, 7) : strengthGrouping === "week" ? weekOf(point[0]) : point[0];
    const existing = strengthBuckets.get(key);
    if (!existing || point[1] >= existing[1]) strengthBuckets.set(key, point);
  }
  const months = [...new Set([until.slice(0, 7), ...history.filter(row => row.date <= until).map(row => row.date.slice(0, 7))])].sort().reverse();
  const monthRows = history.filter(row => row.date.startsWith(month) && row.date <= until);
  const monthTotals = summarize(monthRows);
  if (compact) return <section className="mb-5 grid gap-3 bg-surface p-4">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold"><Dumbbell size={18} className="text-accent" />{t("Workout analytics")}</h2>
      <Link to="/insights/gym" className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-accent">{t("See details")} <ArrowRight size={15} /></Link>
    </div>
    <p className="text-xs text-muted">{t("Completed workouts")} · {number(history.filter(item => item.date <= until).length)}</p>
  </section>;

  const change = (current: number, prior: number, percent = false) => {
    if (!totals.workouts || !hasPrevious || current === prior || (percent && (prior <= 0 || current <= 0))) return null;
    const delta = current - prior;
    const Icon = delta > 0 ? ArrowUp : ArrowDown;
    return <span className={`inline-flex items-center gap-0.5 text-[11px] ${delta > 0 ? "text-[#36b779]" : "text-muted"}`}>
      <Icon size={12} />{percent && prior > 0 ? number(Math.abs(delta / prior * 100)) + "%" : number(Math.abs(delta))} {t("vs previous period")}
    </span>;
  };
  const grouped = [
    { label: "Back", keys: ["BACK"] }, { label: "Chest", keys: ["CHEST"] },
    { label: "Core", keys: ["ABS"] }, { label: "Shoulders", keys: ["SHOULDER"] },
    { label: "Arms", keys: ["BICEPS", "TRICEPS", "FOREARMS", "BICEPS_TRICEPS"] },
    { label: "Legs", keys: ["LEG", "GLUTES"] },
    { label: "Cardio", keys: ["CARDIO"] }, { label: "Flexibility", keys: ["FLEXIBILITY"] },
    { label: "Other", keys: ["OTHER"] },
  ].map(group => ({ label: group.label, sets: muscleHistory ? muscleHistory.filter(day => day.date >= from && day.date <= until)
    .reduce((sum, day) => sum + group.keys.reduce((n, key) => n + (day.sets[key] ?? 0), 0), 0) : muscles.filter(m => group.keys.includes(m.category)).reduce((n, m) => n + m.totalSets, 0) }));
  const muscleMax = Math.max(1, ...grouped.map(m => m.sets));
  const muscleTotal = grouped.reduce((n, m) => n + m.sets, 0);
  const loggedGroups = grouped.filter(m => m.sets > 0);
  const least = loggedGroups.filter(m => m.sets === Math.min(...loggedGroups.map(g => g.sets)));
  const rangeCaption = t(rangeCaptions[range]);
  const metrics = [
    { label: "Workouts", value: number(totals.workouts), detail: null },
    { label: "Sets", value: number(totals.sets), detail: change(totals.sets, previous.sets) },
    { label: "Training days", value: number(totals.days), detail: null },
    { label: "Volume", value: totals.volume ? number(totals.volume) + " kg" : "—", detail: change(totals.volume, previous.volume, true) },
  ];
  return <section className="workout-insights grid min-w-0 gap-3">
    <div>
      <h2 id="workout-summary-period" className="mb-1.5 text-xs font-semibold text-muted">{t("Workout summary period")}</h2>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="workout-summary-period">
      {([["TODAY", "Today"], ["1M", "1M"], ["6M", "6M"], ["1Y", "1Y"], ["ALL", "All time"]] as [WorkoutRange, string][]).map(([id, label]) =>
        <button key={id} type="button" aria-pressed={range === id} onClick={() => { setRange(id); setChartRange(id); }}
          className={`min-h-11 px-1 text-xs font-semibold sm:text-sm ${range === id ? "bg-action text-on-bright" : "bg-soft text-ink hover:bg-canvas"}`}>{t(label)}</button>)}
      </div>
    </div>
    <dl className="grid grid-cols-2 gap-3">
      {(range === "TODAY" ? [
        { label: "Duration", value: totals.timed ? number(Math.round(totals.seconds / 60)) + " min" : "—", detail: null },
        { label: "Exercises", value: number(new Set(periodData(history, until, range).rows.flatMap(row => row.exercises?.map(item => item.name) ?? [])).size), detail: null },
        metrics[1], metrics[3],
      ] : metrics).map(item => <div key={item.label} className="min-w-0 bg-surface p-4">
        <dt className="text-xs text-muted">{t(item.label)}</dt>
        <dd className="mt-1 wrap-anywhere text-2xl font-bold tracking-tight tabular-nums">{item.value}</dd>
        <div className="mt-1 min-h-4">{item.detail ?? <span className="text-[11px] text-muted">{rangeCaption}</span>}</div>
      </div>)}
    </dl>
    {range === "TODAY" && <article className="min-w-0 bg-surface p-4">
      <div className="flex items-center justify-between"><h3 className="font-semibold">{t("Exercises")}</h3><span className="text-xs text-muted">{labelDate(until)}</span></div>
      {periodData(history, until, range).rows.some(row => row.exercises?.length) ? <div className="mt-2 divide-y divide-line">
        {periodData(history, until, range).rows.flatMap(row => row.exercises ?? []).map((item, index) => <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div className="min-w-0"><strong className="block">{item.name}</strong><span className="text-xs text-muted">{item.sets} {t("sets")} · {item.seconds != null ? `${item.seconds} s` : `${item.reps} ${t("reps")}`} · {item.maxWeight ? `${number(item.maxWeight)} kg` : t("Bodyweight")}</span></div>
          <strong className="shrink-0 text-xs">{item.volume ? `${number(item.volume)} kg` : "—"}</strong>
        </div>)}
      </div> : <p className="mt-3 bg-canvas p-3 text-sm text-muted">{t("No exercise details for this date.")}</p>}
    </article>}
    {range === "3M" && totals.workouts === 0 && <p className="text-xs text-muted">{t("No workouts logged this quarter yet.")}</p>}
    <InsightHabitTracker dates={history.map(row => row.date)} until={until}
      range={range === "TODAY" ? "Today" : range === "ALL" ? "All time" : range}
      from={range === "ALL" || range === "TODAY" ? undefined : from} weeklyGoal={weeklyGoal} />
    {muscleHistory && <MuscleBalanceRadar history={muscleHistory} until={until} />}
    <article className="min-w-0 bg-surface p-4 sm:p-5">
      <h3 className="font-semibold">{t("Training sets")} · {t(rangeCaptions[range])}</h3>
      {muscleTotal > 0 ? <>
        <div className="muscle-chart mt-4 grid grid-cols-9 gap-1 sm:gap-2" aria-label={t("Weekly sets by category")}>
          {grouped.map(m => <div key={m.label} className="flex min-w-0 flex-col items-center gap-1">
            <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end">
              <span className="text-[11px] text-muted">{m.sets}</span>
              <div className={m.sets ? "w-[55%] bg-action/80 sm:w-[36%]" : "h-0.5 w-[55%] bg-soft sm:w-[36%]"} style={{ height: m.sets ? `${m.sets / muscleMax * 90}%` : undefined }} />
            </div>
            <span title={t(m.label)} aria-label={t(m.label)} className="w-full text-center text-muted">
              <span aria-hidden="true" className="sm:hidden">{m.label === "Shoulders" ? t("Shldr") : m.label === "Flexibility" ? t("Flex") : t(m.label)}</span>
              <span aria-hidden="true" className="hidden sm:inline">{t(m.label)}</span>
            </span>
          </div>)}
        </div>
        <p className="mt-3 text-sm text-muted">{number(muscleTotal)} {t("sets total")}. {least.map(m => t(m.label)).join(", ")} {t("is your lowest")}.</p>
      </> : <p className="mt-3 text-sm text-muted">{t("No classified sets logged this week.")}</p>}
    </article>
    <article className="min-w-0 bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t(metric === "seconds" ? "Duration" : metric === "sets" ? "Sets" : metric === "volume" ? "Volume" : "Workouts")} · {t(chartRange === "3M" ? "Last 4 quarters" : rangeCaptions[chartRange])}</h3>
        <select aria-label={t("Chart time range")} value={chartRange} onChange={event => setChartRange(event.target.value as WorkoutRange)} className="chart-range-select min-h-8 bg-soft px-2 text-xs text-muted">
          <option value="TODAY">{t("Today")}</option>
          {rangeChoices.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
        </select>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">{metric === "seconds" && !chartData.totals.timed ? "—" : <>{number(valueOf(chartData.totals))} {metric === "seconds" ? "min" : metric === "volume" ? "kg" : t(metric === "sets" ? "sets total" : "workouts total")}</>}</p>
        {buckets.length > 1 && buckets.at(-2)!.totals.workouts > 0 && buckets.at(-1)!.totals.workouts > 0 && (() => {
          const delta = valueOf(buckets.at(-1)!.totals) - valueOf(buckets.at(-2)!.totals);
          const Icon = delta >= 0 ? ArrowUp : ArrowDown;
          return delta !== 0 && <span className={`inline-flex items-center gap-1 text-xs ${delta > 0 ? "text-[#36b779]" : "text-muted"}`}>
            <Icon size={13} />{number(Math.abs(delta))} · {t(chartRange === "1W" ? "vs previous day" : chartRange === "1M" || chartRange === "4W" ? "vs previous week" : "vs previous month")}
          </span>;
        })()}
      </div>
      {metric === "seconds" && <p className="text-xs text-muted">{chartData.totals.timed} / {chartData.totals.workouts} {t("workouts with duration")}</p>}
      {metric === "seconds" && !chartData.totals.timed ? <div className="mt-4 grid gap-2">
        <p className="text-sm text-muted">{t("No durations recorded yet")}</p>
        <Link to="/workouts/all/completed" className="w-fit text-xs font-semibold text-accent">{t("View completed workouts")} →</Link>
      </div> : chartData.rows.length ? <div className="mt-4 overflow-x-auto">
        <div className="history-chart grid gap-0.5 sm:gap-1" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(${buckets.length > 12 ? "30px" : "0"}, 1fr))` }}>
          {buckets.map(bucket => {
            const value = valueOf(bucket.totals);
            const shortPeriod = chartRange === "1W" || chartRange === "1M" || chartRange === "4W";
            const label = chartRange === "3M" ? `Q${Math.floor((Number(bucket.date.slice(5, 7)) - 1) / 3) + 1} ’${bucket.date.slice(2, 4)}`
              : shortPeriod ? labelDate(bucket.date) : new Date(bucket.date + "T00:00:00Z").toLocaleDateString(locale, { month: "short", timeZone: "UTC" });
            return <div key={bucket.date} className="flex min-w-0 flex-col items-center gap-1">
              <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                <span className="text-[10px] text-muted">{value ? number(value) : ""}</span>
                <div title={`${labelDate(bucket.date, !shortPeriod)}: ${number(value)}`} className="w-3/5 bg-action/80" style={{ height: `${value / chartMax * 82}%`, minHeight: 2 }} />
              </div>
              <span className="whitespace-nowrap text-[9px] text-muted">{label}</span>
            </div>;
          })}
        </div>
      </div> : <p className="mt-4 text-sm text-muted">{t("No workouts in this period.")}</p>}
      <div className="mt-4 grid grid-cols-4 gap-1" role="group" aria-label={t("Chart metric")}>
        {([["workouts", "Workouts"], ["seconds", "Duration"], ["volume", "Volume"], ["sets", "Sets"]] as const).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={metric === id} onClick={() => setMetric(id)}
            className={`min-h-10 px-1 text-xs font-semibold ${metric === id ? "bg-action text-on-bright" : "bg-soft hover:bg-canvas"}`}>{t(label)}</button>)}
      </div>
    </article>
    <article id="strength-progress" className="min-w-0 bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{t("Strength")}</h3>
        {onAdd && <button type="button" className="inline-flex min-h-10 items-center justify-center gap-1 bg-soft px-3 text-xs font-semibold text-accent" onClick={onAdd}><Plus size={15} />{t("Custom")}</button>}
      </div>
      <div ref={strengthTabsRef} className="mt-3 flex gap-2 overflow-x-auto pb-2" role="group" aria-label={t("Strength exercises")}>
        {strengthTabs.map(option => <button key={option.id} type="button" aria-pressed={activeId === option.id}
          onClick={() => onSelect?.(option.id)} className={`min-h-11 shrink-0 whitespace-nowrap px-4 text-xs font-semibold ${activeId === option.id ? "bg-action text-on-bright" : "bg-soft hover:bg-canvas"}`}>{option.label}</button>)}
      </div>
      {onRemove && choices.some(choice => choice.id === activeId) && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs text-muted" onClick={() => onRemove(activeId)}><X size={14} />{t("Remove from tracked exercises")}</button>}
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
        <strong className="text-3xl font-bold tabular-nums">{lastWeight != null ? number(lastWeight) + " kg" : "—"}</strong>
        {weightChange !== null && weightChange !== 0 && <span className={`inline-flex items-center gap-1 text-xs ${weightChange > 0 ? "text-[#36b779]" : "text-muted"}`}>
          {weightChange > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}{number(Math.abs(weightChange))} kg · {t("in selected period")}
        </span>}
      </div>
      {liftPoints.length ? <>
        {strengthGrouping !== "day" && <p className="mt-2 text-xs text-muted">{t(strengthGrouping === "week" ? "Weekly best weight" : "Monthly best weight")}</p>}
        <StrengthChart points={[...strengthBuckets.values()]} labelDate={labelDate} number={number} />
      </> :
        <p className="mt-3 text-sm text-muted">{t("No recorded weight for this exercise in the selected period.")}</p>}
      <h4 className="mt-4 text-base font-semibold">{t("Personal records")}</h4>
      <dl className="mt-2 grid gap-2 text-sm">
        {[
          ["Heaviest weight", lift?.maxWeight ? number(lift.maxWeight) + " kg" : "—"],
          ["Estimated one-rep max", lift?.estimatedOneRepMax != null ? number(Math.round(lift.estimatedOneRepMax * 10) / 10) + " kg" : "—"],
          ["Best set", lift?.bestSet ? `${number(lift.bestSet.weight)} kg × ${lift.bestSet.reps}` : "—"],
        ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-1.5"><dt className="text-muted">{t(label)}</dt><dd className="font-semibold text-accent">{value}</dd></div>)}
      </dl>
      <p className="mt-2 text-[11px] text-muted">{t("Estimates use sets of 1–12 reps. Best set is based on estimated one-rep max.")}</p>
    </article>
    <div className="grid grid-cols-2 gap-2">
      <Link to="/insights/gym/statement" className="inline-flex min-h-11 items-center justify-center bg-soft px-2 text-sm font-semibold">{t("Export statement")}</Link>
      <button type="button" className="inline-flex min-h-11 items-center justify-center bg-action px-2 text-sm font-semibold text-on-bright" onClick={() => { setMonth(until.slice(0, 7)); setReportOpen(true); }}>{monthName} {t("report")}</button>
    </div>
    <Dialog popup squarePopup open={reportOpen} onOpenChange={setReportOpen} title={t("Monthly workout report")}>
      <div className="grid gap-3">
        <label className="grid gap-1 text-xs text-muted">{t("Month")}<select value={month} onChange={event => setMonth(event.target.value)} className="min-h-11 bg-soft px-3 text-sm text-ink">
          {months.map(m => <option key={m} value={m}>{new Date(m + "-01T00:00:00Z").toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })}</option>)}
        </select></label>
        <dl className="grid grid-cols-2 gap-2">{[["Workouts", number(monthTotals.workouts)], ["Sets", number(monthTotals.sets)], ["Training days", number(monthTotals.days)], ["Volume", monthTotals.volume ? number(monthTotals.volume) + " kg" : "—"]].map(([label, value]) =>
          <div key={label} className="bg-soft p-3"><dt className="text-xs text-muted">{t(label)}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl>
        <Link to={`/insights/gym/statement?from=${month}-01&to=${[until, new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10)].sort()[0]}`}
          className="grid min-h-11 place-items-center bg-action text-sm font-semibold text-on-bright">{t("Export monthly statement")}</Link>
      </div>
    </Dialog>
  </section>;
}

function StrengthChart({ points, labelDate, number }: { points: [string, number][]; labelDate: (day: string) => string; number: (n: number) => string }) {
  const visible = points;
  const width = Math.max(360, visible.length * 48 + 40);
  const min = Math.min(...visible.map(p => p[1]));
  const max = Math.max(...visible.map(p => p[1]));
  const coords = visible.map((p, i) => [visible.length === 1 ? width / 2 : 26 + i / (visible.length - 1) * (width - 52), 108 - (p[1] - min) / Math.max(1, max - min) * 76]);
  return <div className="mt-3 overflow-x-auto"><svg viewBox={`0 0 ${width} 150`} style={{ minWidth: width > 360 ? width : undefined }} className="w-full" role="img" aria-label={visible.map(([day, weight]) => `${labelDate(day)}: ${number(weight)} kg`).join(", ")}>
    {[32, 70, 108].map(y => <line key={y} x1="18" x2={width - 18} y1={y} y2={y} stroke="var(--line)" />)}
    <polyline points={coords.map(p => p.join(",")).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
    {coords.map(([x, y], i) => <g key={visible[i][0]}>
      <circle cx={x} cy={y} r="4" fill="var(--accent)" />
      <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fill="var(--subtle)">{number(visible[i][1])}</text>
      <text x={x} y="132" textAnchor="middle" fontSize="9" fill="var(--subtle)">{labelDate(visible[i][0])}</text>
    </g>)}
  </svg></div>;
}
