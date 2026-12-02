import { InsightExercisePicker, type InsightExercise } from "./InsightExercisePicker";
import { notify } from "../../lib/notifications";
import { StepsIcon } from "../../components/common/StepsIcon";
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
import { Layers3, Trophy, Dumbbell, CalendarDays, Plus, MoreHorizontal, Trash2 } from "lucide-react";
import { DateRangeChart } from "../../components/common/DateRangeChart";
import { type Nutrition } from "./NutritionSection";
import { useCallback, useEffect, useRef, useState } from "react";
import { Feedback } from "../../components/common/Feedback";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { useApi } from "../../lib/api-context";
import { todayKey, prettyDate } from "../../lib/api";
import { useNavigate, useParams } from "react-router-dom";

type RepPoint = { workoutId: string; date: string; totalReps: number };
type LiftAnalytics = { repProgression?: RepPoint[]; label: string; matchedExercises?: string[]; supportedExercises?: string[]; maxWeight: number; totalVolume: number; sessionsCount: number; totalSets: number; totalReps: number; progression: { workoutId: string; date: string; maxWeight: number; totalVolume: number; totalSets: number; totalReps: number }[] };
type Progress = {
  activitySummary: ActivitySummary;
  date: string;
  weeklyTrainingVolume: { from: string; to: string; totalSets: number; muscleGroups: { category: string; label: string; totalSets: number; sessionsCount: number }[] };
  overallWorkoutTotals: { totalWorkouts: number; totalSets: number; totalReps: number; totalVolume: number };
  movementFocusAnalytics: Record<string, LiftAnalytics>;
  exerciseAnalytics?: (LiftAnalytics & { id: string })[];
  muscleVolume: { category: string; label: string; totalVolume: number; sessionsCount: number; totalSets: number; totalReps: number }[];
  dailyNutrition: Nutrition;
  nutritionHistory: { from: string; to: string; days: number; totals: Record<string, number>; averages: Record<string, number>; entries: Nutrition[] };
  otherActivitySummary: OtherReport[];
  runSummary: RunningReport & { runsCount: number; totalDistanceKm: number; totalDurationSeconds: number; totalCaloriesBurned: number; averagePaceSecPerKm: number | null; entries: RunningReport["entries"] };
  habitSummary: { totalHabits: number; completedToday: number; activeDays: number; currentStreak: number; longestStreak: number; totalCompletions: number; completionRate: number };
};

