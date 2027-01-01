import { InsightHabitTracker } from "./InsightHabitTracker";
import { lazy, Suspense, useEffect, useMemo, useState, type PointerEvent } from "react";
import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { useToday } from "../../lib/date-context";
import { localDateKey } from "../../lib/dates";
import { clockText, haversineMeters } from "../run-tracker/gps-utils";
import type { RoutePoint } from "../run-tracker/types";
import { runElevationSeries, monthDays, runPeriodStart, type RunChartPoint, type RunPeriod } from "./run-today-data";
import { shiftDay, shiftMonth } from "./workout-analytics-data";
import { useRunPeriodMetrics } from "./use-run-period-metrics";
import { DistanceChart, type WalkEntry } from "./WalkInsights";

const RunRoutePreview = lazy(() => import("../run-tracker/RunRoutePreview").then(module => ({ default: module.RunRoutePreview })));
type Ride = WalkEntry & { title?: string; activityVariant?: string | null; maxSpeedKmh?: number | null; elevationM?: number | null };
type Range = "Today" | RunPeriod;
type Bucket = { key: string; label: string; km: number; seconds: number };
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];
const number = (value: number, locale: string, decimals = 1) => value.toLocaleString(locale, { maximumFractionDigits: decimals });
const dateText = (day: string, locale: string, year = false) => new Date(day + "T12:00:00Z")
  .toLocaleDateString(locale, { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
const durationText = (seconds: number) => seconds >= 3600
  ? `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}m` : clockText(seconds);

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 bg-surface p-3.5"><p className="text-xs text-muted">{label}</p>
    <strong className="mt-1.5 block text-2xl tracking-tight tabular-nums">{value}</strong></div>;
}

function speedBuckets(rides: Ride[], range: RunPeriod, until: string, locale: string): Bucket[] {
  const make = (key: string, label: string, first: string, last: string): Bucket => {
    const selected = rides.filter(ride => localDateKey(ride.date) >= first && localDateKey(ride.date) <= last &&
      Number(ride.distanceKm ?? 0) > 0 && Number(ride.durationSeconds ?? 0) > 0);
    return { key, label, km: selected.reduce((sum, ride) => sum + Number(ride.distanceKm), 0),
      seconds: selected.reduce((sum, ride) => sum + Number(ride.durationSeconds), 0) };
  };
  if (range === "1M") {
    const days = monthDays(until), buckets: Bucket[] = [];
    for (let first = days[0]; first <= days.at(-1)!;) {
      const weekday = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
      const last = shiftDay(first, Math.min(6 - weekday, Number(days.at(-1)!.slice(-2)) - Number(first.slice(-2))));
      buckets.push(make(first, `${dateText(first, locale)}–${Number(last.slice(-2))}`, first, last));
      first = shiftDay(last, 1);
    }
    return buckets;
  }
  const first = range === "6M" ? shiftMonth(until, -5).slice(0, 7) : range === "1Y" ? until.slice(0, 4) + "-01" :
    rides.map(ride => localDateKey(ride.date).slice(0, 7)).sort()[0] ?? until.slice(0, 7);
  const months: Bucket[] = [];
  for (let month = first; month <= until.slice(0, 7) && months.length < 1200; month = shiftMonth(month + "-01", 1).slice(0, 7)) {
    const label = new Date(month + "-01T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
    months.push(make(month, label, month + "-01", shiftDay(shiftMonth(month + "-01", 1), -1)));
  }
  if (range !== "All time") return months;
  const quarters = new Map<string, Bucket>();
  for (const month of months) {
    const key = `${month.key.slice(0, 4)}-${String(Math.floor((Number(month.key.slice(-2)) - 1) / 3) * 3 + 1).padStart(2, "0")}`;
    const bucket = quarters.get(key) ?? { key, label: month.label, km: 0, seconds: 0 };
    bucket.km += month.km;
    bucket.seconds += month.seconds;
    quarters.set(key, bucket);
  }
  return [...quarters.values()];
}

function SpeedTrend({ rides, range, until, skating }: { rides: Ride[]; range: RunPeriod; until: string; skating: boolean }) {
  const { t, locale } = useLanguage();
  const buckets = speedBuckets(rides, range, until, locale);
  const speeds = buckets.map(bucket => bucket.seconds > 0 ? bucket.km * 3600 / bucket.seconds : null);
  const latest = speeds.reduce<number>((last, speed, index) => speed != null ? index : last, 0);
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected == null ? latest : Math.min(selected, buckets.length - 1);
  const activeSpeed = speeds[active];
  const valid = speeds.filter((speed): speed is number => speed != null && speed > 0);
  const overallKm = buckets.reduce((sum, bucket) => sum + bucket.km, 0);
  const overallSeconds = buckets.reduce((sum, bucket) => sum + bucket.seconds, 0);
  const average = overallSeconds ? overallKm * 3600 / overallSeconds : null;
  const low = Math.max(0, Math.min(...valid) - 2), high = Math.max(...valid, average ?? 0) + 2;
  const width = Math.max(360, buckets.length * 28), height = 190, left = 32, right = 10, top = 15, bottom = 26;
  const plotW = width - left - right, plotH = height - top - bottom;
  const x = (index: number) => left + plotW * (index + .5) / buckets.length;
  const y = (speed: number) => top + (high - speed) / Math.max(1, high - low) * plotH;
  const paths: { line: string; area: string }[] = [];
  let group: { x: number; y: number }[] = [];
  const flush = () => {
    if (!group.length) return;
    const line = group.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
    paths.push({ line, area: `${line} L${group.at(-1)!.x},${height - bottom} L${group[0].x},${height - bottom} Z` });
    group = [];
  };
  speeds.forEach((speed, index) => speed == null ? flush() : group.push({ x: x(index), y: y(speed) }));
  flush();
  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width * width;
    setSelected(Math.max(0, Math.min(buckets.length - 1, Math.floor((px - left) / plotW * buckets.length))));
  };
  return <section className="min-w-0 bg-surface p-3.5">
    <div className="flex items-center justify-between"><h2 className="font-semibold">{t("Speed over time")}</h2><span className="text-xs text-muted">km/h</span></div>
    {valid.length ? <div className="mt-3 overflow-x-auto"><div className="relative" style={{ minWidth: width }}>
      <div className="absolute right-0 top-0 z-10 bg-action px-2 py-1 text-xs text-on-bright" aria-live="polite">
        <strong className="block">{activeSpeed == null ? "—" : `${number(activeSpeed, locale)} km/h`}</strong>{buckets[active].label}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img" aria-label={t(skating ? "Skating speed over time" : "Cycling speed over time")}
        onPointerDown={choose} onPointerMove={choose}>
        {[0, 1, 2, 3].map(index => {
          const value = low + (high - low) * index / 3, py = y(value);
          return <g key={index}><line x1={left} x2={width - right} y1={py} y2={py} stroke="var(--line)" />
            <text x={left - 5} y={py + 3} textAnchor="end" fill="var(--subtle)" fontSize="9">{Math.round(value)}</text></g>;
        })}
        {paths.map((path, index) => <g key={index}><path d={path.area} fill="var(--action)" opacity=".45" />
          <path d={path.line} fill="none" stroke="var(--accent)" strokeWidth="2" /></g>)}
        {average != null && <line x1={left} x2={width - right} y1={y(average)} y2={y(average)} stroke="#39d679" strokeDasharray="5 3" strokeWidth="1.5" />}
        {activeSpeed != null && <><line x1={x(active)} x2={x(active)} y1={top} y2={height - bottom} stroke="var(--fg)" />
          <circle cx={x(active)} cy={y(activeSpeed)} r="4" fill="white" stroke="var(--canvas)" strokeWidth="2" /></>}
        {buckets.map((bucket, index) => (buckets.length <= 12 || index === 0 || index === buckets.length - 1 || index % Math.ceil(buckets.length / 7) === 0) &&
          <text key={bucket.key} x={x(index)} y={height - 8} textAnchor="middle" fill="var(--subtle)" fontSize="9">
            {range === "1M" ? index === 0 ? bucket.label : bucket.label.replace(/^\w+ /, "") :
              range === "All time" ? `${bucket.label.slice(0, 3)} ${bucket.key.slice(2, 4)}` : bucket.label.slice(0, 3)}
          </text>)}
      </svg>
      <input type="range" min={0} max={buckets.length - 1} value={active} onChange={event => setSelected(Number(event.target.value))}
        className="sr-only focus:not-sr-only w-full" aria-label={t("Explore cycling speed")} />
    </div></div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{t(skating ? "No skating speed in this period." : "No cycling speed in this period.")}</p>}
  </section>;
}

function speedSeries(points: RoutePoint[], maxMetersPerSecond: number): RunChartPoint[] {
  const series: RunChartPoint[] = [];
  let km = 0;
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index];
    const seconds = (b.timestamp - a.timestamp) / 1000;
    if (a.segment !== b.segment || seconds <= 0 || seconds > 60) continue;
    const distance = haversineMeters(a, b) / 1000;
    if (!Number.isFinite(distance) || distance <= 0 || distance / seconds > maxMetersPerSecond / 1000) continue;
    km += distance;
    const limitKmh = maxMetersPerSecond * 3.6;
    const speed = b.speedKmh != null && b.speedKmh >= 0 && b.speedKmh <= limitKmh ? b.speedKmh : distance / seconds * 3600;
    if (speed <= limitKmh) series.push({ km, value: speed, segment: b.segment });
  }
  if (series.length <= 160) return series;
  const stride = Math.ceil(series.length / 160);
  return series.filter((_, index) => index % stride === 0 || index === series.length - 1);
}

