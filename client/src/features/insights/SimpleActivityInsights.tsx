import { InsightHabitTracker } from "./InsightHabitTracker";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { BarChart } from "../../components/common/BarChart";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { useToday } from "../../lib/date-context";
import { localDateKey } from "../../lib/dates";
import { useLanguage } from "../../lib/language";
import { clockText } from "../run-tracker/gps-utils";
import { monthDays, runPeriodStart, type RunPeriod } from "./run-today-data";
import { shiftMonth } from "./workout-analytics-data";

type Sport = "SWIMMING" | "YOGA" | "OTHER";
type Range = "Today" | RunPeriod;
type Entry = { id: string; date: string; title?: string; distanceKm: number | null; durationSeconds: number | null; caloriesBurned?: number | null };
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];
const distance = (entry: Entry) => Number(entry.distanceKm ?? 0);
const durationSeconds = (entry: Entry) => Number(entry.durationSeconds ?? 0);
const day = (entry: Entry) => localDateKey(entry.date);
const duration = (value: number) => value >= 3600 ? `${Math.floor(value / 3600)}h ${String(Math.floor(value % 3600 / 60)).padStart(2, "0")}m` : clockText(value);

function csvReport(entries: Entry[], sport: Sport, from: string, until: string) {
  const totalTime = entries.reduce((sum, entry) => sum + durationSeconds(entry), 0);
  const rows = [
    [`${sport === "SWIMMING" ? "Swimming" : sport === "YOGA" ? "Yoga" : "Other activity"} summary`, from === "0000-01-01" ? "All time" : from, until],
    ["Sessions", String(entries.length)], ["Total duration (seconds)", String(totalTime)],
    ["Total distance (metres)", String(Math.round(entries.reduce((sum, entry) => sum + distance(entry), 0) * 1000))],
    [], ["Date", "Session", "Duration (seconds)", "Distance (metres)", "Estimated calories"],
    ...entries.map(entry => [day(entry), entry.title ?? "", String(entry.durationSeconds ?? ""), entry.distanceKm == null ? "" : String(Math.round(distance(entry) * 1000)), String(entry.caloriesBurned ?? "")]),
  ];
  const csv = rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url;
  link.download = `laurdo-${sport.toLowerCase()}-${from === "0000-01-01" ? "all" : from}-to-${until}.csv`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 bg-surface p-3.5"><p className="text-xs text-muted">{label}</p><strong className="mt-1.5 block text-2xl tracking-tight tabular-nums">{value}</strong></div>;
}

