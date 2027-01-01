import { InsightHabitTracker } from "./InsightHabitTracker";
import { lazy, Suspense, useEffect, useMemo, useState, type PointerEvent } from "react";
import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { BarChart } from "../../components/common/BarChart";
import { DailyMovementSummary } from "./DailyMovementSummary";
import { useApi } from "../../lib/api-context";
import { useDataRevision } from "../../lib/data-sync";
import { localDateKey } from "../../lib/dates";
import { useToday } from "../../lib/date-context";
import { useLanguage } from "../../lib/language";
import { paceText, clockText } from "../run-tracker/gps-utils";
import type { RoutePoint } from "../run-tracker/types";
import { monthDays, runPeriodStart, runSplits, type RunPeriod } from "./run-today-data";
import { shiftDay, shiftMonth } from "./workout-analytics-data";
import { useRunPeriodMetrics } from "./use-run-period-metrics";

const RunRoutePreview = lazy(() => import("../run-tracker/RunRoutePreview").then(module => ({ default: module.RunRoutePreview })));
export type WalkEntry = { id: string; date: string; distanceKm: number | null; durationSeconds: number | null; hasRoute?: boolean };
type StepDay = { date: string; steps: number };
type StepHistory = { entries: StepDay[] };
type Range = "Today" | RunPeriod;
type Bucket = { key: string; label: string; km: number };
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];

const formatDuration = (seconds: number) => seconds >= 3600
  ? `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}m`
  : clockText(seconds);
