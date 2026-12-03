import { StreakBadge } from "../../components/common/StreakBadge";
import { WeightGoal } from "../auth/WeightGoal";
import { localDateKey } from "../../lib/dates";
import { DateRangeChart } from "../../components/common/DateRangeChart";
import { useState } from "react";
import { ChartNoAxesCombined, Layers3 } from "lucide-react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { prettyDate, todayKey } from "../../lib/api";
import { activityLabel } from "../../lib/activity-types";

export type RunningReport = { runsCount: number; totalDistanceKm: number; totalDurationSeconds: number; averagePaceSecPerKm: number | null; entries: { id: string; ranAt: string; distanceKm: number; durationSeconds: number }[] };
export type OtherReport = { type: string; count: number; distanceKm: number; durationSeconds: number; entries: { id: string; date: string; distanceKm: number | null; durationSeconds: number | null }[] };
const pace = (value: number | null) => value == null ? "—" : `${Math.floor(Math.round(value) / 60)}:${String(Math.round(value) % 60).padStart(2, "0")}`;
export const RunningProgressReport = ({ report, until = todayKey() }: { report: RunningReport; until?: string }) => {
  const byDay = new Map<string, { distanceKm: number; durationSeconds: number }>();
  for (const run of report.entries) {
    const day = localDateKey(run.ranAt);
    const current = byDay.get(day) ?? { distanceKm: 0, durationSeconds: 0 };
    current.distanceKm += Number(run.distanceKm);
    current.durationSeconds += run.durationSeconds;
    byDay.set(day, current);
  }
  const dailyEntries = [...byDay].sort(([a], [b]) => a.localeCompare(b));
  return <div><dl className="mb-6 grid grid-cols-2 gap-x-4 gap-y-6 rounded-xl border border-line bg-surface p-5 sm:grid-cols-4 sm:gap-6 sm:p-6">{[{ label: "Runs", value: report.runsCount, unit: "" }, { label: "Total distance", value: report.totalDistanceKm.toFixed(1), unit: "km" }, { label: "Duration", value: Math.round(report.totalDurationSeconds / 60), unit: "min" }, { label: "Average pace", value: pace(report.averagePaceSecPerKm), unit: "/km" }].map((item) => <div className="min-w-0 text-center" key={item.label}><dt className="text-[11px] leading-relaxed text-muted sm:text-xs">{item.label}</dt><dd className="mt-2 text-[22px] font-semibold leading-tight tracking-tight tabular-nums">{item.label === "Weekly streak" ? <StreakBadge value={item.value} iconOnly /> : <>{item.value}<small className="ml-1 text-xs font-normal text-muted">{item.unit}</small></>}</dd></div>)}</dl><div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2"><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold">Distance over time</CardTitle></CardHeader><CardContent className="min-w-0 px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5"><DateRangeChart until={until} label="Run distance by date" unit="km" points={dailyEntries.map(([date, totals]) => ({ date, label: prettyDate(date), value: totals.distanceKm }))} /></CardContent></Card><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold">Pace over time</CardTitle><p className="text-xs text-muted">Lower is faster · Minutes per kilometre.</p></CardHeader><CardContent className="min-w-0 px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5"><DateRangeChart until={until} label="Run pace by date" unit="min/km" points={dailyEntries.filter(([, totals]) => totals.distanceKm > 0).map(([date, totals]) => ({ date, label: prettyDate(date), value: totals.durationSeconds / totals.distanceKm / 60 }))} /></CardContent></Card></div></div>;
};
export const OtherProgressReport = ({ reports, until = todayKey(), fixedSport }: { reports: OtherReport[]; until?: string; fixedSport?: string }) => {
  const [selectedSport, setSport] = useState("all");
  const sport = fixedSport ?? selectedSport;
  const filtered = reports;
  const selected = filtered.filter((report) => sport === "all" || report.type === sport);
  const entries = selected.flatMap((report) => report.entries).filter(entry => localDateKey(entry.date) <= until).sort((a, b) => a.date.localeCompare(b.date));
  const totalTime = entries.reduce((sum, entry) => sum + (entry.durationSeconds ?? 0), 0);
  const totalDistance = entries.reduce((sum, entry) => sum + Number(entry.distanceKm ?? 0), 0);
  const activeDays = new Set(entries.map((entry) => localDateKey(entry.date))).size;
  const hasDistance = !["YOGA", "OTHER", "all"].includes(sport);
  const dailyMinutes = new Map<string, number>();
  const dailyDistance = new Map<string, number>();
  const dailySessions = new Map<string, number>();
  entries.forEach((entry) => {
    const day = localDateKey(entry.date);
    dailyMinutes.set(day, (dailyMinutes.get(day) ?? 0) + (entry.durationSeconds ?? 0) / 60);
    dailyDistance.set(day, (dailyDistance.get(day) ?? 0) + Number(entry.distanceKm ?? 0));
    dailySessions.set(day, (dailySessions.get(day) ?? 0) + 1);
  });

  return <section className="w-full min-w-0 max-w-full space-y-5">
    {!fixedSport && <header className="mb-5 flex items-center justify-between gap-5"><div><h2 className="text-xl font-semibold tracking-tight">Activity progress</h2><p className="mt-1.75 text-xs leading-relaxed text-muted">Completed sessions · Through {prettyDate(until)}</p></div></header>}
    {!fixedSport && <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:thin]" aria-label="Choose activity">{[<button key="all" className="inline-flex min-h-11 shrink-0 items-center gap-1.75 rounded-lg border border-line px-3.25 py-2.5 text-xs text-muted hover:bg-soft hover:text-ink aria-pressed:bg-soft aria-pressed:text-ink" type="button" aria-pressed={sport === "all"} onClick={() => setSport("all")}><ActivityTypeIcon type="OTHER" size={18} />All</button>, ...reports.map((report) => <button className="inline-flex min-h-11 shrink-0 items-center gap-1.75 rounded-lg border border-line px-3.25 py-2.5 text-xs text-muted hover:bg-soft hover:text-ink aria-pressed:bg-soft aria-pressed:text-ink" key={report.type} type="button" aria-pressed={sport === report.type} onClick={() => setSport(report.type)}><ActivityTypeIcon type={report.type} size={16} />{activityLabel(report.type)}</button>)]}</div>}
    <dl className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-xl border border-line bg-surface p-5 sm:grid-cols-4 sm:gap-6 sm:p-6">{[
      { label: "Completed sessions", value: entries.length, unit: "" },
      { label: hasDistance ? "Total distance" : "Total duration", value: hasDistance ? totalDistance.toFixed(1) : Math.round(totalTime / 60).toLocaleString(), unit: hasDistance ? "km" : "min" },
      { label: hasDistance ? "Duration" : "Average session", value: Math.round((hasDistance ? totalTime : totalTime / Math.max(1, entries.length)) / 60).toLocaleString(), unit: "min" },
      { label: "Active days", value: activeDays, unit: "days" },
    ].map((item) => <div className="min-w-0 text-center" key={item.label}><dt className="text-[11px] leading-relaxed text-muted sm:text-xs">{item.label}</dt><dd className="mt-2 text-[22px] font-semibold leading-tight tracking-tight tabular-nums">{item.label === "Weekly streak" ? <StreakBadge value={item.value} iconOnly /> : <>{item.value}<small className="ml-1 text-xs font-normal text-muted">{item.unit}</small></>}</dd></div>)}</dl>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2"><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><ActivityTypeIcon type={sport} size={16} />{sport === "all" ? "Your activity rhythm" : `${activityLabel(sport)} over time`}</span></CardTitle><p className="text-xs text-muted">Total active minutes each day</p></CardHeader><CardContent className="min-w-0 px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5"><DateRangeChart until={until} label="Other activity minutes by date" unit="min" points={[...dailyMinutes].map(([day, value]) => ({ date: day, label: prettyDate(day), value }))} />{!entries.length && <p className="py-3 text-xs leading-[1.7] text-muted">Log an activity in Workouts to start this report.</p>}</CardContent></Card><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold">{hasDistance ? "Distance over time" : "Sessions over time"}</CardTitle><p className="text-xs text-muted">{hasDistance ? "Recorded distance each day" : "Completed sessions each day"}</p></CardHeader><CardContent className="min-w-0 px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5"><DateRangeChart until={until} bars={!hasDistance} label={hasDistance ? "Distance by date" : "Sessions by date"} unit={hasDistance ? "km" : "sessions"} points={[...(hasDistance ? dailyDistance : dailySessions)].map(([date, value]) => ({ date, label: prettyDate(date), value }))} /></CardContent></Card></div>
  </section>;
};

