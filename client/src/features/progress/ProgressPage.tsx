import { InsightExercisePicker, type InsightExercise } from "./InsightExercisePicker";
import { notify } from "../../lib/notifications";
import { StepsIcon } from "../../components/common/StepsIcon";
import { StreakBadge } from "../../components/common/StreakBadge";
import { localDateKey } from "../../lib/dates";
import { useReportDate } from "../../lib/date-context";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityTypes } from "../../lib/activity-types";
import { useDataRevision } from "../../lib/data-sync";
import { AllProgressReport, type ActivitySummary, RunningProgressReport, OtherProgressReport, type RunningReport, type OtherReport } from "./ActivityReports";
import { DailyMovementSummary } from "./DailyMovementSummary";
import { StepsHistory } from "../runs/StepsHistory";
import { Layers3, Trophy, Dumbbell, Plus, MoreHorizontal } from "lucide-react";
import { DateRangeChart } from "../../components/common/DateRangeChart";
import { ReportDatePicker } from "../../components/common/ReportDatePicker";
import { type Nutrition } from "./NutritionSection";
import { useCallback, useEffect, useRef, useState } from "react";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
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
  const prPoints = [...dailyBest].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => {
    return { date: day, label: prettyDate(day), value };
  });
  return <div className="mx-auto w-full min-w-0">
    <header className="mb-6 flex items-center justify-between gap-6 max-md:mb-4.5 max-md:flex-col max-md:items-stretch max-md:gap-4">
      <div><h1 className="text-[30px] font-semibold leading-tight tracking-[-.035em] max-md:text-[27px]">Insights</h1><p className="mt-1.75 text-xs leading-[1.7] text-muted">Your training, at a glance.</p></div>
      <ReportDatePicker date={date} onChange={setDate} />
    </header>
    <div className="mb-6 flex flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden max-md:mb-5" aria-label="Insights activity type">{[{ id: "all", label: "All" }, ...activityTypes.filter(type => type.id !== "WALK").flatMap(type => type.id === "RUN" ? [type, { id: "STEPS", label: "Steps" }] : [type])].map((tab) => <button className={`inline-flex min-h-10.5 shrink-0 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-moss max-md:min-h-11 ${section === tab.id ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:bg-soft hover:text-ink"}`} key={tab.id} type="button" aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}><span className="[&>svg]:block [&>svg]:size-4.5 [&>svg]:shrink-0">{tab.id === "all" ? <Layers3 size={15} aria-hidden="true" /> : tab.id === "STEPS" ? <StepsIcon size={18} /> : <ActivityTypeIcon type={tab.id} size={15} />}</span>{tab.label}{section === tab.id && <span className="sr-only"> selected</span>}</button>)}</div>
    <Feedback error={error} loading={loading} />
    {choosingExercise && <InsightExercisePicker exercises={[...exerciseChoices.values()].sort((a, b) => a.name.localeCompare(b.name))} selected={trackedExercises.map(item => item.id)} loading={catalogLoading} error={catalogError} onClose={() => setChoosingExercise(false)} onChoose={exercise => { if (!trackedExercises.some(item => item.id === exercise.id)) saveTracked([...trackedExercises, { id: exercise.id, name: exercise.name }]); setLift(`exercise:${exercise.id}`); setChoosingExercise(false); }} />}
    {report && section === "all" && <AllProgressReport until={date} report={report.activitySummary} />}
    {report && section === "GYM" && <div className="grid min-w-0 grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
      <dl className="col-span-full grid grid-cols-2 items-start gap-x-4 gap-y-6 rounded-xl border border-line bg-surface p-5 sm:grid-cols-3 sm:gap-x-7 sm:gap-y-6 sm:px-7 sm:py-6">{[
        { label: "Completed workouts", value: report.overallWorkoutTotals.totalWorkouts, unit: "" },
        { label: "Weekly sets", value: report.weeklyTrainingVolume?.totalSets ?? 0, unit: "sets" },
        { label: "Workouts this month", value: monthWorkouts, unit: "" },
        { label: "Training days this week", value: weekTrainingDays, unit: "days" },
        { label: "Weekly streak", value: weeklyStreak, unit: weeklyStreak === 1 ? "week" : "weeks" },
        { label: "Last workout", value: lastWorkout ? prettyDate(lastWorkout) : "Not yet", unit: "" },
      ].map(item => <div key={item.label} className="min-w-0 text-center"><dt className="text-[11px] leading-relaxed text-muted sm:text-xs">{item.label}</dt><dd className="mt-2 flex min-h-8 flex-wrap items-start justify-center gap-1.5 text-[22px] font-semibold leading-tight tracking-tight tabular-nums sm:mt-2.5 sm:text-[clamp(20px,2vw,27px)]">{item.label === "Last workout" ? lastWorkout ? <time dateTime={lastWorkout}>{new Date(`${lastWorkout}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time> : <span>No workouts yet</span> : item.label === "Weekly streak" ? <StreakBadge value={item.value} iconOnly /> : <>{item.value}<small className="text-[11px] font-normal text-muted">{item.unit}</small></>}</dd></div>)}</dl>
      <div className="col-span-full grid min-w-0 grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]"><Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="gap-1.5 px-4.5 pt-5 pb-3 sm:px-6 sm:pt-5.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><Trophy size={16} aria-hidden="true" />Personal records</span></CardTitle><p className="text-xs text-muted">Choose a lift below, or add your own exercise to track weight or daily reps.</p></CardHeader><CardContent className="flex flex-1 flex-col gap-4 px-4.5 pt-2 pb-5 sm:gap-5 sm:px-6 sm:pb-6">
        <div className="flex flex-wrap items-center gap-2 overflow-visible py-0.5 pb-1" aria-label="Choose a movement">{focusEntries.map(([key, item]) => <button type="button" key={key} aria-pressed={lift === key} onClick={() => setLift(key)} className={`min-h-10 shrink-0 rounded-lg border px-3 py-2 text-xs ${lift === key ? "border-moss bg-accent-soft text-moss" : "border-line text-muted hover:bg-soft hover:text-ink"}`}>{item.label}</button>)}{trackedExercises.map(exercise => <span className={`inline-flex min-h-10 items-stretch overflow-visible rounded-lg border border-line ${lift === `exercise:${exercise.id}` ? "bg-accent-soft text-moss" : ""}`} key={exercise.id}><button type="button" aria-pressed={lift === `exercise:${exercise.id}`} onClick={() => setLift(`exercise:${exercise.id}`)} className="min-h-10 shrink-0 rounded-l-lg px-3 py-2 text-xs text-muted hover:bg-soft hover:text-ink aria-pressed:border-moss aria-pressed:text-moss">{exercise.name}</button><details className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }}><summary className="grid min-h-10 w-8 cursor-pointer list-none place-items-center rounded-r-lg text-muted hover:text-ink [&::-webkit-details-marker]:hidden" aria-label={`Options for ${exercise.name}`}><MoreHorizontal size={16} aria-hidden="true" /></summary><div className="absolute right-0 top-[calc(100%+6px)] z-20 rounded-lg border border-line bg-surface p-1 shadow-lg"><button type="button" className="min-h-9 rounded-md px-3 text-xs font-medium text-moss hover:bg-soft" aria-label={`Remove ${exercise.name} from Insights`} title="Remove from Insights; workout history is kept" onClick={() => { saveTracked(trackedExercises.filter(item => item.id !== exercise.id)); if (lift === `exercise:${exercise.id}`) setLift("BENCH_PRESS"); }}>Delete</button></div></details></span>)}<button type="button" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-moss hover:bg-soft hover:text-ink" onClick={() => setChoosingExercise(true)}><Plus size={14} />Add exercise</button></div>
        {selectedLift && <>{selectedExercise && <div className="flex self-start gap-1 rounded-lg bg-soft p-0.75" role="group" aria-label="Progress metric"><button className="rounded-md px-3 py-1.75 text-[11px] text-muted aria-pressed:bg-surface aria-pressed:text-ink" type="button" aria-pressed={!showReps} onClick={() => setRecordMetric("weight")}>Weight</button><button className="rounded-md px-3 py-1.75 text-[11px] text-muted aria-pressed:bg-surface aria-pressed:text-ink" type="button" aria-pressed={showReps} onClick={() => setRecordMetric("reps")}>Daily reps</button></div>}<div className="flex items-center justify-between gap-4 py-1"><div><p className="mb-1.5 text-[11px] text-muted">{selectedLift.label} · {showReps ? "Best daily reps" : "Personal best"}</p><strong className="text-3xl font-bold tracking-tight">{recordValue > 0 ? <>{recordValue}<small className="ml-1 text-sm font-normal text-muted">{showReps ? "reps" : "kg"}</small></> : "—"}</strong></div><p className="text-xs text-muted">{selectedLift.sessionsCount} {selectedLift.sessionsCount === 1 ? "session" : "sessions"}</p></div><p className="rounded-lg bg-soft px-3.5 py-3 text-xs leading-[1.7] text-muted">{showReps ? "Log sets and reps in a completed workout. This graph shows your total reps each day (for example, 4 sets × 25 reps = 100)." : selectedExercise ? "Log this exercise in a completed workout and enter the weight lifted. The graph shows the heaviest weight recorded each day, so it can go up or down. For weighted pull-ups, enter added weight and leave Bodyweight unchecked." : `Log ${selectedLift.label} in a completed workout and enter the weight lifted. The graph shows the heaviest weight recorded each day, so it can go up or down. To track another exercise or variation separately, choose Add exercise.`}</p><DateRangeChart until={date} key={`${lift}-${showReps}`} label={`${selectedLift.label} ${showReps ? "daily reps" : "daily weight"}`} unit={showReps ? "reps" : "kg"} points={prPoints} emptyTitle={showReps ? "No recorded reps in this range" : "No recorded weight in this range"} emptyDescription={showReps ? "Complete a workout with this exercise and record sets and reps." : "Complete a supported lift and record its weight."} />
        <div className="mt-auto grid grid-cols-3 pt-4.5" aria-label="All-time totals for the selected exercise">{[["Total sets", selectedLift.totalSets], ["Total reps", selectedLift.totalReps], ["Volume · kg", Math.round(selectedLift.totalVolume).toLocaleString()]].map(([label, value], index) => <div className={`min-w-0 px-3 py-1 text-center sm:px-5 ${index === 0 ? "" : "border-l border-line"}`} key={label}><p className="text-[11px] leading-[18px] text-muted">{label}</p><strong className="mt-1.5 block wrap-break-word text-[19px] font-semibold leading-7 tracking-tight tabular-nums sm:text-[22px]">{value}</strong></div>)}</div>


</>}
      </CardContent></Card>
      <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="gap-1.5 px-4.5 pt-5 pb-3 sm:px-6 sm:pt-5.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><Dumbbell size={16} aria-hidden="true" />Weekly sets by muscle</span></CardTitle><p className="text-xs text-muted">{report.weeklyTrainingVolume?.from} — {report.weeklyTrainingVolume?.to}</p><p className="mt-2 text-[11px] leading-5 text-muted">Relative to your most-trained muscle group.</p></CardHeader><CardContent className="px-4.5 pt-2 pb-5 sm:px-6 sm:pb-6"><div className="flex flex-col gap-3" aria-label="Weekly sets by muscle">{(report.weeklyTrainingVolume?.muscleGroups ?? []).map((item) => <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_8px_auto] items-center gap-x-3 gap-y-1.5 text-left" key={item.category}><span className="col-start-1 row-start-1 text-xs font-medium">{item.label}</span><strong className="col-start-2 row-start-1 flex items-baseline gap-1 text-sm leading-5">{item.totalSets}<small className="text-[10px] font-normal text-muted">sets</small></strong><div className="col-span-full row-start-2 h-2 w-full overflow-hidden rounded bg-soft"><svg className="h-full w-full" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={`${item.label}: ${item.totalSets} sets from ${item.sessionsCount} sessions`}><rect width={item.totalSets / maxMuscleVolume * 100} height="8" fill="var(--accent)" /></svg></div><small className="col-span-full row-start-3 text-[10px] text-muted">{item.sessionsCount} sessions</small></div>)}</div></CardContent></Card></div>

    </div>}
    {report && section === "RUN" && <RunningProgressReport until={date} report={report.runSummary} />}
    {report && !["all", "GYM", "RUN", "STEPS"].includes(section) && <OtherProgressReport key={section} reports={report.otherActivitySummary ?? []} until={date} fixedSport={section} />}
    {report && section === "STEPS" && <section className="mt-6 grid gap-5 max-md:mt-4.5"><DailyMovementSummary date={date} /><StepsHistory revision={dataRevision} showGoalProgress={false} until={date} /></section>}

  </div>;
};
