import { InsightHabitTracker } from "./InsightHabitTracker";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { Link } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { localDateKey } from "../../lib/dates";
import { useToday } from "../../lib/date-context";
import { clockText, paceText } from "../run-tracker/gps-utils";
import type { RoutePoint } from "../run-tracker/types";
import type { RunEntry } from "../run-tracker/running-week";
import { predictedSeconds, runElevationSeries, runPaceSeries, runSplits, type RunChartPoint, type RunSplit } from "./run-today-data";
import { estimatedPeriodGoal, runPeriodStart, type RunPeriod } from "./run-today-data";
import { RunPeriodCharts } from "./RunPeriodCharts";
import { useRunPeriodMetrics, type RunInsightMetrics } from "./use-run-period-metrics";

const RunRoutePreview = lazy(() => import("../run-tracker/RunRoutePreview").then(m => ({ default: m.RunRoutePreview })));
type Entry = RunEntry & { elevationM?: number | null };
type RouteDetails = { routePoints: RoutePoint[] | null; elapsedSeconds?: number | null; activeMs?: number | null; elevationM?: number | null };
type Range = "Today" | "1M" | "6M" | "1Y" | "All time";
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];
const predictionDistances = [
  ["100 m", .1], ["400 m", .4], ["1 km", 1], ["1 mile", 1.609344], ["2 mile", 3.218688],
  ["5 km", 5], ["10 km", 10], ["21.1 km", 21.0975], ["42.2 km", 42.195],
] as const;

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="min-w-0 bg-surface p-3.5">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
    {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
  </div>;
}

function EmptyRunInsights({ date }: { date: string }) {
  const { t } = useLanguage();
  const today = useToday();
  return <div className="grid min-w-0 gap-3">
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Distance")} value="0 km" detail={t("No distance recorded")} />
      <Metric label={t("Moving time")} value="0:00" detail={t("0 runs")} />
      <Metric label={t("Average pace")} value="— /km" detail={t("No splits yet")} />
      <Metric label={t("Elevation gain")} value="— m" detail={t("No data")} />
    </div>
    <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
      <div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type="RUN" size={23} /></div>
      <h2 className="font-semibold">{t(date === today ? "No run today" : "No runs on this date")}</h2>
      <p className="text-sm text-muted">{t("Your route, pace and elevation will show here after a run.")}</p>
      <Link to="/run-tracker" state={{ returnTo: "/insights/runs" }}
        className="flex min-h-11 w-full items-center justify-center bg-action px-4 text-sm font-semibold text-on-bright">{t("Start a run")}</Link>
    </section>
    {[
      ["Route", "No route yet."],
      ["Splits", "Your time for each kilometre will show here."],
      ["Pace", "No pace data yet"],
      ["Elevation", "No elevation data yet"],
      ["Performance prediction", "Finish one run to see your predicted times."],
    ].map(([title, message]) => <section key={title} className="min-w-0 bg-surface p-3.5">
      <h2 className="mb-3 font-semibold">{t(title)}</h2>
      {title === "Pace" || title === "Elevation"
        ? <div className="relative grid h-40 place-items-center" aria-label={t(message)}>
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-around">
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="border-t border-line" />)}
          </div>
          <p className="relative bg-canvas px-3 py-2 text-sm text-muted">{t(message)}</p>
        </div>
        : <p className="bg-canvas p-3.5 text-sm text-muted">{t(message)}</p>}
    </section>)}
    <button type="button" disabled className="inline-flex min-h-11 items-center justify-center gap-2 bg-soft font-semibold text-muted opacity-60">
      <Download size={17} />{t("Export report")}
    </button>
  </div>;
}