const formatDate = (day: string, locale: string, year = false) => new Date(day + "T12:00:00Z")
  .toLocaleDateString(locale, { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="min-w-0 bg-surface p-3.5">
    <p className="text-xs text-muted">{label}</p>
    <strong className="mt-1.5 block text-2xl tracking-tight tabular-nums">{value}</strong>
    {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
  </div>;
}

function distanceBuckets(walks: WalkEntry[], range: RunPeriod, until: string, locale: string): Bucket[] {
  if (range === "1M") {
    const days = monthDays(until);
    const buckets: Bucket[] = [];
    for (let first = days[0]; first <= days.at(-1)!;) {
      const weekday = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
      const last = shiftDay(first, Math.min(6 - weekday, Number(days.at(-1)!.slice(-2)) - Number(first.slice(-2))));
      buckets.push({ key: first, label: `${formatDate(first, locale)}–${Number(last.slice(-2))}`,
        km: walks.filter(walk => localDateKey(walk.date) >= first && localDateKey(walk.date) <= last)
          .reduce((sum, walk) => sum + Number(walk.distanceKm ?? 0), 0) });
      first = shiftDay(last, 1);
    }
    return buckets;
  }
  const first = range === "6M" ? shiftMonth(until, -5).slice(0, 7) : range === "1Y" ? until.slice(0, 4) + "-01" :
    walks.map(walk => localDateKey(walk.date).slice(0, 7)).sort()[0] ?? until.slice(0, 7);
  const buckets: Bucket[] = [];
  for (let month = first; month <= until.slice(0, 7) && buckets.length < 1200; month = shiftMonth(month + "-01", 1).slice(0, 7)) {
    buckets.push({ key: month,
      label: new Date(month + "-01T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" }),
      km: walks.filter(walk => localDateKey(walk.date).slice(0, 7) === month)
        .reduce((sum, walk) => sum + Number(walk.distanceKm ?? 0), 0) });
  }
  return buckets;
}

export function DistanceChart({ walks, range, until, activity = "walk" }: { walks: WalkEntry[]; range: RunPeriod; until: string; activity?: "walk" | "ride" | "skate" | "hike" | "row" }) {
  const { t, locale } = useLanguage();
  const buckets = distanceBuckets(walks, range, until, locale);
  const [selected, setSelected] = useState<number | null>(null);
  const latest = buckets.reduce((index, bucket, current) => bucket.km > 0 ? current : index, 0);
  const active = selected == null ? latest : Math.min(selected, buckets.length - 1);
  const max = Math.max(1, ...buckets.map(bucket => bucket.km));
  const average = buckets.reduce((sum, bucket) => sum + bucket.km, 0) / Math.max(1, buckets.length);
  const width = Math.max(360, buckets.length * 23), height = 195, left = 30, right = 8, top = 15, bottom = 27;
  const chartWidth = width - left - right, chartHeight = height - top - bottom;
  const x = (index: number) => left + chartWidth * (index + .5) / buckets.length;
  const y = (value: number) => top + (1 - value / (max * 1.15)) * chartHeight;
  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * width;
    setSelected(Math.max(0, Math.min(buckets.length - 1, Math.floor((px - left) / chartWidth * buckets.length))));
  };
  return <section className="min-w-0 bg-surface p-3.5">
    <div className="flex items-center justify-between"><h2 className="font-semibold">{t("Distance over time")}</h2><span className="text-xs text-muted">km</span></div>
    {walks.length > 0 && <p className="mt-1 text-xs text-muted">{t("Dashed line")}: {t("Average")} {average.toLocaleString(locale, { maximumFractionDigits: 1 })} km</p>}
    {walks.length ? <div className="relative mt-3 overflow-x-auto">
      <div className="relative" style={{ minWidth: width }}>
        <div className="absolute right-0 top-0 z-10 bg-action px-2 py-1 text-xs text-on-bright" aria-live="polite">
          <strong className="block">{buckets[active].km.toLocaleString(locale, { maximumFractionDigits: 1 })} km</strong>{buckets[active].label}
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img" aria-label={t(`${{ walk: "Walking", ride: "Cycling", skate: "Skating", hike: "Hiking", row: "Rowing" }[activity]} distance over time`)}
          onPointerDown={choose} onPointerMove={choose}>
          {[0, 1, 2, 3].map(index => {
            const value = max * index / 3, py = y(value);
            return <g key={index}><line x1={left} x2={width - right} y1={py} y2={py} stroke="var(--line)" />
              <text x={left - 5} y={py + 3} textAnchor="end" fontSize="9" fill="var(--subtle)">{Math.round(value)}</text></g>;
          })}
          {average > 0 && <line x1={left} x2={width - right} y1={y(average)} y2={y(average)} stroke="#39d679" strokeDasharray="5 3" strokeWidth="1.5" />}
          {buckets.map((bucket, index) => <g key={bucket.key}>
            <rect x={x(index) - Math.max(2, chartWidth / buckets.length * .32)} y={y(bucket.km)}
              width={Math.max(4, chartWidth / buckets.length * .64)} height={Math.max(1, height - bottom - y(bucket.km))}
              fill={index === active ? "var(--accent)" : "var(--action)"} />
            {(buckets.length <= 12 || index === 0 || index === buckets.length - 1 || index % Math.ceil(buckets.length / 7) === 0) &&
              <text x={x(index)} y={height - 8} textAnchor="middle" fontSize="9" fill="var(--subtle)">
                {range === "1M" ? index === 0 ? bucket.label : bucket.label.replace(/^\w+ /, "") :
                  range === "All time" && (index === 0 || bucket.key.endsWith("-01")) ? `${bucket.label.slice(0, 3)} ${bucket.key.slice(2, 4)}` : bucket.label.slice(0, 3)}
              </text>}
          </g>)}
        </svg>
        <input type="range" className="sr-only focus:not-sr-only w-full" min={0} max={buckets.length - 1} value={active}
          onChange={event => setSelected(Number(event.target.value))} aria-label={t(`Explore ${activity} distance`)} />
      </div>
    </div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{t(`No ${{ walk: "walking", ride: "cycling", skate: "skating", hike: "hiking", row: "rowing" }[activity]} distance in this period.`)}</p>}
  </section>;
}

