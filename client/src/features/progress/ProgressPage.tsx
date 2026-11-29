import "./activity-report-cards.css";
import { StreakBadge } from "../../components/common/StreakBadge";
import { localDateKey } from "../../lib/dates";
import { useReportDate } from "../../lib/date-context";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityTypes } from "../../lib/activity-types";
import { useDataRevision } from "../../lib/data-sync";
import { AllProgressReport, type ActivitySummary, RunningProgressReport, OtherProgressReport, type RunningReport, type OtherReport } from "./ActivityReports";
import { DailyMovementSummary } from "./DailyMovementSummary";
import { StepsHistory } from "../runs/StepsHistory";
import { Layers3, Trophy, Dumbbell, CalendarDays } from "lucide-react";
import { DateRangeChart } from "../../components/common/DateRangeChart";
import { type Nutrition } from "./NutritionSection";
import { useCallback, useEffect, useRef, useState } from "react";
import { Feedback } from "../../components/common/Feedback";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { useApi } from "../../lib/api-context";
import { todayKey, prettyDate } from "../../lib/api";

type Progress = {
  activitySummary: ActivitySummary;
  date: string;
  weeklyTrainingVolume: { from: string; to: string; totalSets: number; muscleGroups: { category: string; label: string; totalSets: number; sessionsCount: number }[] };
  overallWorkoutTotals: { totalWorkouts: number; totalSets: number; totalReps: number; totalVolume: number };
  movementFocusAnalytics: Record<string, { label: string; maxWeight: number; totalVolume: number; sessionsCount: number; totalSets: number; totalReps: number; progression: { workoutId: string; date: string; maxWeight: number; totalVolume: number; totalSets: number; totalReps: number }[] }>;
  muscleVolume: { category: string; label: string; totalVolume: number; sessionsCount: number; totalSets: number; totalReps: number }[];
  dailyNutrition: Nutrition;
  nutritionHistory: { from: string; to: string; days: number; totals: Record<string, number>; averages: Record<string, number>; entries: Nutrition[] };
  otherActivitySummary: OtherReport[];
  runSummary: RunningReport & { runsCount: number; totalDistanceKm: number; totalDurationSeconds: number; totalCaloriesBurned: number; averagePaceSecPerKm: number | null; entries: RunningReport["entries"] };
  habitSummary: { totalHabits: number; completedToday: number; activeDays: number; currentStreak: number; longestStreak: number; totalCompletions: number; completionRate: number };
};