function DataChart({ points, kind, average }: { points: RunChartPoint[]; kind: "pace" | "elevation"; average?: number }) {
  const { t } = useLanguage();
  const [chosen, setChosen] = useState<number | null>(null);
  const selected = chosen == null ? points.length - 1 : Math.min(chosen, points.length - 1);
  if (!points.length) return <p className="py-4 text-sm text-muted">{t(kind === "pace" ? "No pace samples recorded." : "No elevation samples recorded.")}</p>;
  const width = 360, height = 195, left = 42, right = 10, top = 14, bottom = 29;
  const plotW = width - left - right, plotH = height - top - bottom;
  const maxKm = Math.max(.01, ...points.map(p => p.km));
  const values = points.map(p => p.value);
  if (kind === "pace" && average != null && Number.isFinite(average)) values.push(average);
  const min = Math.min(...values), max = Math.max(...values);
  const padding = Math.max(kind === "pace" ? 5 : 2, (max - min) * .1);
  const lo = Math.max(kind === "pace" ? 0 : -Infinity, min - padding), hi = max + padding;
  const x = (km: number) => left + km / maxKm * plotW;
  const y = (value: number) => top + (kind === "pace" ? (value - lo) : (hi - value)) / (hi - lo) * plotH;
  const label = (value: number) => kind === "pace" ? clockText(Math.round(value)) : Math.round(value) + " m";
  const groups: RunChartPoint[][] = [];
  for (const p of points) {
    if (!groups.length || groups.at(-1)![0].segment !== p.segment) groups.push([]);
    groups.at(-1)!.push(p);
  }
  const current = points[selected];
  return <div>
    <div className="mb-2 flex justify-end">
      <div className="bg-action px-2.5 py-1.5 text-xs text-on-bright">
        <strong className="block text-sm">{label(current.value)}{kind === "pace" ? " /km" : ""}</strong>
        {current.km.toFixed(2)} km
      </div>
    </div>
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img"
      aria-label={t(kind === "pace" ? "Pace by distance" : "Elevation by distance")}
      onPointerMove={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        const km = Math.max(0, Math.min(maxKm, ((event.clientX - rect.left) / rect.width * width - left) / plotW * maxKm));
        let nearest = 0;
        for (let i = 1; i < points.length; i++) if (Math.abs(points[i].km - km) < Math.abs(points[nearest].km - km)) nearest = i;
        setChosen(nearest);
      }}>
      {Array.from({ length: 5 }, (_, i) => {
        const v = lo + (hi - lo) * i / 4, py = y(v);
        return <g key={i}><line x1={left} x2={width - right} y1={py} y2={py} stroke="var(--line)" />
          <text x={left - 5} y={py + 3} textAnchor="end" fill="var(--subtle)" fontSize="9">{label(v)}</text></g>;
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const km = maxKm * i / 5, px = x(km);
        return <g key={i}><line x1={px} x2={px} y1={top} y2={height - bottom} stroke="var(--line)" opacity=".55" />
          <text x={px} y={height - 9} textAnchor="middle" fill="var(--subtle)" fontSize="10">{Number(km.toFixed(1))}</text></g>;
      })}
      {groups.map((group, i) => {
        const line = group.map((p, j) => `${j ? "L" : "M"}${x(p.km)},${y(p.value)}`).join(" ");
        const base = height - bottom;
        return <g key={i}>
          <path d={`${line} L${x(group.at(-1)!.km)},${base} L${x(group[0].km)},${base} Z`} fill="var(--action)" opacity=".42" />
          <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        </g>;
      })}
      {kind === "pace" && average != null && average >= lo && average <= hi &&
        <line x1={left} x2={width - right} y1={y(average)} y2={y(average)} stroke="#39d679" strokeWidth="1.5" strokeDasharray="4 3" />}
      <line x1={x(current.km)} x2={x(current.km)} y1={top} y2={height - bottom} stroke="var(--fg)" />
      <circle cx={x(current.km)} cy={y(current.value)} r="4" fill="white" stroke="var(--canvas)" strokeWidth="2" />
    </svg>
    <input type="range" min={0} max={points.length - 1} value={selected} onChange={e => setChosen(Number(e.target.value))}
      aria-label={t(kind === "pace" ? "Explore pace samples" : "Explore elevation samples")} className="sr-only focus:not-sr-only w-full" />
  </div>;
}