export type ActivitySummary = { totalSessions: number; totalDurationSeconds: number; totalDistanceKm: number; entries: { date: string; type: string }[] };
export const AllProgressReport = ({ report, until = todayKey() }: { report: ActivitySummary; until?: string }) => {
  const daily = new Map<string, number>();
  const sportCounts = new Map<string, number>();
  const entries = report.entries.filter(entry => localDateKey(entry.date) <= until);
  entries.forEach(entry => {
    const date = localDateKey(entry.date);
    daily.set(date, (daily.get(date) ?? 0) + 1);
    sportCounts.set(entry.type, (sportCounts.get(entry.type) ?? 0) + 1);
  });
  const breakdown = [...sportCounts].sort((a, b) => b[1] - a[1]);
  const monday = (day: string) => {
    const value = new Date(`${day}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
    return value.toISOString().slice(0, 10);
  };
  const weekStart = monday(until);
  const weeks = new Set([...daily.keys()].map(monday));
  const previousWeek = (week: string) => {
    const value = new Date(`${week}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() - 7);
    return value.toISOString().slice(0, 10);
  };
  let anchor = weeks.has(weekStart) ? weekStart : previousWeek(weekStart);
  let streak = 0;
  while (weeks.has(anchor)) { streak += 1; anchor = previousWeek(anchor); }
  const trainingDays = [...daily.keys()].filter(day => day >= weekStart).length;
  const monthSessions = entries.filter(entry => localDateKey(entry.date).slice(0, 7) === until.slice(0, 7)).length;
  const lastActivity = [...daily.keys()].sort().at(-1);
  const minutes = Math.round(report.totalDurationSeconds / 60);
  const loggedTime = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`;
  return <section className="w-full min-w-0 max-w-full space-y-5">
    <dl className="grid grid-cols-2 gap-6 rounded-xl border border-line bg-surface p-5 md:grid-cols-4 md:gap-x-6 md:gap-y-7 md:px-7 md:py-6">{[
      { label: "Sessions completed", value: report.totalSessions.toLocaleString(), unit: "" },
      { label: "Training time", value: loggedTime, unit: "" },
      { label: "Distance covered", value: report.totalDistanceKm.toFixed(1), unit: "km" },
      { label: "Days trained", value: daily.size, unit: "" },
      { label: "Sessions this month", value: monthSessions, unit: "" },
      { label: "Training days this week", value: trainingDays, unit: "days" },
      { label: "Weekly streak", value: streak, unit: streak === 1 ? "week" : "weeks" },
      { label: "Last activity", value: lastActivity ? prettyDate(lastActivity) : "Not yet", unit: "" },
    ].map(item => <div className="min-w-0 text-center" key={item.label}><dt className="text-[11px] leading-relaxed text-muted">{item.label}</dt><dd className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-1 font-semibold tracking-tight tabular-nums text-[clamp(20px,2vw,27px)]">{item.label === "Weekly streak" ? <StreakBadge value={item.value} iconOnly /> : <>{item.value}<small className="ml-1 text-[11px] font-normal text-muted">{item.unit}</small></>}</dd></div>)}</dl>
    <div className="my-5"><WeightGoal showEmpty showTimeline /></div>
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]"><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><ChartNoAxesCombined size={16} aria-hidden="true" />Activity over time</span></CardTitle><p className="text-xs text-muted">Completed sessions · Daily bars for short ranges, monthly totals for longer ranges.</p></CardHeader><CardContent className="flex min-w-0 flex-col px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5"><DateRangeChart bars until={until} label="Completed activities by date" unit="sessions" points={[...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, label: prettyDate(date), value }))} /></CardContent></Card>
    <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="px-4.5 pt-5 pb-3 md:px-6 md:pt-5.5 md:pb-3.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><Layers3 size={16} aria-hidden="true" />Training by activity</span></CardTitle><p className="text-xs text-muted">Your completed sessions by sport.</p></CardHeader><CardContent className="px-4.5 pt-0 pb-5 md:px-6 md:pb-5.5">{breakdown.length ? <ul className="mt-2 grid list-none gap-6 p-0">{breakdown.map(([type, count]) => <li key={type}><div className="mb-2.5 flex items-center justify-between gap-3.5 text-[13px]"><span className="inline-flex items-center gap-2.25"><ActivityTypeIcon type={type} size={16} /><strong className="text-[13px] font-medium">{activityLabel(type)}</strong></span><span className="flex items-baseline gap-3 tabular-nums">{count}<small className="min-w-6.75 text-right text-[10px] text-muted">{Math.round(count / Math.max(1, entries.length) * 100)}%</small></span></div><progress className="block h-1 w-full overflow-hidden rounded border-0 bg-soft accent-moss [&::-moz-progress-bar]:rounded [&::-moz-progress-bar]:bg-moss [&::-webkit-progress-bar]:rounded [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:rounded [&::-webkit-progress-value]:bg-moss" value={count} max={Math.max(1, entries.length)} aria-label={`${activityLabel(type)}: ${count} completed sessions`} /></li>)}</ul> : <p className="py-3 text-xs leading-[1.8] text-muted">Complete a session in Workouts to see your activity breakdown.</p>}</CardContent></Card></div>

  </section>;
};
