import { StreakBadge } from "../../components/common/StreakBadge";
import "./activity-report-cards.css";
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
export const RunningProgressReport = ({ report, until = todayKey() }: { report: RunningReport; until?: string }) => <div><dl className="training-report-metrics">{[{ label: "Runs", value: report.runsCount, unit: "" }, { label: "Total distance", value: report.totalDistanceKm.toFixed(1), unit: "km" }, { label: "Duration", value: Math.round(report.totalDurationSeconds / 60), unit: "min" }, { label: "Average pace", value: pace(report.averagePaceSecPerKm), unit: "/km" }].map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.label === "Weekly streak" ? <StreakBadge value={item.value} /> : <>{item.value}<small>{item.unit}</small></>}</dd></div>)}</dl><div className="all-progress-cards"><Card><CardHeader><CardTitle>Distance over time</CardTitle></CardHeader><CardContent><DateRangeChart until={until} label="Run distance by date" unit="km" points={report.entries.map((run) => ({ date: run.ranAt, label: prettyDate(run.ranAt), value: Number(run.distanceKm) }))} /></CardContent></Card><Card><CardHeader><CardTitle>Pace over time</CardTitle><p className="text-xs text-muted">Lower is faster · Minutes per kilometre.</p></CardHeader><CardContent><DateRangeChart until={until} label="Run pace by date" unit="min/km" points={report.entries.filter((run) => Number(run.distanceKm) > 0).map((run) => ({ date: run.ranAt, label: prettyDate(run.ranAt), value: run.durationSeconds / Number(run.distanceKm) / 60 }))} /></CardContent></Card></div></div>;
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

  return <section className={`other-progress-workspace ${fixedSport ? "single-sport-report" : ""}`}>
    {!fixedSport && <header className="other-progress-heading"><div><h2>Activity progress</h2><p>Completed sessions · Through {prettyDate(until)}</p></div></header>}
    {!fixedSport && <div className="other-sport-selector activity-pill-navigation" aria-label="Choose activity"><button type="button" aria-pressed={sport === "all"} onClick={() => setSport("all")}><ActivityTypeIcon type="OTHER" size={18} />All</button>{reports.map((report) => <button key={report.type} type="button" aria-pressed={sport === report.type} onClick={() => setSport(report.type)}><ActivityTypeIcon type={report.type} size={16} />{activityLabel(report.type)}</button>)}</div>}
    <dl className="training-report-metrics other-report-metrics">{[
      { label: "Completed sessions", value: entries.length, unit: "" },
      { label: hasDistance ? "Total distance" : "Total duration", value: hasDistance ? totalDistance.toFixed(1) : Math.round(totalTime / 60).toLocaleString(), unit: hasDistance ? "km" : "min" },
      { label: hasDistance ? "Duration" : "Average session", value: Math.round((hasDistance ? totalTime : totalTime / Math.max(1, entries.length)) / 60).toLocaleString(), unit: "min" },
      { label: "Active days", value: activeDays, unit: "days" },
    ].map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.label === "Weekly streak" ? <StreakBadge value={item.value} /> : <>{item.value}<small>{item.unit}</small></>}</dd></div>)}</dl>
    <div className="all-progress-cards"><Card><CardHeader><CardTitle><span className="app-icon-label"><ActivityTypeIcon type={sport} size={16} />{sport === "all" ? "Your activity rhythm" : `${activityLabel(sport)} over time`}</span></CardTitle><p className="text-xs text-muted">Total active minutes each day</p></CardHeader><CardContent><DateRangeChart until={until} label="Other activity minutes by date" unit="min" points={[...dailyMinutes].map(([day, value]) => ({ date: day, label: prettyDate(day), value }))} />{!entries.length && <p className="other-report-empty">Log an activity in Workouts to start this report.</p>}</CardContent></Card><Card><CardHeader><CardTitle>{hasDistance ? "Distance over time" : "Sessions over time"}</CardTitle><p className="text-xs text-muted">{hasDistance ? "Recorded distance each day" : "Completed sessions each day"}</p></CardHeader><CardContent><DateRangeChart until={until} bars={!hasDistance} label={hasDistance ? "Distance by date" : "Sessions by date"} unit={hasDistance ? "km" : "sessions"} points={[...(hasDistance ? dailyDistance : dailySessions)].map(([date, value]) => ({ date, label: prettyDate(date), value }))} /></CardContent></Card></div>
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
  return <section className="all-progress-report">
    <dl className="training-report-metrics all-progress-summary">{[
      { label: "Sessions completed", value: report.totalSessions.toLocaleString(), unit: "" },
      { label: "Training time", value: loggedTime, unit: "" },
      { label: "Distance covered", value: report.totalDistanceKm.toFixed(1), unit: "km" },
      { label: "Days trained", value: daily.size, unit: "" },
      { label: "Sessions this month", value: monthSessions, unit: "" },
      { label: "Training days this week", value: trainingDays, unit: "days" },
      { label: "Weekly streak", value: streak, unit: streak === 1 ? "week" : "weeks" },
      { label: "Last activity", value: lastActivity ? prettyDate(lastActivity) : "Not yet", unit: "" },
    ].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.label === "Weekly streak" ? <StreakBadge value={item.value} /> : <>{item.value}<small>{item.unit}</small></>}</dd></div>)}</dl>
    <div className="insights-weight-goal"><WeightGoal showEmpty showTimeline /></div>
    <div className="all-progress-cards"><Card className="all-progress-chart"><CardHeader><CardTitle><span className="app-icon-label"><ChartNoAxesCombined size={16} aria-hidden="true" />Activity over time</span></CardTitle><p className="text-xs text-muted">Completed sessions · Daily bars for short ranges, monthly totals for longer ranges.</p></CardHeader><CardContent><DateRangeChart bars until={until} label="Completed activities by date" unit="sessions" points={[...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, label: prettyDate(date), value }))} /></CardContent></Card>
    <Card className="all-progress-breakdown"><CardHeader><CardTitle><span className="app-icon-label"><Layers3 size={16} aria-hidden="true" />Training by activity</span></CardTitle><p className="text-xs text-muted">Your completed sessions by sport.</p></CardHeader><CardContent>{breakdown.length ? <ul>{breakdown.map(([type, count]) => <li key={type}><div className="all-progress-sport"><span><ActivityTypeIcon type={type} size={16} /><strong>{activityLabel(type)}</strong></span><span>{count}<small>{Math.round(count / Math.max(1, entries.length) * 100)}%</small></span></div><progress value={count} max={Math.max(1, entries.length)} aria-label={`${activityLabel(type)}: ${count} completed sessions`} /></li>)}</ul> : <p className="all-progress-empty">Complete a session in Workouts to see your activity breakdown.</p>}</CardContent></Card></div>

  </section>;
};