function exportWalks(walks: WalkEntry[], steps: StepDay[], from: string, until: string) {
  const rows = [
    ["Walking summary", from === "0000-01-01" ? "All time" : from, until],
    ["Walks", String(walks.length)],
    ["Walking distance (km)", walks.reduce((sum, walk) => sum + Number(walk.distanceKm ?? 0), 0).toFixed(2)],
    ["Walking time (s)", String(walks.reduce((sum, walk) => sum + Number(walk.durationSeconds ?? 0), 0))],
    ["Daily steps (all activity)", String(steps.reduce((sum, day) => sum + day.steps, 0))],
    [], ["WALKS"], ["Date", "Distance (km)", "Duration (s)", "Pace (s/km)"],
    ...walks.map(walk => [localDateKey(walk.date), String(walk.distanceKm ?? ""), String(walk.durationSeconds ?? ""),
      walk.distanceKm && walk.durationSeconds ? (walk.durationSeconds / walk.distanceKm).toFixed(2) : ""]),
    [], ["DAILY STEPS (ALL ACTIVITY)"], ["Date", "Steps"],
    ...steps.filter(day => day.steps > 0).map(day => [day.date, String(day.steps)]),
  ];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `laurdo-walks-${from === "0000-01-01" ? "all" : from}-to-${until}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function WalkInsights({ entries, until }: { entries: WalkEntry[]; until: string }) {
  const { api } = useApi();
  const { t, locale } = useLanguage();
  const today = useToday();
  const revision = useDataRevision();
  const [range, setRange] = useState<Range>("Today");
  const [stepState, setStepState] = useState<{ date: string; entries: StepDay[]; error: boolean } | null>(null);
  const [routeState, setRouteState] = useState<{ id: string; points: RoutePoint[] | null; error: boolean } | null>(null);
  const from = range === "Today" ? until : runPeriodStart(until, range);
  const walks = useMemo(() => entries.filter(walk => localDateKey(walk.date) >= from && localDateKey(walk.date) <= until)
    .sort((a, b) => b.date.localeCompare(a.date)), [entries, from, until]);
  const steps = stepState?.date === until ? stepState.entries.filter(day => day.date >= from && day.date <= until) : [];
  const dailySteps = steps.reduce((sum, day) => sum + day.steps, 0);
  const activeStepDays = steps.filter(day => day.steps > 0).length;
  const stepChartPoints = (() => {
    if (range === "1M") return steps.map(day => ({ date: day.date, label: formatDate(day.date, locale), value: day.steps }));
    const totals = new Map<string, number>();
    for (const entry of steps) { const month = entry.date.slice(0, 7); totals.set(month, (totals.get(month) ?? 0) + entry.steps); }
    return [...totals].map(([month, value]) => ({ date: month + "-01", label: new Date(month + "-01T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" }), value }));
  })();
  const distance = walks.reduce((sum, walk) => sum + Number(walk.distanceKm ?? 0), 0);
  const seconds = walks.reduce((sum, walk) => sum + Number(walk.durationSeconds ?? 0), 0);
  const pacedSeconds = walks.filter(walk => Number(walk.distanceKm ?? 0) > 0)
    .reduce((sum, walk) => sum + Number(walk.durationSeconds ?? 0), 0);
  const latestRoute = range === "Today" ? walks.find(walk => walk.hasRoute) : undefined;
  const metrics = useRunPeriodMetrics(range === "Today" ? [] : walks.filter(walk => walk.hasRoute).map(walk => walk.id));
  useEffect(() => {
    const controller = new AbortController();
    api.request<{ data: StepHistory }>(`/reports/steps/history?range=ALL&date=${encodeURIComponent(until)}`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setStepState({ date: until, entries: result.data.entries, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setStepState({ date: until, entries: [], error: true }); });
    return () => controller.abort();
  }, [api, until, revision]);
  useEffect(() => {
    if (!latestRoute) return;
    const controller = new AbortController();
    api.request<{ data: { routePoints: RoutePoint[] | null } }>(`/runs/${latestRoute.id}/route`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: result.data.routePoints, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: null, error: true }); });
    return () => controller.abort();
  }, [api, latestRoute?.id]);
  const route = latestRoute && routeState?.id === latestRoute.id ? routeState : null;
  const splits = useMemo(() => runSplits(route?.points ?? []), [route]);
  const fastest = splits.length ? Math.min(...splits.map(split => split.pace)) : null;
  const slowest = splits.length ? Math.max(...splits.map(split => split.pace)) : null;
  const longest = [...walks].sort((a, b) => Number(b.distanceKm ?? 0) - Number(a.distanceKm ?? 0))[0];
  const mostSteps = [...steps].sort((a, b) => b.steps - a.steps)[0];
  const fastestKm = [
    ...metrics.rows.flatMap(metric => metric.efforts.filter(effort => effort.distanceKm === 1)
      .map(effort => ({ seconds: effort.seconds, walk: walks.find(walk => walk.id === metric.id) }))),
    ...walks.filter(walk => !walk.hasRoute && Math.abs(Number(walk.distanceKm ?? 0) - 1) < .005 && Number(walk.durationSeconds ?? 0) > 0)
      .map(walk => ({ seconds: Number(walk.durationSeconds), walk })),
  ].sort((a, b) => a.seconds - b.seconds)[0];
  const formatKm = (km: number) => `${km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 2 : 1 })} km`;
  return <div className="grid min-w-0 gap-3">
    <div>
      <h2 id="walking-summary-period" className="mb-1.5 text-xs font-semibold text-muted">{t("Walking summary period")}</h2>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="walking-summary-period">
        {ranges.map(item => <button type="button" key={item} aria-pressed={range === item} onClick={() => setRange(item)}
          className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Daily steps")} value={stepState?.date === until && !stepState.error ? dailySteps.toLocaleString(locale) : "—"}
        detail={stepState?.error ? t("Steps unavailable") : range === "Today" ? t("All activity today") : t("All activity in this period")} />
      <Metric label={t("Distance")} value={formatKm(distance)} />
      <Metric label={t("Time")} value={formatDuration(seconds)} />
      <Metric label={t("Pace")} value={distance && pacedSeconds ? `${paceText(pacedSeconds, distance)} /km` : "— /km"} />
    </div>
    {range === "Today" ? <DailyMovementSummary date={until} /> : <section className="min-w-0 bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{t("Steps")}</h2><span className="text-xs text-muted">{t("All daily movement")}</span></div>
      {stepState?.date !== until ? <p className="mt-3 text-sm text-muted">{t("Loading steps…")}</p> : stepState.error ? <p className="mt-3 text-sm text-muted">{t("Steps unavailable")}</p> : <>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div className="bg-canvas p-2.5"><p className="text-xs text-muted">{t("Period total")}</p><strong className="mt-1 block tabular-nums">{dailySteps.toLocaleString(locale)}</strong></div><div className="bg-canvas p-2.5"><p className="text-xs text-muted">{t("Daily average")}</p><strong className="mt-1 block tabular-nums">{Math.round(dailySteps / Math.max(1, steps.length)).toLocaleString(locale)}</strong></div><div className="bg-canvas p-2.5"><p className="text-xs text-muted">{t("Active days")}</p><strong className="mt-1 block tabular-nums">{activeStepDays}</strong></div></div>
        {activeStepDays ? <div className="mt-4"><BarChart label={t("Step history")} unit={t("steps")} points={stepChartPoints} height={205} /></div> : <p className="mt-3 bg-canvas p-3 text-sm text-muted">{t("No steps recorded in this period.")}</p>}
      </>}
    </section>}
    {range === "Today" ? <>
      {!walks.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
        <div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type="WALK" size={23} /></div>
        <h2 className="font-semibold">{t(until === today ? "No walk today" : "No walks on this date")}</h2>
        <p className="text-sm text-muted">{t("Your route and splits will show here after a walk.")}</p>
        <Link to="/walk-tracker" state={{ returnTo: "/insights/walk" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t("Start a walk")}</Link>
      </section>}
      <section className="min-w-0 bg-surface">
        <div className="flex items-center justify-between p-3.5"><h2 className="font-semibold">{t("Route")}</h2>
          {latestRoute && <span className="text-xs text-accent">{t("Outdoor")}</span>}</div>
        {route?.points?.length ? <Suspense fallback={<p className="p-3.5 text-sm text-muted">{t("Loading map…")}</p>}>
          <RunRoutePreview points={route.points} /></Suspense>
          : <p className="bg-canvas p-3.5 text-sm text-muted">{latestRoute && !route ? t("Loading route…") :
            route?.error ? t("Couldn’t load the GPS route.") : t("No GPS route for this walk.")}</p>}
      </section>
      <section className="min-w-0 bg-surface p-3.5">
        <div className="flex items-center justify-between"><h2 className="font-semibold">{t("Splits")}</h2><span className="text-xs text-muted">min/km</span></div>
        {splits.length ? <div className="mt-3 grid gap-2">{splits.map((split, index) => <div key={index}
          className="grid grid-cols-[35px_minmax(0,1fr)_45px] items-center gap-2 text-sm tabular-nums">
          <span>{split.distanceKm >= .995 ? index + 1 : Number(split.distanceKm.toFixed(2))}</span>
          <div className="h-4 bg-soft"><div className={`h-full ${split.pace === fastest ? "bg-accent" : "bg-action"}`}
            style={{ width: `${slowest === fastest ? 100 : 40 + 60 * ((slowest ?? 0) - split.pace) / ((slowest ?? 0) - (fastest ?? 0))}%` }} /></div>
          <strong className={split.pace === fastest ? "text-accent" : ""}>{clockText(Math.round(split.pace))}</strong>
        </div>)}</div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{latestRoute && !route ? t("Loading GPS splits…") : t("No GPS splits for this walk.")}</p>}
      </section>
    </> : <>
      {!walks.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
        <h2 className="font-semibold">{t("No walks in this period")}</h2>
        <p className="text-sm text-muted">{t("Your distance and walking habits will show here after a walk.")}</p>
        <Link to="/walk-tracker" state={{ returnTo: "/insights/walk" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t("Start a walk")}</Link>
      </section>}
      <DistanceChart walks={walks} range={range} until={until} />
      <section className="min-w-0 bg-surface p-3.5">
        <h2 className="font-semibold">{t("Best efforts")}</h2>
        <table className="mt-3 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted"><tr><th className="pb-2 text-left font-normal">{t("Record")}</th><th className="pb-2 text-center font-normal">{t("Result")}</th><th className="pb-2 text-right font-normal">{t("Date")}</th></tr></thead>
          <tbody className="divide-y divide-line">
            <tr><th className="py-2.5 text-left font-semibold">{t("Longest walk")}</th><td className="text-center font-semibold">{longest?.distanceKm ? formatKm(Number(longest.distanceKm)) : "—"}</td><td className="text-right text-xs text-muted">{longest?.distanceKm ? formatDate(localDateKey(longest.date), locale, range === "All time") : "—"}</td></tr>
            <tr><th className="py-2.5 text-left font-semibold">{t("Most daily steps")}</th><td className="text-center font-semibold">{mostSteps?.steps ? mostSteps.steps.toLocaleString(locale) : "—"}</td><td className="text-right text-xs text-muted">{mostSteps?.steps ? formatDate(mostSteps.date, locale, range === "All time") : "—"}</td></tr>
            <tr><th className="py-2.5 text-left font-semibold">{t("Fastest 1 km")}</th><td className="text-center font-semibold">{fastestKm ? clockText(Math.round(fastestKm.seconds)) : "—"}</td><td className="text-right text-xs text-muted">{fastestKm?.walk ? formatDate(localDateKey(fastestKm.walk.date), locale, range === "All time") : "—"}</td></tr>
          </tbody>
        </table>
      </section>
    </>}
    <InsightHabitTracker dates={entries.map(entry => localDateKey(entry.date))} until={until} range={range} />
    <button type="button" disabled={!walks.length && !dailySteps} onClick={() => exportWalks(walks, steps, from, until)}
      className="inline-flex min-h-11 items-center justify-center gap-2 font-semibold enabled:bg-action enabled:text-on-bright disabled:bg-soft disabled:text-muted">
      <Download size={17} />{t("Export report")}
    </button>
  </div>;
}