function Rows({ rows }: { rows: [string, string][] }) {
  return <dl className="mt-3 divide-y divide-line border-t border-line text-sm">
    {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2.5">
      <dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd>
    </div>)}
  </dl>;
}

function EmptyTrend({ title, message }: { title: string; message: string }) {
  return <section className="min-w-0 bg-surface p-3.5">
    <h2 className="font-semibold">{title}</h2>
    <div className="relative mt-3 grid h-36 place-items-center">
      <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-around">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="border-t border-line" />)}
      </div>
      <p className="relative bg-canvas px-3 py-2 text-sm text-muted">{message}</p>
    </div>
  </section>;
}

function periodExport(runs: Entry[], from: string, until: string, metrics: RunInsightMetrics[]) {
  const distance = runs.reduce((sum, run) => sum + Number(run.distanceKm), 0);
  const seconds = runs.reduce((sum, run) => sum + run.durationSeconds, 0);
  const rows = [
    ["Run summary", from === "0000-01-01" ? "All time" : from, until],
    ["Runs", String(runs.length)], ["Distance (km)", distance.toFixed(2)], ["Moving time (s)", String(seconds)],
    [], ["Date", "Distance (km)", "Moving time (s)", "Average pace (s/km)", "Elevation gain (m)"],
    ...runs.map(run => [localDateKey(run.ranAt), String(run.distanceKm), String(run.durationSeconds),
      run.distanceKm > 0 ? (run.durationSeconds / run.distanceKm).toFixed(2) : "",
      run.elevationM == null ? "" : String(run.elevationM)]),
    [], ["Recorded GPS split", "Average time (s)", "Samples"],
    ...[1, 2, 3, 4, 5].map(km => {
      const times = metrics.flatMap(metric => metric.splits.filter(split => split.km === km).map(split => split.seconds));
      return [String(km), times.length ? (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2) : "", String(times.length)];
    }),
    [], ["Best effort (km)", "Moving time (s)", "Run date"],
    ...[.4, 1, 1.609344, 3.218688, 5, 10].map(km => {
      const best = metrics.flatMap(metric => metric.efforts.filter(effort => Math.abs(effort.distanceKm - km) < .0001)
        .map(effort => ({ ...effort, run: runs.find(run => run.id === metric.id) })))
        .sort((a, b) => a.seconds - b.seconds)[0];
      return [String(km), best ? best.seconds.toFixed(2) : "", best?.run ? localDateKey(best.run.ranAt) : ""];
    }),
  ];
  const csv = rows.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `laurdo-runs-${from === "0000-01-01" ? "all" : from}-to-${until}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PeriodInsights({ runs, range, until, from, goal, weeklyGoal, onSelect }: {
  runs: Entry[]; range: RunPeriod; until: string; from: string; goal?: number; weeklyGoal?: number; onSelect: (id: string) => void;
}) {
  const { t, locale } = useLanguage();
  const distance = runs.reduce((sum, run) => sum + Number(run.distanceKm), 0);
  const seconds = runs.reduce((sum, run) => sum + run.durationSeconds, 0);
  const gains = runs.flatMap(run => run.elevationM == null ? [] : [run.elevationM]);
  const gain = gains.reduce((sum, value) => sum + value, 0);
  const month = new Date(until.slice(0, 7) + "-01T12:00:00Z").toLocaleDateString(locale, { month: "long", timeZone: "UTC" });
  const periodLabel = range === "1M" ? t("in") + " " + month : range === "6M" ? t("in the last 6 months") :
    range === "1Y" ? t("in") + " " + until.slice(0, 4) : t("yet");
  const heading = range === "1M" ? t("No runs this month") : range === "6M" ? t("No runs in 6 months") :
    range === "1Y" ? t("No runs this year") : t("No runs yet");
  const description = range === "1M" ? t("Start a run to fill in your monthly report.") : range === "All time" ?
    t("Record your first run to start your history.") : t("Your distance, pace and habits will show here.");
  const duration = seconds >= 3600 ? Math.floor(seconds / 3600) + "h " + Math.floor(seconds % 3600 / 60) + "m" : Math.floor(seconds / 60) + "m";
  const n = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const metrics = useRunPeriodMetrics(runs.filter(run => run.hasRoute).map(run => run.id));
  const splits = [1, 2, 3, 4, 5].map(km => {
    const times = metrics.rows.flatMap(row => row.splits.filter(split => split.km === km).map(split => split.seconds));
    return { km, seconds: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null };
  });
  const splitTimes = splits.flatMap(split => split.seconds == null ? [] : [split.seconds]);
  const fastestSplit = splitTimes.length ? Math.min(...splitTimes) : null;
  const slowestSplit = splitTimes.length ? Math.max(...splitTimes) : null;
  const bestEfforts = [0.4, 1, 1.609344, 3.218688, 5, 10].map(km => {
    const candidates = metrics.rows.flatMap(row => row.efforts.filter(effort => Math.abs(effort.distanceKm - km) < .0001)
      .map(effort => ({ seconds: effort.seconds, run: runs.find(run => run.id === row.id) })));
    for (const run of runs) if (Math.abs(run.distanceKm - km) < .005)
      candidates.push({ seconds: run.durationSeconds, run });
    return { km, best: candidates.sort((a, b) => a.seconds - b.seconds)[0] };
  });
  const prediction = bestEfforts.find(item => item.km === 5)?.best ??
    bestEfforts.find(item => item.km === 1)?.best ??
    [...runs].filter(run => run.distanceKm > 0 && run.durationSeconds > 0)
      .sort((a, b) => a.durationSeconds / a.distanceKm - b.durationSeconds / b.distanceKm)
      .map(run => ({ seconds: run.durationSeconds, run }))[0];
  const predictionDistance = prediction ? bestEfforts.find(item => item.best === prediction)?.km ?? prediction.run?.distanceKm : undefined;
  return <div className="grid min-w-0 gap-3">
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Distance")} value={n(distance) + " km"} detail={goal ? n(distance / goal * 100) + "% " + t("of estimated goal") + " · " + n(goal) + " km" :
        range === "All time" && runs.length ? t("Since") + " " + new Date(from + "T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" }) : t(runs.length ? "Recorded distance" : "No runs yet")} />
      <Metric label={t("Runs")} value={String(runs.length)} detail={gains.length || !runs.length ? n(gain) + " m " + t("climbed") : t("Elevation unavailable")} />
      <Metric label={t("Moving time")} value={duration} detail={runs.length ? clockText(Math.round(seconds / runs.length)) + " " + t("per run") : "— " + t("per run")} />
      <Metric label={t("Average pace")} value={paceText(seconds, distance) + " /km"} detail={t("All runs")} />
    </div>
    {!runs.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
      <div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type="RUN" size={23} /></div>
      <h2 className="font-semibold">{heading}</h2><p className="text-sm text-muted">{description}</p>
      <Link to="/run-tracker" state={{ returnTo: "/insights/runs" }} className="flex min-h-11 w-full items-center justify-center bg-action text-sm font-semibold text-on-bright">{t("Start a run")}</Link>
    </section>}
    {runs.length ? <RunPeriodCharts runs={runs} range={range} until={until} goal={goal} weeklyGoal={weeklyGoal} /> : <>
      <EmptyTrend title={t("Distance over time")} message={t("No distance") + " " + periodLabel} />
      <EmptyTrend title={t("Pace over time")} message={t("No pace data") + " " + periodLabel} />
    </>}
    <section className="bg-surface p-3.5">
      <div className="flex justify-between gap-2"><h2 className="font-semibold">{t("Average split duration")}</h2><span className="text-xs text-muted">min/km</span></div>
      {fastestSplit != null && <p className="mt-1 text-xs text-muted">{t("Average")} {paceText(seconds, distance)} /km · {t("fastest")}: km {splits.find(split => split.seconds === fastestSplit)?.km}</p>}
      {splitTimes.length ? <>
        <div className="mt-3 grid gap-2">{splits.map(split => <div key={split.km} className="grid grid-cols-[35px_minmax(0,1fr)_43px] items-center gap-2 text-sm tabular-nums">
          <span>km {split.km}</span><div className="h-4 bg-soft"><div className={`h-full ${split.seconds === fastestSplit ? "bg-accent" : "bg-action"}`}
            style={{ width: `${split.seconds == null ? 0 : slowestSplit === fastestSplit ? 100 : 40 + 60 * ((slowestSplit ?? 0) - split.seconds) / ((slowestSplit ?? 0) - (fastestSplit ?? 0))}%` }} /></div>
          <strong className={split.seconds === fastestSplit ? "text-accent" : ""}>{split.seconds == null ? "—" : clockText(Math.round(split.seconds))}</strong>
        </div>)}</div>
        <Rows rows={[[t("Best 400 m"), bestEfforts[0].best ? clockText(Math.round(bestEfforts[0].best.seconds)) : "—"],
          [t("Overall 1 km pace"), paceText(seconds, distance)], [t("Best 1 mile"), bestEfforts[2].best ? clockText(Math.round(bestEfforts[2].best.seconds)) : "—"]]} />
      </> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{metrics.loading ? t("Loading GPS splits…") : metrics.error ? t("Couldn’t load GPS splits.") : t("No GPS splits") + " " + periodLabel + "."}</p>}
    </section>
    <section className="bg-surface p-3.5">
      <div className="flex justify-between gap-2"><h2 className="font-semibold">{t("Best efforts")}</h2><span className="text-xs text-muted">{t("Fastest")}</span></div>
      {bestEfforts.some(item => item.best) ? <table className="mt-3 w-full text-sm tabular-nums">
        <thead className="text-xs text-muted"><tr><th className="pb-2 text-left font-normal">{t("Distance")}</th><th className="pb-2 text-center font-normal">{t("Time")}</th><th className="pb-2 text-right font-normal">{t("Date")}</th></tr></thead>
        <tbody className="divide-y divide-line">{bestEfforts.map(({ km, best }) => <tr key={km}>
          <th className="py-2.5 text-left font-semibold">{km === .4 ? "400 m" : km === 1.609344 ? "1 mile" : km === 3.218688 ? "2 mile" : km + " km"}</th>
          <td className="text-center font-semibold">{best ? clockText(Math.round(best.seconds)) : "—"}</td>
          <td className="text-right text-xs text-muted">{best?.run ? localDateKey(best.run.ranAt) : "—"}</td>
        </tr>)}</tbody>
      </table> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{metrics.loading ? t("Loading best efforts…") : t("Your fastest 400 m, 1 km, 1 mile and more will show here.")}</p>}
    </section>
    <section className="bg-surface p-3.5">
      <h2 className="font-semibold">{t("Performance prediction")}</h2>
      {prediction && predictionDistance ? <>
        <p className="mt-1 text-xs text-muted">{t("Estimated from")} {predictionDistance === 5 ? t("your fastest 5 km") : t("your best recorded run")} · {t("Riegel formula")}</p>
        <table className="mt-3 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted"><tr><th className="pb-2 text-left font-normal">{t("Distance")}</th><th className="pb-2 text-center font-normal">{t("Predicted time")}</th><th className="pb-2 text-right font-normal">{t("Pace")}</th></tr></thead>
          <tbody className="divide-y divide-line">{predictionDistances.map(([label, km]) => {
            const time = predictedSeconds(predictionDistance, prediction.seconds, km);
            return <tr key={label}><th className="py-2.5 text-left font-semibold">{label}</th>
              <td className="text-center font-semibold">{time == null ? "—" : clockText(Math.round(time))}</td>
              <td className="text-right text-xs text-muted">{time == null ? "—" : paceText(time, km) + " /km"}</td>
            </tr>;
          })}</tbody>
        </table>
      </> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{t("Finish one run to see your predicted times.")}</p>}
    </section>
    {runs.length > 0 && <details className="bg-surface p-3.5">
      <summary className="cursor-pointer font-semibold">{t("Runs in this period")} · {runs.length}</summary>
      <ul className="mt-2 divide-y divide-line">{runs.map(run => <li key={run.id}>
        <button type="button" onClick={() => onSelect(run.id)} className="flex min-h-11 w-full justify-between gap-2 py-2 text-sm">
          <span>{localDateKey(run.ranAt)}</span><strong>{n(run.distanceKm)} km</strong>
        </button>
      </li>)}</ul>
    </details>}
    <button type="button" disabled={!runs.length || metrics.loading} onClick={() => periodExport(runs, from, until, metrics.rows)}
      className="inline-flex min-h-11 items-center justify-center gap-2 font-semibold disabled:bg-soft disabled:text-muted disabled:opacity-60 enabled:bg-action enabled:text-on-bright">
      <Download size={17} />{t("Export report")}
    </button>
  </div>;
}

function exportRun(run: Entry, splits: RunSplit[]) {
  const rows = [
    ["Date", "Distance (km)", "Moving time (s)", "Average pace (s/km)", "Elevation gain (m)"],
    [localDateKey(run.ranAt), String(run.distanceKm), String(run.durationSeconds),
      run.distanceKm > 0 ? (run.durationSeconds / run.distanceKm).toFixed(2) : "", run.elevationM == null ? "" : String(run.elevationM)],
    [],
    ["Split distance (km)", "Time (s)", "Pace (s/km)"],
    ...splits.map(s => [s.distanceKm.toFixed(3), s.seconds.toFixed(2), s.pace.toFixed(2)]),
  ];
  const csv = rows.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `laurdo-run-${localDateKey(run.ranAt)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RunDetail({ run }: { run: Entry }) {
  const { api } = useApi();
  const { t } = useLanguage();
  const [route, setRoute] = useState<RouteDetails | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!run.hasRoute) return;
    const controller = new AbortController();
    api.request<{ data: RouteDetails }>(`/runs/${run.id}/route`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setRoute(result.data); })
      .catch(() => { if (!controller.signal.aborted) setError("Couldn’t load the GPS route."); });
    return () => controller.abort();
  }, [api, run.id, run.hasRoute]);
  const points = useMemo(() => route?.routePoints ?? [], [route]);
  const splits = useMemo(() => runSplits(points), [points]);
  const pace = useMemo(() => runPaceSeries(points), [points]);
  const elevation = useMemo(() => runElevationSeries(points), [points]);
  const avg = run.distanceKm > 0 ? run.durationSeconds / run.distanceKm : 0;
  const fastest = splits.length ? Math.min(...splits.map(s => s.pace)) : null;
  const gain = route?.elevationM ?? run.elevationM;
  const maxAltitude = elevation.length ? Math.max(...elevation.map(p => p.value)) : null;
  const splitMin = Math.min(...splits.map(s => s.pace));
  const splitMax = Math.max(...splits.map(s => s.pace));
  return <div className="grid min-w-0 gap-3">
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Distance")} value={Number(run.distanceKm).toFixed(2) + " km"} detail={t("Recorded distance")} />
      <Metric label={t("Moving time")} value={clockText(run.durationSeconds)} detail={t("Run duration")} />
      <Metric label={t("Average pace")} value={paceText(run.durationSeconds, run.distanceKm) + " /km"}
        detail={fastest == null ? undefined : t("Best split") + " " + clockText(Math.round(fastest))} />
      <Metric label={t("Elevation gain")} value={gain == null ? "—" : Math.round(gain) + " m"} detail={t("During run")} />
    </div>
    <section className="min-w-0 bg-surface p-3.5">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{t("Route")}</h2><span className="text-xs text-accent">{t("Outdoor")}</span></div>
      {points.length > 1 ? <div className="run-theme"><Suspense fallback={<p role="status">{t("Loading route…")}</p>}><RunRoutePreview points={points} routeColor="#8793ff" /></Suspense></div>
        : <p role="status" className="bg-canvas p-4 text-sm text-muted">{error ? t(error) : run.hasRoute && !route ? t("Loading route…") : t("No GPS route recorded.")}</p>}
      {points.length > 1 && <p className="mt-3 text-xs text-muted">{Number(run.distanceKm).toFixed(2)} km · {t("Recorded route")}</p>}
    </section>
    <section className="min-w-0 bg-surface p-3.5">
      <div className="flex justify-between"><h2 className="font-semibold">{t("Splits")}</h2><span className="text-xs text-muted">min/km</span></div>
      {fastest != null && <p className="mt-1 text-xs text-muted">{t("Fastest pace")} · {clockText(Math.round(fastest))} /km</p>}
      {splits.length ? <div className="mt-3 grid gap-2">
        {splits.map((split, index) => <div key={index} className="grid grid-cols-[30px_minmax(0,1fr)_42px] items-center gap-3 text-sm tabular-nums">
          <span>{split.distanceKm < .995 ? Number(split.distanceKm.toFixed(2)) : index + 1}</span>
          <div className="h-4 bg-soft"><div className={`h-full ${split.pace === fastest ? "bg-accent" : "bg-action"}`} style={{ width: `${(splitMax === splitMin ? 100 : 45 + 55 * (splitMax - split.pace) / (splitMax - splitMin))}%` }} /></div>
          <strong className={split.pace === fastest ? "text-accent" : ""}>{clockText(Math.round(split.pace))}</strong>
        </div>)}
      </div> : <p className="mt-3 text-sm text-muted">{t("GPS splits are unavailable for this run.")}</p>}
    </section>
    <section className="min-w-0 bg-surface p-3.5">
      <div className="mb-3 flex justify-between"><h2 className="font-semibold">{t("Pace")}</h2><span className="text-xs text-muted">km</span></div>
      <DataChart points={pace} kind="pace" average={avg} />
      <Rows rows={[
        [t("Average pace"), paceText(run.durationSeconds, run.distanceKm) + " /km"],
        [t("Moving time"), clockText(run.durationSeconds)],
        ...(route?.elapsedSeconds != null && route.elapsedSeconds > 0 ? [
          [t("Average elapsed pace"), paceText(route.elapsedSeconds, run.distanceKm) + " /km"],
          [t("Elapsed time"), clockText(route.elapsedSeconds)],
        ] as [string, string][] : []),
        [t("Fastest split"), fastest == null ? "—" : clockText(Math.round(fastest)) + " /km"],
      ]} />
    </section>
    <section className="min-w-0 bg-surface p-3.5">
      <div className="mb-3 flex justify-between"><h2 className="font-semibold">{t("Elevation")}</h2><span className="text-xs text-muted">km</span></div>
      <DataChart points={elevation} kind="elevation" />
      <Rows rows={[[t("Elevation gain"), gain == null ? "—" : Math.round(gain) + " m"],
        [t("Max elevation"), maxAltitude == null ? "—" : Math.round(maxAltitude) + " m"]]} />
    </section>
    <section className="min-w-0 bg-surface p-3.5">
      <h2 className="font-semibold">{t("Performance prediction")}</h2>
      <p className="mt-1 text-xs text-muted">{t("Estimated from this run using the Riegel formula.")}</p>
      <table className="mt-3 w-full text-sm tabular-nums">
        <thead className="text-left text-xs font-normal text-muted"><tr><th className="pb-2 font-normal">{t("Distance")}</th><th className="pb-2 text-center font-normal">{t("Predicted time")}</th><th className="pb-2 text-right font-normal">{t("Pace")}</th></tr></thead>
        <tbody className="divide-y divide-line">{predictionDistances.map(([label, km]) => {
          const seconds = predictedSeconds(run.distanceKm, run.durationSeconds, km);
          return <tr key={label}><th className="py-2.5 text-left font-semibold">{label}</th><td className="text-center font-bold">{seconds == null ? "—" : clockText(Math.round(seconds))}</td>
            <td className="text-right text-xs text-muted">{seconds == null ? "—" : paceText(seconds, km) + " /km"}</td></tr>;
        })}</tbody>
      </table>
    </section>
    <button type="button" onClick={() => exportRun(run, splits)} disabled={Boolean(run.hasRoute && !route && !error)}
      className="inline-flex min-h-11 items-center justify-center gap-2 bg-action font-semibold text-on-bright disabled:opacity-60">
      <Download size={17} />{t("Export report")}
    </button>
  </div>;
}