function RideChart({ points, kind, average, skating }: { points: RunChartPoint[]; kind: "speed" | "elevation"; average?: number; skating: boolean }) {
  const { t, locale } = useLanguage();
  const [chosen, setChosen] = useState<number | null>(null);
  if (!points.length) return <p className="bg-canvas p-3.5 text-sm text-muted">{t(kind === "speed" ? "No GPS speed data." : "No elevation data.")}</p>;
  const active = chosen == null ? points.length - 1 : Math.min(chosen, points.length - 1);
  const width = 360, height = 185, left = 35, right = 10, top = 12, bottom = 27;
  const plotW = width - left - right, plotH = height - top - bottom;
  const maxKm = Math.max(.01, ...points.map(point => point.km));
  const min = kind === "speed" ? 0 : Math.min(...points.map(point => point.value)) - 5;
  const max = Math.max(...points.map(point => point.value), average ?? 0) + (kind === "speed" ? 4 : 5);
  const x = (km: number) => left + km / maxKm * plotW;
  const y = (value: number) => top + (max - value) / Math.max(1, max - min) * plotH;
  const selected = points[active];
  const groups: RunChartPoint[][] = [];
  for (const point of points) {
    if (!groups.length || groups.at(-1)![0].segment !== point.segment) groups.push([]);
    groups.at(-1)!.push(point);
  }
  const inspect = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const km = Math.max(0, Math.min(maxKm, ((event.clientX - rect.left) / rect.width * width - left) / plotW * maxKm));
    let nearest = 0;
    for (let index = 1; index < points.length; index++) if (Math.abs(points[index].km - km) < Math.abs(points[nearest].km - km)) nearest = index;
    setChosen(nearest);
  };
  return <div>
    <div className="mb-2 flex justify-end"><div className="bg-action px-2 py-1 text-xs text-on-bright">
      <strong className="block">{number(selected.value, locale)} {kind === "speed" ? "km/h" : "m"}</strong>{selected.km.toFixed(1)} km
    </div></div>
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img"
      aria-label={t(kind === "speed" ? skating ? "Speed by skating distance" : "Speed by cycling distance" : "Elevation by cycling distance")}
      onPointerMove={inspect} onPointerDown={inspect}>
      {[0, 1, 2, 3, 4].map(index => {
        const value = min + (max - min) * index / 4, py = y(value);
        return <g key={index}><line x1={left} x2={width - right} y1={py} y2={py} stroke="var(--line)" />
          <text x={left - 5} y={py + 3} textAnchor="end" fill="var(--subtle)" fontSize="9">{Math.round(value)}</text></g>;
      })}
      {groups.map((group, index) => {
        const line = group.map((point, item) => `${item ? "L" : "M"}${x(point.km)},${y(point.value)}`).join(" ");
        return <g key={index}><path d={`${line} L${x(group.at(-1)!.km)},${height - bottom} L${x(group[0].km)},${height - bottom} Z`} fill="var(--action)" opacity=".42" />
          <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" /></g>;
      })}
      {kind === "speed" && average != null && average >= min && average <= max && <line x1={left} x2={width - right} y1={y(average)} y2={y(average)} stroke="#39d679" strokeDasharray="5 3" />}
      <line x1={x(selected.km)} x2={x(selected.km)} y1={top} y2={height - bottom} stroke="var(--fg)" />
      <circle cx={x(selected.km)} cy={y(selected.value)} r="4" fill="white" stroke="var(--canvas)" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map(index => <text key={index} x={left + plotW * index / 4} y={height - 8} textAnchor="middle" fill="var(--subtle)" fontSize="9">{number(maxKm * index / 4, locale, 0)}</text>)}
    </svg>
    <input type="range" min={0} max={points.length - 1} value={active} onChange={event => setChosen(Number(event.target.value))}
      aria-label={t(kind === "speed" ? "Explore speed samples" : "Explore elevation samples")} className="sr-only focus:not-sr-only w-full" />
  </div>;
}