export const ProgressPage = () => {
  const { api, user } = useApi();
  const [choosingExercise, setChoosingExercise] = useState(false);
  const [exerciseCatalog, setExerciseCatalog] = useState<InsightExercise[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const trackingKey = `laurdo.insight-exercises.${user?.id ?? "guest"}`;
  const [trackedExercises, setTrackedExercises] = useState<InsightExercise[]>(() => {
    try { const value: unknown = JSON.parse(localStorage.getItem(trackingKey) ?? "[]"); return Array.isArray(value) ? value.filter((item): item is InsightExercise => Boolean(item && typeof item.id === "string" && typeof item.name === "string")) : []; } catch { return []; }
  });
  const saveTracked = (next: InsightExercise[]) => {
    setTrackedExercises(next);
    try { localStorage.setItem(trackingKey, JSON.stringify(next)); } catch { notify.info("Exercise choices will be kept for this session only."); }
  };
  useEffect(() => {
    if (!choosingExercise) return;
    let active = true; setCatalogLoading(true); setCatalogError("");
    api.request<{ data: InsightExercise[] }>("/exercises").then(result => { if (active) setExerciseCatalog(result.data); }).catch(() => { if (active) setCatalogError("Could not load the library. Previously logged exercises are still available below."); }).finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, [api, choosingExercise]);
  const dataRevision = useDataRevision();
  const requestId = useRef(0);
  const navigate = useNavigate();
  const { section: sectionPath } = useParams();
  const sectionId = sectionPath === "runs" ? "RUN" : sectionPath?.toUpperCase();
  const section = sectionId === "STEPS" || activityTypes.some(type => type.id === sectionId && type.id !== "WALK") ? sectionId! : "all";
  const setSection = (next: string) => navigate(next === "all" ? "/insights" : `/insights/${next === "RUN" ? "runs" : next.toLowerCase()}`);
  const [lift, setLift] = useState("BENCH_PRESS");
  const [recordMetric, setRecordMetric] = useState<"weight" | "reps" | "auto">("auto");
  useEffect(() => setRecordMetric("auto"), [lift]);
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
  const selectedExercise = trackedExercises.find(item => `exercise:${item.id}` === lift);
  const selectedLift: LiftAnalytics | undefined = selectedExercise ? (report?.exerciseAnalytics?.find(item => item.id === selectedExercise.id) ?? { label: selectedExercise.name, supportedExercises: [selectedExercise.name], maxWeight: 0, totalVolume: 0, sessionsCount: 0, totalSets: 0, totalReps: 0, progression: [] }) : report?.movementFocusAnalytics[lift];
  const exerciseChoices = new Map<string, InsightExercise>(exerciseCatalog.map(item => [item.id, item]));
  for (const item of report?.exerciseAnalytics ?? []) exerciseChoices.set(item.id, { id: item.id, name: item.label, sessionsCount: item.sessionsCount });
  const showReps = Boolean(selectedExercise) && (recordMetric === "reps" || (recordMetric === "auto" && !selectedLift?.maxWeight));
  const dailyBest = new Map<string, number>();
  if (showReps) {
    for (const entry of selectedLift?.repProgression ?? []) {
      const day = entry.date.slice(0, 10);
      dailyBest.set(day, (dailyBest.get(day) ?? 0) + entry.totalReps);
    }
  } else {
    for (const entry of selectedLift?.progression ?? []) {
      if (entry.maxWeight > 0) dailyBest.set(entry.date.slice(0, 10), Math.max(dailyBest.get(entry.date.slice(0, 10)) ?? 0, entry.maxWeight));
    }
  }
  const recordValue = showReps ? Math.max(0, ...dailyBest.values()) : selectedLift?.maxWeight ?? 0;
  let best = 0;
  const prPoints = [...dailyBest].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => {
    best = Math.max(best, value);
    return { date: day, label: prettyDate(day), value: showReps ? value : best };
  });
  return <div className="progress-page minimal-progress-page">
    <header className="progress-heading"><div><h1>Insights</h1><p>Your training, at a glance.</p></div><div className="progress-date-bar" role="group" aria-label="Report date"><Field label="Date" type="date" value={date} onChange={(event) => { if (event.target.value) { setDate(event.target.value); } }} /><Button variant="outline" onClick={() => setDate(todayKey())}><CalendarDays size={15} aria-hidden="true" />Today</Button></div></header>
    <div className="workout-sport-filters progress-sport-filters activity-pill-navigation" aria-label="Insights activity type">{[{ id: "all", label: "All" }, ...activityTypes.filter(type => type.id !== "WALK").flatMap(type => type.id === "RUN" ? [type, { id: "STEPS", label: "Steps" }] : [type])].map((tab) => <button key={tab.id} type="button" aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}>{tab.id === "all" ? <Layers3 size={15} aria-hidden="true" /> : tab.id === "STEPS" ? <StepsIcon size={18} /> : <ActivityTypeIcon type={tab.id} size={15} />}{tab.label}</button>)}</div>
    <Feedback error={error} loading={loading} />
    {choosingExercise && <InsightExercisePicker exercises={[...exerciseChoices.values()].sort((a, b) => a.name.localeCompare(b.name))} selected={trackedExercises.map(item => item.id)} loading={catalogLoading} error={catalogError} onClose={() => setChoosingExercise(false)} onChoose={exercise => { if (!trackedExercises.some(item => item.id === exercise.id)) saveTracked([...trackedExercises, { id: exercise.id, name: exercise.name }]); setLift(`exercise:${exercise.id}`); setChoosingExercise(false); }} />}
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
      <div className="all-progress-cards gym-progress-cards"><Card className="strength-pr"><CardHeader><CardTitle><span className="app-icon-label"><Trophy size={16} aria-hidden="true" />Personal records</span></CardTitle><p className="text-xs text-muted">Choose a lift below, or add your own exercise to track weight or daily reps.</p></CardHeader><CardContent>
        <div className="lift-selector" aria-label="Choose a movement">{focusEntries.map(([key, item]) => <button type="button" key={key} aria-pressed={lift === key} onClick={() => setLift(key)} className={lift === key ? "selected" : ""}>{item.label}</button>)}{trackedExercises.map(exercise => <span className="insight-tracked-exercise" key={exercise.id}><button type="button" aria-pressed={lift === `exercise:${exercise.id}`} className={lift === `exercise:${exercise.id}` ? "selected" : ""} onClick={() => setLift(`exercise:${exercise.id}`)}>{exercise.name}</button><details className="insight-exercise-menu" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}><summary aria-label={`Options for ${exercise.name}`} title="Exercise options"><MoreHorizontal size={15} /></summary><div><button type="button" onClick={() => { saveTracked(trackedExercises.filter(item => item.id !== exercise.id)); if (lift === `exercise:${exercise.id}`) setLift("BENCH_PRESS"); }}><Trash2 size={14} />Remove from Insights</button><p>Workout history is kept.</p></div></details></span>)}<button type="button" className="insight-add-exercise" onClick={() => setChoosingExercise(true)}><Plus size={14} />Add exercise</button></div>
        {selectedLift && <>{selectedExercise && <div className="pr-metric-toggle" role="group" aria-label="Progress metric"><button type="button" aria-pressed={!showReps} onClick={() => setRecordMetric("weight")}>Weight</button><button type="button" aria-pressed={showReps} onClick={() => setRecordMetric("reps")}>Daily reps</button></div>}<div className="pr-highlight"><div><p className="pr-highlight-label">{selectedLift.label} · {showReps ? "Best daily reps" : "Personal best"}</p><strong className="text-3xl font-bold tracking-tight">{recordValue > 0 ? <>{recordValue}<small className="ml-1 text-sm font-normal text-muted">{showReps ? "reps" : "kg"}</small></> : "—"}</strong></div><p className="pr-session-count">{selectedLift.sessionsCount} {selectedLift.sessionsCount === 1 ? "session" : "sessions"}</p></div><p className="pr-tracking-note pr-chart-instructions">{showReps ? "Log sets and reps in a completed workout. This graph shows your total reps each day (for example, 4 sets × 25 reps = 100)." : selectedExercise ? "Log this exercise in a completed workout and enter the weight lifted. The graph shows your best weight to date. For weighted pull-ups, enter added weight and leave Bodyweight unchecked." : `Log ${selectedLift.label} in a completed workout and enter the weight lifted. The graph shows your best weight to date. To track another exercise or variation separately, choose Add exercise.`}</p><DateRangeChart until={date} key={`${lift}-${showReps}`} label={`${selectedLift.label} ${showReps ? "daily reps" : "personal record progression"}`} unit={showReps ? "reps" : "kg"} points={prPoints} emptyTitle={showReps ? "No recorded reps in this range" : "No recorded weight in this range"} emptyDescription={showReps ? "Complete a workout with this exercise and record sets and reps." : "Complete a supported lift and record its weight."} />
        <div className="pr-training-totals" aria-label="All-time totals for the selected exercise">{[["Total sets", selectedLift.totalSets], ["Total reps", selectedLift.totalReps], ["Volume · kg", Math.round(selectedLift.totalVolume).toLocaleString()]].map(([label, value]) => <div key={label}><p className="text-[11px] text-muted">{label}</p><strong className="mt-1 block text-sm">{value}</strong></div>)}</div>


</>}
      </CardContent></Card>
      <Card className="strength-muscles"><CardHeader><CardTitle><span className="app-icon-label"><Dumbbell size={16} aria-hidden="true" />Weekly sets by muscle</span></CardTitle><p className="text-xs text-muted">{report.weeklyTrainingVolume?.from} — {report.weeklyTrainingVolume?.to}</p><p className="mt-2 text-[11px] leading-5 text-muted">Relative to your most-trained muscle group.</p></CardHeader><CardContent><div className="muscle-column-chart muscle-chart-vertical-list" aria-label="Weekly sets by muscle">{(report.weeklyTrainingVolume?.muscleGroups ?? []).map((item) => <div className="muscle-column" key={item.category}><strong>{item.totalSets}<small>sets</small></strong><div className="muscle-column-track"><div style={{ width: `${item.totalSets / maxMuscleVolume * 100}%`, height: "100%" }} role="img" aria-label={`${item.label}: ${item.totalSets} sets from ${item.sessionsCount} sessions`} /></div><span>{item.label}</span><small>{item.sessionsCount} sessions</small></div>)}</div></CardContent></Card></div>

    </div>}
    {report && section === "RUN" && <RunningProgressReport until={date} report={report.runSummary} />}
    {report && !["all", "GYM", "RUN", "STEPS"].includes(section) && <OtherProgressReport key={section} reports={report.otherActivitySummary ?? []} until={date} fixedSport={section} />}
    {report && section === "STEPS" && <section className="other-steps-section"><DailyMovementSummary date={date} /><StepsHistory revision={dataRevision} showGoalProgress={false} until={date} /></section>}

  </div>;
};