export const ProgressPage = () => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const requestId = useRef(0);
  const [section, setSection] = useState("all");
  const [lift, setLift] = useState("BENCH_PRESS");
  const [date, setDate] = useReportDate();
  const [report, setReport] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (day = date) => {
    const currentRequest = ++requestId.current;
    setLoading(true); setError(null);
    try {
      const result = await api.request<{ data: Progress }>(`/reports/progress?date=${encodeURIComponent(day)}`);
      if (currentRequest === requestId.current) setReport(result.data);
    } catch (err) { if (currentRequest === requestId.current) setError(err instanceof Error ? err.message : "Could not load progress"); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, date]);
  useEffect(() => { void load(date); }, [load, dataRevision]);

  const gymDates = (report?.activitySummary.entries ?? []).filter(entry => entry.type === "GYM" && localDateKey(entry.date) <= date).map(entry => localDateKey(entry.date)).sort();
  const monday = (day: string) => {
    const value = new Date(`${day}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
    return value.toISOString().slice(0, 10);
  };
  const previousWeek = (week: string) => {
    const value = new Date(`${week}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() - 7);
    return value.toISOString().slice(0, 10);
  };
  const weekStart = monday(date);
  const gymWeeks = new Set(gymDates.map(monday));
  let streakWeek = gymWeeks.has(weekStart) ? weekStart : previousWeek(weekStart);
  let weeklyStreak = 0;
  while (gymWeeks.has(streakWeek)) { weeklyStreak += 1; streakWeek = previousWeek(streakWeek); }
  const monthWorkouts = gymDates.filter(day => day.slice(0, 7) === date.slice(0, 7)).length;
  const weekTrainingDays = new Set(gymDates.filter(day => day >= weekStart)).size;
  const lastWorkout = gymDates.at(-1);
  const focusEntries = Object.entries(report?.movementFocusAnalytics ?? {});
  const maxMuscleVolume = Math.max(1, ...(report?.weeklyTrainingVolume?.muscleGroups?.map((item) => item.totalSets) ?? []));
  const selectedLift = report?.movementFocusAnalytics[lift];
  let best = 0;
  const prPoints = (selectedLift?.progression ?? []).map((entry) => {
    best = Math.max(best, entry.maxWeight);
    return { date: entry.date, label: prettyDate(entry.date), value: best };
  });
  return <div className="progress-page minimal-progress-page">
    <header className="progress-heading"><div><h1>Insights</h1><p>Your training, at a glance.</p></div><div className="progress-date-bar" role="group" aria-label="Report date"><Field label="Date" type="date" value={date} onChange={(event) => { if (event.target.value) { setDate(event.target.value); } }} /><Button variant="outline" onClick={() => setDate(todayKey())}><CalendarDays size={15} aria-hidden="true" />Today</Button></div></header>
    <div className="workout-sport-filters progress-sport-filters activity-pill-navigation" aria-label="Insights activity type">{[{ id: "all", label: "All" }, ...activityTypes.filter(type => type.id !== "WALK").flatMap(type => type.id === "RUN" ? [type, { id: "STEPS", label: "Steps" }] : [type])].map((tab) => <button key={tab.id} type="button" aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}>{tab.id === "all" ? <Layers3 size={15} aria-hidden="true" /> : tab.id === "STEPS" ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 20h6v-6h6V8h6V3" /></svg> : <ActivityTypeIcon type={tab.id} size={15} />}{tab.label}</button>)}</div>
    <Feedback error={error} loading={loading} />
    {report && section === "all" && <AllProgressReport until={date} report={report.activitySummary} />}
    {report && section === "GYM" && <div className="strength-workspace">
      <dl className="training-report-metrics gym-progress-summary">{[
        { label: "Completed workouts", value: report.overallWorkoutTotals.totalWorkouts, unit: "" },
        { label: "Weekly sets", value: report.weeklyTrainingVolume?.totalSets ?? 0, unit: "sets" },
        { label: "Workouts this month", value: monthWorkouts, unit: "" },
        { label: "Training days this week", value: weekTrainingDays, unit: "days" },
        { label: "Weekly streak", value: weeklyStreak, unit: weeklyStreak === 1 ? "week" : "weeks" },
        { label: "Last workout", value: lastWorkout ? prettyDate(lastWorkout) : "Not yet", unit: "" },
      ].map(item => item.label === "Last workout" ? <div key={item.label} className="insight-last-workout"><dt>Last workout</dt><dd>{lastWorkout ? <time dateTime={lastWorkout}>{new Date(`${lastWorkout}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time> : <span>No workouts yet</span>}</dd></div> : <div key={item.label}><dt>{item.label}</dt><dd>{item.label === "Weekly streak" ? <StreakBadge value={item.value} /> : <>{item.value}<small>{item.unit}</small></>}</dd></div>)}</dl>
      <div className="all-progress-cards gym-progress-cards"><Card className="strength-pr"><CardHeader><CardTitle><span className="app-icon-label"><Trophy size={16} aria-hidden="true" />Personal records</span></CardTitle><p className="text-xs text-muted">Choose a lift to see your best weight over time.</p></CardHeader><CardContent>
        <div className="lift-selector" aria-label="Choose a movement">{focusEntries.map(([key, item]) => <button type="button" key={key} aria-pressed={lift === key} onClick={() => setLift(key)} className={lift === key ? "selected" : ""}>{item.label}</button>)}</div>
        {selectedLift && <><div className="pr-highlight"><div><p className="pr-highlight-label">{selectedLift.label} · Personal best</p><strong className="text-3xl font-bold tracking-tight">{selectedLift.maxWeight}<small className="ml-1 text-sm font-normal text-muted">kg</small></strong></div><p className="pr-session-count">{selectedLift.sessionsCount} sessions</p></div><DateRangeChart until={date} key={lift} label={`${selectedLift.label} personal record progression`} unit="kg" points={prPoints} />
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-black/10 pt-4">{[["Sets", selectedLift.totalSets], ["Reps", selectedLift.totalReps], ["Volume (kg)", Math.round(selectedLift.totalVolume).toLocaleString()]].map(([label, value]) => <div key={label}><p className="text-[11px] text-muted">{label}</p><strong className="mt-1 block text-sm">{value}</strong></div>)}</div></>}
      </CardContent></Card>
      <Card className="strength-muscles"><CardHeader><CardTitle><span className="app-icon-label"><Dumbbell size={16} aria-hidden="true" />Weekly sets by muscle</span></CardTitle><p className="text-xs text-muted">{report.weeklyTrainingVolume?.from} — {report.weeklyTrainingVolume?.to}</p></CardHeader><CardContent><div className="muscle-column-chart" aria-label="Weekly sets by muscle">{(report.weeklyTrainingVolume?.muscleGroups ?? []).map((item) => <div className="muscle-column" key={item.category}><strong>{item.totalSets}<small>sets</small></strong><div className="muscle-column-track"><div style={{ height: `${item.totalSets / maxMuscleVolume * 100}%` }} role="img" aria-label={`${item.label}: ${item.totalSets} sets from ${item.sessionsCount} sessions`} /></div><span>{item.label}</span><small>{item.sessionsCount} sessions</small></div>)}</div></CardContent></Card></div>

    </div>}
    {report && section === "RUN" && <RunningProgressReport until={date} report={report.runSummary} />}
    {report && !["all", "GYM", "RUN", "STEPS"].includes(section) && <OtherProgressReport key={section} reports={report.otherActivitySummary ?? []} until={date} fixedSport={section} />}
    {report && section === "STEPS" && <section className="other-steps-section"><DailyMovementSummary date={date} /><StepsHistory revision={dataRevision} showGoalProgress={false} until={date} /></section>}

  </div>;
};