function exportRides(rides: Ride[], from: string, until: string, skating: boolean) {
  const rows = [
    [skating ? "Skating summary" : "Cycling summary", from === "0000-01-01" ? "All time" : from, until],
    [skating ? "Sessions" : "Rides", String(rides.length)], ["Distance (km)", rides.reduce((sum, ride) => sum + Number(ride.distanceKm ?? 0), 0).toFixed(2)],
    ["Time (s)", String(rides.reduce((sum, ride) => sum + Number(ride.durationSeconds ?? 0), 0))],
    [], ["Date", skating ? "Session" : "Ride", "Distance (km)", "Time (s)", "Average speed (km/h)", "Max speed (km/h)", "Elevation gain (m)"],
    ...rides.map(ride => [localDateKey(ride.date), ride.title ?? "Cycling", String(ride.distanceKm ?? ""), String(ride.durationSeconds ?? ""),
      ride.distanceKm && ride.durationSeconds ? (ride.distanceKm * 3600 / ride.durationSeconds).toFixed(2) : "",
      String(ride.maxSpeedKmh ?? ""), String(ride.elevationM ?? "")]),
  ];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `laurdo-${skating ? "skating" : "cycling"}-${from === "0000-01-01" ? "all" : from}-to-${until}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SpeedActivityInsights({ entries, until, skating }: { entries: Ride[]; until: string; skating: boolean }) {
  const { api } = useApi();
  const { t, locale } = useLanguage();
  const today = useToday();
  const [range, setRange] = useState<Range>("Today");
  const [routeState, setRouteState] = useState<{ id: string; points: RoutePoint[] | null; elevationM: number | null; error: boolean } | null>(null);
  const from = range === "Today" ? until : runPeriodStart(until, range);
  const rides = useMemo(() => entries.filter(ride => localDateKey(ride.date) >= from && localDateKey(ride.date) <= until)
    .sort((a, b) => b.date.localeCompare(a.date)), [entries, from, until]);
  const latestRoute = range === "Today" ? rides.find(ride => ride.hasRoute) : undefined;
  const metrics = useRunPeriodMetrics(range === "Today" ? [] : rides.filter(ride => ride.hasRoute).map(ride => ride.id));
  useEffect(() => {
    if (!latestRoute) return;
    const controller = new AbortController();
    api.request<{ data: { routePoints: RoutePoint[] | null; elevationM: number | null } }>(`/runs/${latestRoute.id}/route`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: result.data.routePoints, elevationM: result.data.elevationM, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: null, elevationM: null, error: true }); });
    return () => controller.abort();
  }, [api, latestRoute?.id]);
  const route = latestRoute && routeState?.id === latestRoute.id ? routeState : null;
  const speedPoints = useMemo(() => speedSeries(route?.points ?? [], skating ? 20 : 30), [route, skating]);
  const elevationPoints = useMemo(() => runElevationSeries(route?.points ?? []), [route]);
  const distance = rides.reduce((sum, ride) => sum + Number(ride.distanceKm ?? 0), 0);
  const seconds = rides.reduce((sum, ride) => sum + Number(ride.durationSeconds ?? 0), 0);
  const timedRides = rides.filter(ride => Number(ride.distanceKm ?? 0) > 0 && Number(ride.durationSeconds ?? 0) > 0);
  const speedKm = timedRides.reduce((sum, ride) => sum + Number(ride.distanceKm), 0);
  const speedSeconds = timedRides.reduce((sum, ride) => sum + Number(ride.durationSeconds), 0);
  const avgSpeed = speedSeconds ? speedKm * 3600 / speedSeconds : null;
  const maxSpeed = rides.reduce<number | null>((max, ride) => ride.maxSpeedKmh == null ? max : Math.max(max ?? 0, ride.maxSpeedKmh), null);
  const altitude = elevationPoints.length ? Math.max(...elevationPoints.map(point => point.value)) : null;
  const gain = route?.elevationM ?? latestRoute?.elevationM;
  const longest = [...rides].sort((a, b) => Number(b.distanceKm ?? 0) - Number(a.distanceKm ?? 0))[0];
  const topSpeed = [...rides].filter(ride => ride.maxSpeedKmh != null).sort((a, b) => Number(b.maxSpeedKmh) - Number(a.maxSpeedKmh))[0];
  const biggestClimb = [...rides].filter(ride => ride.elevationM != null).sort((a, b) => Number(b.elevationM) - Number(a.elevationM))[0];
  const longestTime = [...rides].filter(ride => Number(ride.durationSeconds ?? 0) > 0).sort((a, b) => Number(b.durationSeconds) - Number(a.durationSeconds))[0];
  const effortDistance = skating ? 5 : 20;
  const fastestEffort = [
    ...metrics.rows.flatMap(metric => metric.efforts.filter(effort => effort.distanceKm === effortDistance)
      .map(effort => ({ seconds: effort.seconds, ride: rides.find(ride => ride.id === metric.id) }))),
    ...rides.filter(ride => !ride.hasRoute && Math.abs(Number(ride.distanceKm ?? 0) - effortDistance) < .005 && Number(ride.durationSeconds ?? 0) > 0)
      .map(ride => ({ seconds: Number(ride.durationSeconds), ride })),
  ].sort((a, b) => a.seconds - b.seconds)[0];
  const tracks = new Map<string, { rides: Ride[]; km: number }>();
  for (const ride of rides) {
    const title = ride.title?.trim() || t(skating ? "Skating" : "Cycling");
    const group = tracks.get(title) ?? { rides: [], km: 0 };
    group.rides.push(ride); group.km += Number(ride.distanceKm ?? 0);
    tracks.set(title, group);
  }
  const mostRidden = [...tracks].sort((a, b) => b[1].rides.length - a[1].rides.length).slice(0, 3);
  return <div className="grid min-w-0 gap-3">
    <div>
      <h2 id="speed-activity-summary-period" className="mb-1.5 text-xs font-semibold text-muted">{t(skating ? "Skating summary period" : "Cycling summary period")}</h2>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="speed-activity-summary-period">
        {ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)}
          className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Distance")} value={`${number(distance, locale)} km`} />
      <Metric label={t(range === "Today" ? "Time" : skating ? "Sessions" : "Rides")} value={range === "Today" ? durationText(seconds) : String(rides.length)} />
      <Metric label={t(range === "Today" ? "Avg speed" : "Time")} value={range === "Today" ? avgSpeed == null ? "— km/h" : `${number(avgSpeed, locale)} km/h` : durationText(seconds)} />
      <Metric label={t(range === "Today" ? "Max speed" : "Avg speed")} value={range === "Today" ? maxSpeed == null ? "— km/h" : `${number(maxSpeed, locale)} km/h` :
        avgSpeed == null ? "— km/h" : `${number(avgSpeed, locale)} km/h`} />
    </div>
    {range === "Today" ? <>
      {!rides.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
        <div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={skating ? "SKATING" : "CYCLING"} size={23} /></div>
        <h2 className="font-semibold">{t(skating ? until === today ? "No skate today" : "No skating on this date" : until === today ? "No ride today" : "No rides on this date")}</h2>
        <p className="text-sm text-muted">{t(skating ? "Your route and speed will show here after a skate." : "Your route, speed and elevation will show here after a ride.")}</p>
        <Link to={skating ? "/skate-tracker" : "/ride-tracker"} state={{ returnTo: skating ? "/insights/skating" : "/insights/cycling" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t(skating ? "Start skating" : "Start a ride")}</Link>
      </section>}
      <section className="min-w-0 bg-surface">
        <div className="flex items-center justify-between p-3.5"><h2 className="font-semibold">{t("Route")}</h2>
          {latestRoute && <span className="text-xs text-accent">{latestRoute.title || t(skating ? "Skate track" : "Cycle track")}</span>}</div>
        {route?.points?.length ? <Suspense fallback={<p className="p-3.5 text-sm text-muted">{t("Loading map…")}</p>}><RunRoutePreview points={route.points} /></Suspense>
          : <p className="bg-canvas p-3.5 text-sm text-muted">{latestRoute && !route ? t("Loading route…") : route?.error ? t("Couldn’t load the GPS route.") : t(skating ? "No GPS route for this skate." : "No GPS route for this ride.")}</p>}
      </section>
      <section className="min-w-0 bg-surface p-3.5"><div className="flex justify-between"><h2 className="font-semibold">{t("Speed")}</h2><span className="text-xs text-muted">km/h</span></div>
        <RideChart points={speedPoints} kind="speed" average={avgSpeed ?? undefined} skating={skating} /></section>
      {!skating && <section className="min-w-0 bg-surface p-3.5"><div className="flex justify-between"><h2 className="font-semibold">{t("Elevation")}</h2><span className="text-xs text-muted">{t("metres")}</span></div>
        <RideChart points={elevationPoints} kind="elevation" skating={skating} />
        <dl className="mt-3 divide-y divide-line border-t border-line text-sm">
          <div className="flex justify-between py-2.5"><dt className="text-muted">{t("Elevation gain")}</dt><dd className="font-semibold">{gain == null ? "—" : `${Math.round(gain)} m`}</dd></div>
          <div className="flex justify-between py-2.5"><dt className="text-muted">{t("Max elevation")}</dt><dd className="font-semibold">{altitude == null ? "—" : `${Math.round(altitude)} m`}</dd></div>
        </dl>
      </section>}
    </> : <>
      {!rides.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center">
        <h2 className="font-semibold">{t(skating ? "No skating in this period" : "No rides in this period")}</h2><p className="text-sm text-muted">{t(skating ? "Your skating trends will show here after a session." : "Your cycling trends will show here after a ride.")}</p>
        <Link to={skating ? "/skate-tracker" : "/ride-tracker"} state={{ returnTo: skating ? "/insights/skating" : "/insights/cycling" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t(skating ? "Start skating" : "Start a ride")}</Link>
      </section>}
      <DistanceChart walks={rides} range={range} until={until} activity={skating ? "skate" : "ride"} />
      <SpeedTrend rides={rides} range={range} until={until} skating={skating} />
      <section className="min-w-0 bg-surface p-3.5"><div className="flex justify-between gap-2"><h2 className="font-semibold">{t("Your tracks")}</h2><span className="text-xs text-muted">{t(skating ? "Most skated" : "Most ridden")}</span></div>
        <p className="mt-1 text-xs text-muted">{t(skating ? "Grouped by saved session name" : "Grouped by saved ride name")}</p>
        {mostRidden.length ? <div className="mt-3 divide-y divide-line">{mostRidden.map(([title, group]) => <div key={title} className="flex items-center gap-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={skating ? "SKATING" : "CYCLING"} size={19} /></span>
          <div className="min-w-0 flex-1"><strong className="block truncate text-sm">{title}</strong><span className="text-xs text-muted">{number(group.km / group.rides.length, locale)} km {t("average")}</span></div>
          <strong className="shrink-0 text-xs">{group.rides.length} {t(skating ? group.rides.length === 1 ? "session" : "sessions" : group.rides.length === 1 ? "ride" : "rides")}</strong>
        </div>)}</div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{t("No tracks yet.")}</p>}
      </section>
      <section className="min-w-0 bg-surface p-3.5"><h2 className="font-semibold">{t("Best efforts")}</h2>
        <table className="mt-3 w-full text-sm tabular-nums"><thead className="text-xs text-muted"><tr>
          <th className="pb-2 text-left font-normal">{t("Record")}</th><th className="pb-2 text-center font-normal">{t("Result")}</th><th className="pb-2 text-right font-normal">{t("Date")}</th>
        </tr></thead><tbody className="divide-y divide-line">
          {([
            [skating ? "Longest skate" : "Longest ride", longest?.distanceKm ? `${number(Number(longest.distanceKm), locale)} km` : "—", longest?.distanceKm ? longest.date : null],
            ["Top speed", topSpeed?.maxSpeedKmh == null ? "—" : `${number(topSpeed.maxSpeedKmh, locale)} km/h`, topSpeed?.date ?? null],
            [skating ? "Fastest 5 km" : "Fastest 20 km", fastestEffort ? clockText(Math.round(fastestEffort.seconds)) : "—", fastestEffort?.ride?.date ?? null],
            skating ? ["Longest time", longestTime?.durationSeconds ? durationText(longestTime.durationSeconds) : "—", longestTime?.date ?? null] :
              ["Biggest climb", biggestClimb?.elevationM == null ? "—" : `${number(biggestClimb.elevationM, locale, 0)} m`, biggestClimb?.date ?? null],
          ] as [string, string, string | null][]).map(([label, value, date]) => <tr key={label}>
            <th className="py-2.5 text-left font-semibold">{t(label)}</th><td className="text-center font-semibold">{value}</td>
            <td className="text-right text-xs text-muted">{date ? dateText(localDateKey(date), locale, range === "1Y" || range === "All time") : "—"}</td>
          </tr>)}</tbody></table>
      </section>
    </>}
    <InsightHabitTracker dates={entries.map(entry => localDateKey(entry.date))} until={until} range={range} />
    <button type="button" disabled={!rides.length} onClick={() => exportRides(rides, from, until, skating)}
      className="inline-flex min-h-11 items-center justify-center gap-2 font-semibold enabled:bg-action enabled:text-on-bright disabled:bg-soft disabled:text-muted">
      <Download size={17} />{t("Export report")}
    </button>
  </div>;
}

export const CyclingInsights = ({ entries, until }: { entries: Ride[]; until: string }) =>
  <SpeedActivityInsights entries={entries} until={until} skating={false} />;

export const SkatingInsights = ({ entries, until }: { entries: Ride[]; until: string }) =>
  <SpeedActivityInsights entries={entries} until={until} skating />;
