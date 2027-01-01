import { InsightHabitTracker } from "./InsightHabitTracker";
import { lazy, Suspense, useEffect, useMemo, useState, type PointerEvent } from "react";
import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { useApi } from "../../lib/api-context";
import { useToday } from "../../lib/date-context";
import { localDateKey } from "../../lib/dates";
import { useLanguage } from "../../lib/language";
import { clockText } from "../run-tracker/gps-utils";
import type { RoutePoint } from "../run-tracker/types";
import { runElevationSeries, runPaceSeries, runPeriodStart, monthDays, type RunPeriod } from "./run-today-data";
import { shiftDay, shiftMonth } from "./workout-analytics-data";
import { useRunPeriodMetrics } from "./use-run-period-metrics";
import { DistanceChart, type WalkEntry } from "./WalkInsights";

const RunRoutePreview = lazy(() => import("../run-tracker/RunRoutePreview").then(module => ({ default: module.RunRoutePreview })));
type Entry = WalkEntry & { title?: string; elevationM?: number | null; activityVariant?: string | null };
type Range = "Today" | RunPeriod;
type Sport = "HIKING" | "ROWING";
type Bucket = { key: string; label: string; entries: Entry[] };
type Datum = { label: string; value: number; sublabel?: string };
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];
const number = (value: number, locale: string, digits = 1) => value.toLocaleString(locale, { maximumFractionDigits: digits });
const duration = (seconds: number) => seconds >= 3600 ? `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}m` : clockText(seconds);
const dateLabel = (day: string, locale: string, year = false) => new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
const day = (entry: Entry) => localDateKey(entry.date);
const km = (entry: Entry) => Number(entry.distanceKm ?? 0);
const seconds = (entry: Entry) => Number(entry.durationSeconds ?? 0);

function buckets(entries: Entry[], range: RunPeriod, until: string, locale: string): Bucket[] {
  const create = (key: string, label: string, from: string, to: string): Bucket => ({ key, label, entries: entries.filter(entry => day(entry) >= from && day(entry) <= to) });
  if (range === "1M") {
    const dates = monthDays(until), result: Bucket[] = [];
    for (let first = dates[0]; first <= dates.at(-1)!;) {
      const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
      const last = shiftDay(first, Math.min(6 - weekday, Number(dates.at(-1)!.slice(-2)) - Number(first.slice(-2))));
      result.push(create(first, `${dateLabel(first, locale)}–${Number(last.slice(-2))}`, first, last));
      first = shiftDay(last, 1);
    }
    return result;
  }
  const first = range === "6M" ? shiftMonth(until, -5).slice(0, 7) : range === "1Y" ? `${until.slice(0, 4)}-01` :
    entries.map(entry => day(entry).slice(0, 7)).sort()[0] ?? until.slice(0, 7);
  const months: Bucket[] = [];
  for (let month = first; month <= until.slice(0, 7) && months.length < 1200; month = shiftMonth(`${month}-01`, 1).slice(0, 7)) {
    months.push(create(month, new Date(`${month}-01T12:00:00Z`).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" }),
      `${month}-01`, shiftDay(shiftMonth(`${month}-01`, 1), -1)));
  }
  if (range !== "All time") return months;
  const result = new Map<string, Bucket>();
  for (const month of months) {
    const key = `${month.key.slice(0, 4)}-${String(Math.floor((Number(month.key.slice(-2)) - 1) / 3) * 3 + 1).padStart(2, "0")}`;
    const bucket = result.get(key) ?? { key, label: month.label, entries: [] };
    bucket.entries.push(...month.entries); result.set(key, bucket);
  }
  return [...result.values()];
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 bg-surface p-3.5"><p className="text-xs text-muted">{label}</p><strong className="mt-1.5 block text-2xl tracking-tight tabular-nums">{value}</strong></div>;
}