export function RunInsights({ entries, until }: { entries: Entry[]; until: string }) {
  const { t } = useLanguage();
  const { user } = useApi();
  const weeklyGoal = useMemo(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`laurdo.training-goals.${user?.id}`) ?? "{}");
      return typeof saved.distance === "number" ? saved.distance : undefined;
    } catch { return undefined; }
  }, [user?.id]);
  const [range, setRange] = useState<Range>("Today");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const dated = entries.filter(run => localDateKey(run.ranAt) <= until).sort((a, b) => b.ranAt.localeCompare(a.ranAt));
  const todayRuns = dated.filter(run => localDateKey(run.ranAt) === until);
  const selected = todayRuns.find(run => run.id === selectedId) ?? todayRuns[0];
  const from = range === "Today" ? until : runPeriodStart(until, range);
  const period = dated.filter(run => localDateKey(run.ranAt) >= from);
  const historyRun = period.find(run => run.id === historyId);
  return <div className="grid min-w-0 gap-3">
    <div>
      <h2 id="running-summary-period" className="mb-1.5 text-xs font-semibold text-muted">{t("Running summary period")}</h2>
      <div role="group" aria-labelledby="running-summary-period" className="grid grid-cols-5 gap-1.5">
        {ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => { setRange(item); setHistoryId(null); }}
          className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}
      </div>
    </div>
    {range === "Today" ? selected ? <>
      {todayRuns.length > 1 && <label className="grid gap-1 text-xs text-muted">{t("Select run")}
        <select className="min-h-11 bg-surface px-3 text-sm text-ink" value={selected.id} onChange={e => setSelectedId(e.target.value)}>
          {todayRuns.map((run, i) => <option key={run.id} value={run.id}>{t("Run")} {todayRuns.length - i} · {Number(run.distanceKm).toFixed(2)} km · {clockText(run.durationSeconds)}</option>)}
        </select>
      </label>}
      <RunDetail key={selected.id} run={selected} />
    </> : <EmptyRunInsights date={until} /> : historyRun ? <>
      <button type="button" className="min-h-11 bg-surface px-3 text-left text-sm font-semibold text-accent" onClick={() => setHistoryId(null)}>{t("Back to period")}</button>
      <RunDetail key={historyRun.id} run={historyRun} />
    </> : <PeriodInsights runs={period} range={range} until={until} from={from} goal={estimatedPeriodGoal(until, range, weeklyGoal)} weeklyGoal={weeklyGoal} onSelect={setHistoryId} />}
    {!historyRun && <InsightHabitTracker dates={dated.map(run => localDateKey(run.ranAt))} until={until} range={range} />}
  </div>;
}
