import { InsightHabitTracker } from "./InsightHabitTracker";
import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { useDataRevision } from "../../lib/data-sync";
import { localDateKey } from "../../lib/dates";
import { activityLabel } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { BarChart } from "../../components/common/BarChart";
import { shiftDay, shiftMonth } from "./workout-analytics-data";
import type { RunningReport } from "./ActivityReports";
import { useRunPeriodMetrics } from "./use-run-period-metrics";

type Entry = { id?: string; date: string; type: string; distanceKm?: number | null; durationSeconds?: number | null };
type Lift = { label: string; maxWeight: number; progression: { date: string; maxWeight: number }[] };
type Range = "Today" | "1M" | "6M" | "1Y" | "All time";
const ranges: Range[] = ["Today", "1M", "6M", "1Y", "All time"];
const start = (until: string, range: Range) => range === "Today" ? until : range === "1M" ? until.slice(0, 7) + "-01" : range === "6M" ? shiftMonth(until, -5) : range === "1Y" ? until.slice(0, 4) + "-01-01" : "0000-01-01";
const time = (seconds: number) => seconds >= 3600 ? `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds % 3600 / 60)).padStart(2, "0")}m` : `${Math.round(seconds / 60)} min`;

export function AllActivityInsights({ entries, until, runs, lifts }: { entries: Entry[]; until: string; runs: RunningReport; lifts: Lift[] }) {
  const { t, locale } = useLanguage(); const { api } = useApi(); const revision = useDataRevision();
  const [range, setRange] = useState<Range>("Today");
  const [stepState, setStepState] = useState<{ date: string; steps: number } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api.request<{ data: { steps: number } }>(`/reports/steps?date=${until}`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setStepState({ date: until, steps: result.data.steps }); }).catch(() => {});
    return () => controller.abort();
  }, [api, until, revision]);
  const from = start(until, range);
  const selected = useMemo(() => entries.map(entry => ({ ...entry, date: localDateKey(entry.date) })).filter(entry => entry.date >= from && entry.date <= until), [entries, from, until]);
  const days = new Set(selected.map(entry => entry.date));
  const seconds = selected.reduce((sum, entry) => sum + Number(entry.durationSeconds ?? 0), 0);
  const km = selected.reduce((sum, entry) => sum + Number(entry.distanceKm ?? 0), 0);
  const n = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const groups = [...new Set(selected.map(entry => entry.type))].map(type => {
    const rows = selected.filter(entry => entry.type === type);
    return { type, rows, seconds: rows.reduce((sum, row) => sum + Number(row.durationSeconds ?? 0), 0), km: rows.reduce((sum, row) => sum + Number(row.distanceKm ?? 0), 0) };
  }).sort((a, b) => b.seconds - a.seconds);
  const runMetrics = useRunPeriodMetrics(range === "Today" ? [] : selected.filter(entry => entry.type === "RUN" && entry.id && runs.entries.some(run => run.id === entry.id && run.hasRoute)).map(entry => entry.id!));
  const fastest5 = runMetrics.rows.flatMap(row => row.efforts.filter(e => e.distanceKm === 5).map(e => ({ seconds: e.seconds, date: selected.find(item => item.id === row.id)?.date }))).sort((a, b) => a.seconds - b.seconds)[0];
  const longest = (type: string) => selected.filter(entry => entry.type === type && Number(entry.distanceKm) > 0).sort((a, b) => Number(b.distanceKm) - Number(a.distanceKm))[0];
  const deadlift = lifts.filter(lift => /^(barbell |conventional )?deadlift$/i.test(lift.label)).flatMap(lift => lift.progression.filter(p => p.date >= from && p.date <= until).map(p => ({ ...p, label: lift.label }))).sort((a, b) => b.maxWeight - a.maxWeight)[0];
  const records: { label: string; value: string; date?: string }[] = [["Longest ride", "CYCLING"], ["Longest hike", "HIKING"], ["Longest walk", "WALK"]].map(([label, type]) => {
    const entry = longest(type); return { label, value: entry ? `${n(Number(entry.distanceKm))} km` : "—", date: entry?.date };
  });
  records.push({ label: "Fastest 5 km run", value: fastest5 ? `${Math.floor(fastest5.seconds / 60)}:${String(Math.round(fastest5.seconds % 60)).padStart(2, "0")}` : "—", date: fastest5?.date });
  records.push({ label: "Heaviest deadlift", value: deadlift ? `${n(deadlift.maxWeight)} kg` : "—", date: deadlift?.date });
  const first = range === "All time" ? [...days].sort()[0] ?? until : from;
  const calendarDays = Math.round((Date.parse(until) - Date.parse(first)) / 86400000) + 1;
  const chartBuckets: { key: string; label: string; seconds: number }[] = [];
  if (range === "1M") {
    for (let cursor = from; cursor <= until;) {
      const weekday = (new Date(cursor + "T00:00:00Z").getUTCDay() + 6) % 7;
      const end = [shiftDay(cursor, 6 - weekday), until].sort()[0];
      chartBuckets.push({ key: cursor, label: `${Number(cursor.slice(-2))}–${Number(end.slice(-2))}`, seconds: selected.filter(e => e.date >= cursor && e.date <= end).reduce((s, e) => s + Number(e.durationSeconds ?? 0), 0) });
      cursor = shiftDay(end, 1);
    }
  } else if (range !== "Today") {
    for (let cursor = first.slice(0, 7); cursor <= until.slice(0, 7) && chartBuckets.length < 1200; cursor = shiftMonth(cursor + "-01", 1).slice(0, 7)) {
      chartBuckets.push({ key: cursor, label: new Date(cursor + "-01T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "2-digit", timeZone: "UTC" }), seconds: selected.filter(e => e.date.startsWith(cursor)).reduce((s, e) => s + Number(e.durationSeconds ?? 0), 0) });
    }
  }
  const dateText = (date?: string) => date ? new Date(date + "T12:00:00Z").toLocaleDateString(locale, { month: "short", day: "numeric", ...(range === "All time" ? { year: "numeric" } : {}), timeZone: "UTC" }) : "—";
  const exportReport = () => {
    const rows = [["Date", "Activity", "Duration (s)", "Distance (km)"], ...selected.map(e => [e.date, e.type, String(e.durationSeconds ?? ""), String(e.distanceKm ?? "")])];
    const csv = rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a");
    link.href = url; link.download = `laurdo-activities-${until}.csv`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="grid min-w-0 gap-3">
    <div><h2 className="mb-1.5 text-xs font-semibold text-muted">{t("Activity summary period")}</h2><div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t("Activity summary period")}>{ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)} className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft"}`}>{t(item)}</button>)}</div></div>
    <dl className="grid grid-cols-2 gap-3">{[["Activities", String(selected.length)], ["Time", time(seconds)], ["Distance", `${n(km)} km`], range === "Today" ? ["Steps", stepState?.date === until ? n(stepState.steps) : "—"] : ["Active days", `${days.size} / ${calendarDays}`]].map(([label, value]) => <div key={label} className="bg-surface p-4"><dt className="text-xs text-muted">{t(label)}</dt><dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd></div>)}</dl>
    {range === "Today" ? <section className="bg-surface p-4"><div className="flex justify-between"><h2 className="font-semibold">{t("Activities")}</h2><span className="text-xs text-muted">{dateText(until)}</span></div><div className="mt-2 divide-y divide-line">{selected.map((entry, index) => <div key={entry.id ?? index} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><strong>{t(activityLabel(entry.type))}</strong><small className="block text-muted">{entry.distanceKm ? `${n(entry.distanceKm)} km` : ""}</small></span><strong>{entry.durationSeconds ? time(entry.durationSeconds) : "—"}</strong></div>)}</div>{!selected.length && <p className="mt-3 text-sm text-muted">{t("No activities logged on this date.")}</p>}</section> : <section className="bg-surface p-4"><h2 className="font-semibold">{t("Time over time")}</h2><div className="mt-3"><BarChart label={t("Time over time")} unit={t("hours")} height={205} points={chartBuckets.map(bucket => ({ label: bucket.label, value: Math.round(bucket.seconds / 360) / 10 }))} /></div></section>}
    <section className="bg-surface p-4"><div className="flex justify-between"><h2 className="font-semibold">{t(range === "Today" ? "Time by activity" : "By activity")}</h2><span className="text-xs text-muted">{range === "Today" ? time(seconds) : t("Time")}</span></div>{groups.length ? <div className="mt-3 grid gap-3">{groups.map(group => <div key={group.type}><div className="flex justify-between gap-2 text-sm"><strong className="inline-flex items-center gap-2"><ActivityTypeIcon type={group.type} size={16} />{t(activityLabel(group.type))}</strong><strong>{time(group.seconds)}</strong></div><div className="mt-1 h-1.5 bg-soft"><div className="h-full bg-action" style={{ width: `${seconds ? group.seconds / seconds * 100 : 0}%` }} /></div><p className="mt-1 text-xs text-muted">{group.rows.length} {t("sessions")}{group.km ? ` · ${n(group.km)} km` : ""} · {seconds ? Math.round(group.seconds / seconds * 100) : 0}%</p></div>)}</div> : <p className="mt-3 text-sm text-muted">{t("No activity in this period.")}</p>}</section>
    <InsightHabitTracker dates={entries.map(entry => localDateKey(entry.date))} until={until} range={range} />
    {range !== "Today" && <section className="bg-surface p-4"><h2 className="font-semibold">{t("Best efforts")}</h2><table className="mt-3 w-full text-sm"><thead className="text-xs text-muted"><tr><th className="text-left">{t("Record")}</th><th>{t("Result")}</th><th className="text-right">{t("Date")}</th></tr></thead><tbody className="divide-y divide-line">{records.map(record => <tr key={record.label}><th className="py-2 text-left font-semibold">{t(record.label)}</th><td className="text-center">{record.value}</td><td className="text-right text-xs text-muted">{dateText(record.date)}</td></tr>)}</tbody></table></section>}
    <button type="button" disabled={!selected.length} onClick={exportReport} className="inline-flex min-h-11 items-center justify-center gap-2 bg-action font-semibold text-on-bright disabled:bg-soft disabled:text-muted"><Download size={17} />{t("Export report")}</button>
  </div>;
}