function Chart({ title, unit, data, kind = "line", format, empty }: { title: string; unit: string; data: Datum[]; kind?: "line" | "bar"; format: (value: number) => string; empty: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  const valid = data.map((item, index) => ({ ...item, index })).filter(item => Number.isFinite(item.value));
  const latest = valid.at(-1)?.index ?? 0;
  const active = selected == null ? latest : Math.min(selected, data.length - 1);
  const item = data[active];
  const width = Math.max(360, Math.min(900, data.length * (kind === "bar" ? 31 : 32))), height = 185, left = 34, right = 10, top = 15, bottom = 28;
  const values = valid.map(item => item.value), minimum = kind === "bar" ? 0 : Math.min(...values), maximum = Math.max(...values);
  const padding = kind === "bar" ? Math.max(1, maximum * .15) : Math.max(1, (maximum - minimum) * .2);
  const low = kind === "bar" ? 0 : minimum - padding, high = maximum + padding;
  const x = (index: number) => left + (width - left - right) * (index + .5) / data.length;
  const y = (value: number) => top + (high - value) / Math.max(1, high - low) * (height - top - bottom);
  const line = valid.map((point, index) => `${index ? "L" : "M"}${x(point.index)},${y(point.value)}`).join(" ");
  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setSelected(Math.max(0, Math.min(data.length - 1, Math.floor(((event.clientX - rect.left) / rect.width * width - left) / (width - left - right) * data.length))));
  };
  return <section className="min-w-0 bg-surface p-3.5">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2><span className="text-xs text-muted">{unit}</span></div>
    {valid.length ? <div className="relative mt-3 overflow-x-auto"><div className="relative" style={{ minWidth: width }}>
      <div className="absolute right-0 top-0 z-10 bg-action px-2 py-1 text-xs text-on-bright" aria-live="polite"><strong className="block">{item && Number.isFinite(item.value) ? format(item.value) : "—"}</strong>{item?.sublabel ?? item?.label}</div>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img" aria-label={title} onPointerDown={choose} onPointerMove={choose}>
        {[0, 1, 2, 3].map(index => <g key={index}><line x1={left} x2={width - right} y1={top + (height - top - bottom) * index / 3} y2={top + (height - top - bottom) * index / 3} stroke="var(--line)" />
          <text x={left - 5} y={top + (height - top - bottom) * index / 3 + 3} textAnchor="end" fill="var(--subtle)" fontSize="9">{format(high - (high - low) * index / 3).replace(/[a-zA-Z/ ]+$/, "")}</text></g>)}
        {kind === "line" && <><path d={`${line} L${x(valid.at(-1)!.index)},${height - bottom} L${x(valid[0].index)},${height - bottom} Z`} fill="var(--action)" opacity=".4" /><path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" /></>}
        {data.map((point, index) => Number.isFinite(point.value) && (kind === "bar" ? <rect key={index} x={x(index) - Math.max(3, (width - left - right) / data.length * .32)} y={y(point.value)} width={Math.max(6, (width - left - right) / data.length * .64)} height={Math.max(1, height - bottom - y(point.value))} fill={index === active ? "var(--accent)" : "var(--action)"} /> : <circle key={index} cx={x(index)} cy={y(point.value)} r={index === active ? 4 : 2.5} fill={index === active ? "white" : "var(--accent)"} />))}
        {data.map((point, index) => (data.length <= 12 || index === 0 || index === data.length - 1 || index % Math.ceil(data.length / 7) === 0) && <text key={index} x={x(index)} y={height - 8} textAnchor="middle" fill="var(--subtle)" fontSize="9">{point.label.length > 9 ? point.label.slice(0, 9) : point.label}</text>)}
      </svg><input type="range" className="sr-only focus:not-sr-only w-full" min={0} max={data.length - 1} value={active} onChange={event => setSelected(Number(event.target.value))} aria-label={`Explore ${title}`} />
    </div></div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{empty}</p>}
  </section>;
}

function exportRows(entries: Entry[], from: string, until: string, sport: Sport) {
  const rows = [
    [`${sport === "HIKING" ? "Hiking" : "Rowing"} summary`, from === "0000-01-01" ? "All time" : from, until],
    ["Sessions", String(entries.length)], ["Distance (km)", entries.reduce((sum, entry) => sum + km(entry), 0).toFixed(2)],
    ["Time (s)", String(entries.reduce((sum, entry) => sum + seconds(entry), 0))],
    [], ["Date", "Session", "Distance (km)", "Duration (s)", sport === "HIKING" ? "Elevation gain (m)" : "Split (s/500m)"],
    ...entries.map(entry => [day(entry), entry.title ?? "", String(entry.distanceKm ?? ""), String(entry.durationSeconds ?? ""),
      sport === "HIKING" ? String(entry.elevationM ?? "") : km(entry) && seconds(entry) ? (seconds(entry) / (km(entry) * 2)).toFixed(2) : ""]),
  ];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url;
  link.download = `laurdo-${sport.toLowerCase()}-${from === "0000-01-01" ? "all" : from}-to-${until}.csv`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function routeElevationLoss(points: RoutePoint[]) {
  let loss = 0, anchor: number | null = null;
  points.forEach((point, index) => {
    if (index === 0 || points[index - 1].segment !== point.segment) anchor = null;
    if (point.altitude == null || !Number.isFinite(point.altitude)) return;
    if (anchor == null) { anchor = point.altitude; return; }
    const change = point.altitude - anchor;
    if (Math.abs(change) >= 3 && Math.abs(change) <= 30) {
      if (change < 0) loss -= change;
      anchor = point.altitude;
    } else if (Math.abs(change) > 30) anchor = point.altitude;
  });
  return loss;
}

function HikingRowingInsights({ entries, until, sport }: { entries: Entry[]; until: string; sport: Sport }) {
  const { api } = useApi(); const { t, locale } = useLanguage(); const today = useToday();
  const rowing = sport === "ROWING", noun = rowing ? "row" : "hike", plural = rowing ? "rows" : "hikes";
  const [range, setRange] = useState<Range>("Today");
  const [routeState, setRouteState] = useState<{ id: string; points: RoutePoint[] | null; error: boolean } | null>(null);
  const from = range === "Today" ? until : runPeriodStart(until, range);
  const selected = useMemo(() => entries.filter(entry => day(entry) >= from && day(entry) <= until).sort((a, b) => b.date.localeCompare(a.date)), [entries, from, until]);
  const latestRoute = range === "Today" ? selected.find(entry => entry.hasRoute) : undefined;
  const metrics = useRunPeriodMetrics(range !== "Today" ? selected.filter(entry => entry.hasRoute).map(entry => entry.id) : []);
  useEffect(() => {
    if (!latestRoute) return;
    const controller = new AbortController();
    api.request<{ data: { routePoints: RoutePoint[] | null } }>(`/runs/${latestRoute.id}/route`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: result.data.routePoints, error: false }); })
      .catch(() => { if (!controller.signal.aborted) setRouteState({ id: latestRoute.id, points: null, error: true }); });
    return () => controller.abort();
  }, [api, latestRoute?.id]);
  const route = routeState?.id === latestRoute?.id ? routeState : null;
  const elevation = useMemo(() => runElevationSeries(route?.points ?? []), [route]);
  const split = useMemo(() => runPaceSeries(route?.points ?? []).map(point => ({ ...point, value: point.value / 2 })), [route]);
  const distance = selected.reduce((sum, entry) => sum + km(entry), 0), time = selected.reduce((sum, entry) => sum + seconds(entry), 0);
  const gain = selected.reduce((sum, entry) => sum + Number(entry.elevationM ?? 0), 0);
  const valid = selected.filter(entry => km(entry) > 0 && seconds(entry) > 0);
  const validDistance = valid.reduce((sum, entry) => sum + km(entry), 0), validTime = valid.reduce((sum, entry) => sum + seconds(entry), 0);
  const averageSplit = validDistance ? validTime / (validDistance * 2) : null;
  const periodBuckets = range === "Today" ? [] : buckets(selected, range, until, locale);
  const longest = [...selected].sort((a, b) => km(b) - km(a))[0];
  const biggestClimb = [...selected].filter(entry => entry.elevationM != null).sort((a, b) => Number(b.elevationM) - Number(a.elevationM))[0];
  const highestPoint = metrics.rows.filter(row => row.maxAltitudeM != null).sort((a, b) => Number(b.maxAltitudeM) - Number(a.maxAltitudeM))[0];
  const highestPointEntry = selected.find(entry => entry.id === highestPoint?.id);
  const longestTime = [...selected].sort((a, b) => seconds(b) - seconds(a))[0];
  const courses = new Map<string, Entry[]>();
  for (const entry of selected) { const title = entry.title?.trim() || (rowing ? "Rowing" : "Hiking"); courses.set(title, [...(courses.get(title) ?? []), entry]); }
  const topCourses = [...courses].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  const effort = (length: number) => [
    ...metrics.rows.flatMap(row => row.efforts.filter(item => item.distanceKm === length).map(item => ({ value: item.seconds, entry: selected.find(entry => entry.id === row.id) }))),
    ...selected.filter(entry => !entry.hasRoute && Math.abs(km(entry) - length) < .005 && seconds(entry) > 0).map(entry => ({ value: seconds(entry), entry })),
  ].sort((a, b) => a.value - b.value)[0];
  const best: [string, string, string | null | undefined][] = rowing ? [
    ["Fastest 500 m", effort(.5)?.value ? duration(effort(.5).value) : "—", effort(.5)?.entry?.date],
    ["Fastest 2,000 m", effort(2)?.value ? duration(effort(2).value) : "—", effort(2)?.entry?.date],
    ["Fastest 5,000 m", effort(5)?.value ? duration(effort(5).value) : "—", effort(5)?.entry?.date],
    ["Longest row", longest && km(longest) ? `${number(km(longest), locale)} km` : "—", longest?.date],
  ] : [
    ["Longest hike", longest && km(longest) ? `${number(km(longest), locale)} km` : "—", longest?.date],
    ["Highest point", highestPoint?.maxAltitudeM == null ? "—" : `${number(highestPoint.maxAltitudeM, locale, 0)} m`, highestPointEntry?.date],
    ["Biggest climb", biggestClimb ? `${number(Number(biggestClimb.elevationM), locale, 0)} m` : "—", biggestClimb?.date],
    ["Longest time", longestTime && seconds(longestTime) ? duration(seconds(longestTime)) : "—", longestTime?.date],
  ];
  const altitude = elevation.length ? Math.max(...elevation.map(point => point.value)) : null;
  const startAltitude = elevation[0]?.value;
  const loss = routeElevationLoss(route?.points ?? []);
  return <div className="grid min-w-0 gap-3">
    <div><h2 id="trail-water-period" className="mb-1.5 text-xs font-semibold text-muted">{t(rowing ? "Rowing summary period" : "Hiking summary period")}</h2>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="trail-water-period">{ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)} className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}</div></div>
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t("Distance")} value={`${number(distance, locale)} km`} />
      <Metric label={t(range === "Today" ? "Time" : rowing ? "Sessions" : "Hikes")} value={range === "Today" ? duration(time) : String(selected.length)} />
      <Metric label={t(range === "Today" ? rowing ? "Avg split /500 m" : "Elevation gain" : "Time")} value={range === "Today" ? rowing ? averageSplit == null ? "—" : duration(Math.round(averageSplit)) : selected.some(entry => entry.elevationM != null) ? `${number(gain, locale, 0)} m` : "—" : duration(time)} />
      <Metric label={t(range === "Today" ? rowing ? "Stroke rate" : "Max altitude" : rowing ? "Avg split /500 m" : "Elevation gain")} value={range === "Today" ? rowing ? "— spm" : altitude == null ? "—" : `${number(altitude, locale, 0)} m` : rowing ? averageSplit == null ? "—" : duration(Math.round(averageSplit)) : selected.some(entry => entry.elevationM != null) ? `${number(gain, locale, 0)} m` : "—"} />
    </div>
    {range === "Today" ? <>
      {!selected.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center"><div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={sport} size={23} /></div><h2 className="font-semibold">{t(until === today ? `No ${noun} today` : `No ${noun} on this date`)}</h2><p className="text-sm text-muted">{t(`Your route and ${rowing ? "split" : "elevation"} will show here after a ${noun}.`)}</p><Link to={rowing ? "/row-tracker" : "/hike-tracker"} state={{ returnTo: rowing ? "/insights/rowing" : "/insights/hiking" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t(`Start a ${noun}`)}</Link></section>}
      <section className="min-w-0 bg-surface"><div className="flex items-center justify-between p-3.5"><h2 className="font-semibold">{t("Route")}</h2><span className="text-xs text-accent">{latestRoute?.title || (rowing ? t("Water course") : t("Hiking trail"))}</span></div>{route?.points?.length ? <Suspense fallback={<p className="p-3.5 text-sm text-muted">{t("Loading map…")}</p>}><RunRoutePreview points={route.points} /></Suspense> : <p className="bg-canvas p-3.5 text-sm text-muted">{latestRoute && !route ? t("Loading route…") : route?.error ? t("Couldn’t load the GPS route.") : t(`No GPS route for this ${noun}.`)}</p>}</section>
      {rowing ? <><Chart title={t("Split")} unit={t("min /500 m")} data={split.filter((_, index) => index % Math.max(1, Math.ceil(split.length / 40)) === 0 || index === split.length - 1).map(point => ({ label: `${number(point.km, locale)} km`, value: point.value }))} format={value => duration(Math.round(value))} empty={t("No GPS split data.")} /><Chart title={t("Stroke rate")} unit={t("strokes/min")} data={[]} format={value => `${Math.round(value)} spm`} empty={t("Stroke rate is not recorded by phone GPS.")} /></> : <><Chart title={t("Elevation")} unit={t("metres")} data={elevation.filter((_, index) => index % Math.max(1, Math.ceil(elevation.length / 40)) === 0 || index === elevation.length - 1).map(point => ({ label: `${number(point.km, locale)} km`, value: point.value }))} format={value => `${number(value, locale, 0)} m`} empty={t("No GPS elevation data.")} /><section className="bg-surface px-3.5 text-sm"><div className="flex justify-between border-b border-line py-2.5"><span className="text-muted">{t("Start altitude")}</span><strong>{startAltitude == null ? "—" : `${number(startAltitude, locale, 0)} m`}</strong></div><div className="flex justify-between py-2.5"><span className="text-muted">{t("Elevation loss")}</span><strong>{elevation.length ? `${number(loss, locale, 0)} m` : "—"}</strong></div></section></>}
    </> : <>
      {!selected.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center"><h2 className="font-semibold">{t(`No ${plural} in this period`)}</h2><p className="text-sm text-muted">{t(`Your ${noun} trends will show here after a session.`)}</p><Link to={rowing ? "/row-tracker" : "/hike-tracker"} state={{ returnTo: rowing ? "/insights/rowing" : "/insights/hiking" }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t(`Start a ${noun}`)}</Link></section>}
      <DistanceChart walks={selected} range={range} until={until} activity={rowing ? "row" : "hike"} />
      {rowing ? <Chart title={t("Split over time")} unit={t("min /500 m")} data={periodBuckets.map(bucket => { const good = bucket.entries.filter(entry => km(entry) > 0 && seconds(entry) > 0); const d = good.reduce((sum, entry) => sum + km(entry), 0); return { label: bucket.label, value: d ? good.reduce((sum, entry) => sum + seconds(entry), 0) / (d * 2) : NaN }; })} format={value => duration(Math.round(value))} empty={t("No split data in this period.")} /> : <Chart title={t("Elevation gain over time")} unit={t("metres")} kind="bar" data={periodBuckets.map(bucket => ({ label: bucket.label, value: bucket.entries.some(entry => entry.elevationM != null) ? bucket.entries.reduce((sum, entry) => sum + Number(entry.elevationM ?? 0), 0) : NaN }))} format={value => `${number(value, locale, 0)} m`} empty={t("No elevation gain data in this period.")} />}
      <section className="min-w-0 bg-surface p-3.5"><div className="flex justify-between gap-2"><h2 className="font-semibold">{t(rowing ? "Your courses" : "Your trails")}</h2><span className="text-xs text-muted">{t(rowing ? "Most rowed" : "Most hiked")}</span></div><p className="mt-1 text-xs text-muted">{t("Grouped by saved session name")}</p>{topCourses.length ? <div className="mt-3 divide-y divide-line">{topCourses.map(([title, group]) => <div key={title} className="flex items-center gap-3 py-2.5"><span className="grid size-9 shrink-0 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={sport} size={19} /></span><div className="min-w-0 flex-1"><strong className="block truncate text-sm">{title}</strong><span className="text-xs text-muted">{number(group.reduce((sum, entry) => sum + km(entry), 0) / group.length, locale)} km {t("average")}</span></div><strong className="shrink-0 text-xs">{group.length} {t(rowing ? group.length === 1 ? "session" : "sessions" : group.length === 1 ? "hike" : "hikes")}</strong></div>)}</div> : <p className="mt-3 bg-canvas p-3.5 text-sm text-muted">{t(rowing ? "No courses yet." : "No trails yet.")}</p>}</section>
      <section className="min-w-0 bg-surface p-3.5"><h2 className="font-semibold">{t("Best efforts")}</h2><table className="mt-3 w-full text-sm tabular-nums"><thead className="text-xs text-muted"><tr><th className="pb-2 text-left font-normal">{t("Record")}</th><th className="pb-2 text-center font-normal">{t("Result")}</th><th className="pb-2 text-right font-normal">{t("Date")}</th></tr></thead><tbody className="divide-y divide-line">{best.map(([label, value, date]) => <tr key={label}><th className="py-2.5 text-left font-semibold">{t(label)}</th><td className="text-center font-semibold">{value}</td><td className="text-right text-xs text-muted">{date ? dateLabel(localDateKey(date), locale, range === "1Y" || range === "All time") : "—"}</td></tr>)}</tbody></table></section>
    </>}
    <InsightHabitTracker dates={entries.map(entry => localDateKey(entry.date))} until={until} range={range} />
    <button type="button" disabled={!selected.length} onClick={() => exportRows(selected, from, until, sport)} className="inline-flex min-h-11 items-center justify-center gap-2 font-semibold enabled:bg-action enabled:text-on-bright disabled:bg-soft disabled:text-muted"><Download size={17} />{t("Export report")}</button>
  </div>;
}

export const HikingInsights = ({ entries, until }: { entries: Entry[]; until: string }) => <HikingRowingInsights entries={entries} until={until} sport="HIKING" />;
export const RowingInsights = ({ entries, until }: { entries: Entry[]; until: string }) => <HikingRowingInsights entries={entries} until={until} sport="ROWING" />;