export function SimpleActivityInsights({ entries, until, sport }: { entries: Entry[]; until: string; sport: Sport }) {
  const { t, locale } = useLanguage();
  const today = useToday();
  const [range, setRange] = useState<Range>("Today");
  const swimming = sport === "SWIMMING";
  const name = swimming ? "swim" : sport === "YOGA" ? "yoga session" : "activity";
  const namePlural = swimming ? "swims" : sport === "YOGA" ? "yoga sessions" : "activities";
  const path = swimming ? "/swim-tracker" : `/log/session/new?type=${sport.toLowerCase()}`;
  const returnTo = `/insights/${sport.toLowerCase()}`;
  const from = range === "Today" ? until : runPeriodStart(until, range);
  const selected = useMemo(() => entries.filter(entry => day(entry) >= from && day(entry) <= until)
    .sort((a, b) => b.date.localeCompare(a.date)), [entries, from, until]);
  const totalSeconds = selected.reduce((sum, entry) => sum + durationSeconds(entry), 0);
  const totalMetres = selected.reduce((sum, entry) => sum + distance(entry) * 1000, 0);
  const days = new Set(selected.map(entry => day(entry))).size;
  const tracked = selected.filter(entry => distance(entry) > 0 && durationSeconds(entry) > 0);
  const trackedSeconds = tracked.reduce((sum, entry) => sum + durationSeconds(entry), 0);
  const trackedMetres = tracked.reduce((sum, entry) => sum + distance(entry) * 1000, 0);
  const pace = trackedMetres ? trackedSeconds / (trackedMetres / 100) : null;
  const maxDistance = [...selected].sort((a, b) => distance(b) - distance(a))[0];
  const maxTime = [...selected].sort((a, b) => durationSeconds(b) - durationSeconds(a))[0];
  const averageTime = selected.length ? Math.round(totalSeconds / selected.length) : 0;
  const chartDays = range === "Today" ? [until] : range === "1M" ? monthDays(until).filter(date => date <= until) : [];
  const buckets = chartDays.length ? chartDays.map(date => ({ key: date, label: date, entries: selected.filter(entry => day(entry) === date) })) : (() => {
    const firstMonth = range === "6M" ? shiftMonth(until, -5).slice(0, 7) : range === "1Y" ? `${until.slice(0, 4)}-01` : selected.map(entry => day(entry).slice(0, 7)).sort()[0] ?? until.slice(0, 7);
    const months: { key: string; label: string; entries: Entry[] }[] = [];
    for (let month = firstMonth; month <= until.slice(0, 7) && months.length < 1200; month = shiftMonth(`${month}-01`, 1).slice(0, 7)) {
      months.push({ key: month, label: month, entries: selected.filter(entry => day(entry).slice(0, 7) === month) });
    }
    if (range !== "All time" || months.length <= 24) return months;
    const years = new Map<string, { key: string; label: string; entries: Entry[] }>();
    months.forEach(month => { const key = month.key.slice(0, 4); const bucket = years.get(key) ?? { key, label: key, entries: [] }; bucket.entries.push(...month.entries); years.set(key, bucket); });
    return [...years.values()];
  })();
  const chartPoints = buckets.map(bucket => ({ date: bucket.key.length === 4 ? `${bucket.key}-01-01` : bucket.key.length === 7 ? `${bucket.key}-01` : bucket.key,
    label: bucket.label, value: swimming ? Math.round(bucket.entries.reduce((sum, entry) => sum + distance(entry) * 1000, 0)) :
      Math.round(bucket.entries.reduce((sum, entry) => sum + durationSeconds(entry), 0) / 60) }));
  const recent = selected.slice(0, 5);
  const practiceCounts = new Map<string, number>();
  if (!swimming) selected.forEach(entry => { const title = entry.title?.trim() || (sport === "YOGA" ? "Yoga" : "Other activity"); practiceCounts.set(title, (practiceCounts.get(title) ?? 0) + 1); });
  const topPractice = [...practiceCounts].sort((a, b) => b[1] - a[1])[0];
  return <div className="grid min-w-0 gap-3">
    <div><h2 id="simple-activity-period" className="mb-1.5 text-xs font-semibold text-muted">{t(`${swimming ? "Swimming" : sport === "YOGA" ? "Yoga" : "Other activity"} summary period`)}</h2>
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="simple-activity-period">{ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)} className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}</div></div>
    <div className="grid grid-cols-2 gap-3">
      <Metric label={t(swimming ? "Distance" : "Sessions")} value={swimming ? `${Math.round(totalMetres).toLocaleString(locale)} m` : String(selected.length)} />
      <Metric label={t(swimming ? "Swims" : "Time")} value={swimming ? String(selected.length) : duration(totalSeconds)} />
      <Metric label={t(swimming ? "Time" : "Active days")} value={swimming ? duration(totalSeconds) : String(days)} />
      <Metric label={t(swimming ? "Avg pace /100 m" : "Avg session")} value={swimming ? pace == null ? "—" : duration(Math.round(pace)) : selected.length ? duration(averageTime) : "—"} />
    </div>
    {!selected.length && <section className="grid justify-items-center gap-2 bg-surface p-3.5 text-center"><div className="grid size-12 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={sport} size={23} /></div><h2 className="font-semibold">{t(range === "Today" ? until === today ? `No ${name} today` : `No ${name} on this date` : `No ${namePlural} in this period`)}</h2><p className="text-sm text-muted">{t(`Your ${name} history will appear here after you record a session.`)}</p><Link to={path} state={{ returnTo }} className="flex min-h-11 w-full items-center justify-center bg-action font-semibold text-on-bright">{t(swimming ? "Start a swim" : sport === "YOGA" ? "Log yoga" : "Log activity")}</Link></section>}
    {selected.length > 0 && <>
      <section className="min-w-0 bg-surface p-3.5"><div className="flex items-center justify-between"><h2 className="font-semibold">{t(swimming ? "Distance over time" : "Practice time over time")}</h2><span className="text-xs text-muted">{swimming ? "m" : "min"}</span></div><div className="mt-3"><BarChart label={t(swimming ? "Swimming distance by date" : "Activity minutes by date")} unit={swimming ? "m" : "min"} points={chartPoints} height={205} /></div></section>
      <section className="min-w-0 bg-surface p-3.5"><h2 className="font-semibold">{t("Highlights")}</h2><dl className="mt-2 divide-y divide-line text-sm">
        {swimming && <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{t("Longest swim")}</dt><dd className="font-semibold">{maxDistance && distance(maxDistance) > 0 ? `${Math.round(distance(maxDistance) * 1000).toLocaleString(locale)} m` : "—"}</dd></div>}
        <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{t(swimming ? "Longest time" : "Longest session")}</dt><dd className="font-semibold">{maxTime && durationSeconds(maxTime) > 0 ? duration(durationSeconds(maxTime)) : "—"}</dd></div>
        {!swimming && <div className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{t("Most frequent practice")}</dt><dd className="max-w-[55%] truncate font-semibold">{topPractice?.[0] ?? "—"}</dd></div>}
      </dl></section>
      <section className="min-w-0 bg-surface p-3.5"><h2 className="font-semibold">{t("Recent sessions")}</h2><div className="mt-2 divide-y divide-line">{recent.map(entry => <Link key={entry.id} to={`/activities/workout/${encodeURIComponent(entry.id)}`} state={{ returnTo }} className="flex min-h-14 items-center justify-between gap-3 py-2.5 text-sm hover:text-accent"><span className="min-w-0"><strong className="block truncate">{entry.title || (swimming ? "Swimming" : sport === "YOGA" ? "Yoga" : "Other activity")}</strong><small className="text-xs text-muted">{new Date(`${day(entry)}T12:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</small></span><span className="shrink-0 font-semibold tabular-nums">{swimming && distance(entry) > 0 ? `${Math.round(distance(entry) * 1000)} m · ` : ""}{duration(durationSeconds(entry))}</span></Link>)}</div></section>
    </>}
    <InsightHabitTracker dates={entries.map(entry => day(entry))} until={until} range={range} />
    <button type="button" disabled={!selected.length} onClick={() => csvReport(selected, sport, from, until)} className="inline-flex min-h-11 items-center justify-center gap-2 font-semibold enabled:bg-action enabled:text-on-bright disabled:bg-soft disabled:text-muted"><Download size={17} />{t("Export report")}</button>
  </div>;
}
