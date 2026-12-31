import { WorkoutAnalytics, type WorkoutHistoryPoint } from "./WorkoutAnalytics";
import { useLanguage } from "../../lib/language";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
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
import { AdditionalMetrics, ProgressMetricGrid } from "./ProgressMetrics";
import { StepsHistory } from "../runs/StepsHistory";
import { Layers3, Trophy, Dumbbell, Plus, MoreHorizontal } from "lucide-react";
import { DateRangeChart } from "../../components/common/DateRangeChart";
import { ReportDatePicker } from "../../components/common/ReportDatePicker";
import { type Nutrition } from "../nutrition/NutritionSection";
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
  weeklyTrainingVolume: { from: string; to: string; totalSets: number; muscleGroups: { category: string; label: string; totalSets: number; sessionsCount: number; totalVolume: number; totalReps: number }[]; progression: { week: string; muscleGroups: { category: string; label: string; totalSets: number }[] }[] };
  workoutHistory?: WorkoutHistoryPoint[];
  overallWorkoutTotals: { totalWorkouts: number; totalSets: number; totalReps: number; totalVolume: number };
  scheduledCompletion: { from: string; to: string; scheduledCount: number; completedCount: number };
  averageWorkoutDuration: { averageSeconds: number | null; sessionsCount: number };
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
  const { t, locale } = useLanguage();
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
  const [muscleFocus, setMuscleFocus] = useState("CHEST");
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
  const weeklyMuscleTrend = (report?.weeklyTrainingVolume?.progression ?? []).map(week => ({ date: week.week, label: prettyDate(week.week), value: week.muscleGroups.find(item => item.category === muscleFocus)?.totalSets ?? 0 }));
  const hasWeeklyMuscleTrend = weeklyMuscleTrend.some(point => point.value > 0);
  const selectedExercise = trackedExercises.find(item => `exercise:${item.id}` === lift);
  const selectedLift: LiftAnalytics | undefined = selectedExercise ? (report?.exerciseAnalytics?.find(item => item.id === selectedExercise.id) ?? { label: selectedExercise.name, supportedExercises: [selectedExercise.name], maxWeight: 0, totalVolume: 0, sessionsCount: 0, totalSets: 0, totalReps: 0, progression: [] }) : report?.movementFocusAnalytics[lift];
  const exerciseChoices = new Map<string, InsightExercise>(exerciseCatalog.map(item => [item.id, item]));
  for (const item of report?.exerciseAnalytics ?? []) exerciseChoices.set(item.id, { id: item.id, name: item.label, sessionsCount: item.sessionsCount });
  const showReps = recordMetric === "reps" || (recordMetric === "auto" && !selectedLift?.maxWeight);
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
  return <div className="insights-page mx-auto w-full min-w-0">
    <header className="mb-6 flex items-center justify-between gap-6 max-md:mb-4.5 max-md:flex-col max-md:items-stretch max-md:gap-4">
      <div><h1 className="text-[28px] font-bold leading-tight tracking-tight">{t("Insights")}</h1><p className="mt-1.75 text-xs leading-[1.7] text-muted">{t("Your training, at a glance.")}</p></div>
      <ReportDatePicker date={date} onChange={setDate} />
    </header>
    <div className="insights-activity-filters relative mb-6 max-md:mb-5"><div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pr-5 scrollbar-none [&::-webkit-scrollbar]:hidden" aria-label={t("Activity filters. Scroll horizontally for more activities.")}>{[{ id: "all", label: "All" }, ...activityTypes.filter(type => type.id !== "WALK").flatMap(type => type.id === "RUN" ? [type, { id: "STEPS", label: "Steps" }] : [type])].map((tab) => <button className={`inline-flex min-h-10.5 shrink-0 items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-moss max-md:min-h-11 ${section === tab.id ? "border-accent bg-action text-on-bright" : "border-line text-muted hover:bg-soft hover:text-ink"}`} key={tab.id} type="button" aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}><span className="[&>svg]:block [&>svg]:size-4.5 [&>svg]:shrink-0">{tab.id === "all" ? <Layers3 size={15} aria-hidden="true" /> : tab.id === "STEPS" ? <StepsIcon size={18} /> : <ActivityTypeIcon type={tab.id} size={15} />}</span>{t(tab.label)}</button>)}</div><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-7 bg-gradient-to-l from-paper to-transparent max-md:block" /></div>
    <Feedback error={error} loading={loading} />
    {choosingExercise && <InsightExercisePicker exercises={[...exerciseChoices.values()].sort((a, b) => a.name.localeCompare(b.name))} selected={trackedExercises.map(item => item.id)} loading={catalogLoading} error={catalogError} onClose={() => setChoosingExercise(false)} onChoose={exercise => { if (!trackedExercises.some(item => item.id === exercise.id)) saveTracked([...trackedExercises, { id: exercise.id, name: exercise.name }]); setLift(`exercise:${exercise.id}`); setChoosingExercise(false); }} />}
    {report && section === "all" && report.workoutHistory && <WorkoutAnalytics history={report.workoutHistory} exercises={report.exerciseAnalytics ?? []} until={date} compact />}
    {report && section === "all" && <AllProgressReport until={date} report={report.activitySummary} />}
    {report && section === "GYM" && <div className="grid min-w-0 grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
      <div className="col-span-full grid gap-3">
        {report.workoutHistory ? <WorkoutAnalytics history={report.workoutHistory} exercises={report.exerciseAnalytics ?? []} until={date} onSelectExercise={exercise => {
          if (!trackedExercises.some(item => item.id === exercise.id)) saveTracked([...trackedExercises, { id: exercise.id, name: exercise.label }]);
          setLift(`exercise:${exercise.id}`);
          document.getElementById("strength-progress")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }} /> : <ProgressMetricGrid metrics={[
          { label: t("Completed workouts"), value: report.overallWorkoutTotals.totalWorkouts },
          { label: t("Total volume"), value: Math.round(report.overallWorkoutTotals.totalVolume).toLocaleString(locale), unit: "kg" },
          { label: t("Weekly sets"), value: report.weeklyTrainingVolume?.totalSets ?? 0 },
          { label: t("Average workout duration"), value: report.averageWorkoutDuration.averageSeconds == null ? "—" : Math.round(report.averageWorkoutDuration.averageSeconds / 60), unit: "min" },
        ]} />}
        <AdditionalMetrics label={t("More training stats")} metrics={[
          { label: t("Workouts this month"), value: monthWorkouts },
          { label: t("Training days this week"), value: weekTrainingDays, unit: "days" },
          { label: t("Weekly streak"), value: <StreakBadge value={weeklyStreak} iconOnly /> },
          { label: t("Last workout"), value: lastWorkout ? prettyDate(lastWorkout) : t("No workouts yet") },
        ]} />
      </div>
      <div className="col-span-full grid min-w-0 grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]"><Card id="strength-progress" className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="gap-1.5 px-4.5 pt-5 pb-3 sm:px-6 sm:pt-5.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><Trophy size={16} aria-hidden="true" />{t("Strength progress")}</span></CardTitle><p className="text-xs text-muted">{t("Track your best weight and reps by exercise.")}</p></CardHeader><CardContent className="flex flex-1 flex-col gap-4 px-4.5 pt-2 pb-5 sm:gap-5 sm:px-6 sm:pb-6">
        <div className="flex flex-wrap items-center gap-2 overflow-visible py-0.5 pb-1" aria-label={t("Choose a movement")}>{focusEntries.map(([key, item]) => <button type="button" key={key} aria-pressed={lift === key} onClick={() => setLift(key)} className={`min-h-10 shrink-0 rounded-lg border px-3 py-2 text-xs ${lift === key ? "border-moss bg-accent-soft text-moss" : "border-line text-muted hover:bg-soft hover:text-ink"}`}>{item.label}</button>)}{trackedExercises.map(exercise => <span className={`inline-flex min-h-10 items-stretch overflow-visible rounded-lg border border-line ${lift === `exercise:${exercise.id}` ? "bg-accent-soft text-moss" : ""}`} key={exercise.id}><button type="button" aria-pressed={lift === `exercise:${exercise.id}`} onClick={() => setLift(`exercise:${exercise.id}`)} className="min-h-10 shrink-0 rounded-l-lg px-3 py-2 text-xs text-muted hover:bg-soft hover:text-ink aria-pressed:border-moss aria-pressed:text-moss">{exercise.name}</button><details className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }}><summary className="grid min-h-10 w-8 cursor-pointer list-none place-items-center rounded-r-lg text-muted hover:text-ink [&::-webkit-details-marker]:hidden" aria-label={formatMessage(t("Options for {name}"), { name: exercise.name })}><MoreHorizontal size={16} aria-hidden="true" /></summary><div className="absolute right-0 top-[calc(100%+6px)] z-20 rounded-lg border border-line bg-surface p-1 shadow-lg"><button type="button" className="min-h-9 rounded-md px-3 text-xs font-medium text-moss hover:bg-soft" aria-label={formatMessage(t("Remove {name} from Insights"), { name: exercise.name })} title={t("Remove from Insights; workout history is kept")} onClick={() => { saveTracked(trackedExercises.filter(item => item.id !== exercise.id)); if (lift === `exercise:${exercise.id}`) setLift("BENCH_PRESS"); }}>{t('Delete')}</button></div></details></span>)}<button type="button" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-moss hover:bg-soft hover:text-ink" onClick={() => setChoosingExercise(true)}><Plus size={14} />{t("Add exercise")}</button></div>
        {selectedLift && <><div className="flex self-start gap-1 rounded-lg bg-soft p-0.75" role="group" aria-label={t("Progress metric")}><button className="rounded-md px-3 py-1.75 text-[11px] text-muted aria-pressed:bg-surface aria-pressed:text-ink" type="button" aria-pressed={!showReps} onClick={() => setRecordMetric("weight")}>{t('Weight')}</button><button className="rounded-md px-3 py-1.75 text-[11px] text-muted aria-pressed:bg-surface aria-pressed:text-ink" type="button" aria-pressed={showReps} onClick={() => setRecordMetric("reps")}>{t('Reps')}</button></div><div className="flex items-center justify-between gap-4 py-1"><div><p className="mb-1.5 text-[11px] text-muted">{selectedLift.label} · {t(showReps ? "Best daily reps" : "Personal best")}</p><strong className="text-3xl font-bold tracking-tight">{recordValue > 0 ? <>{recordValue}<small className="ml-1 text-sm font-normal text-muted">{showReps ? t("reps") : "kg"}</small></> : "—"}</strong></div><p className="text-xs text-muted">{formatTrainingCount(locale, selectedLift.sessionsCount, "session")}</p></div><p className="rounded-lg bg-soft px-3.5 py-3 text-xs leading-[1.7] text-muted">{t(showReps ? "Total reps for each completed session." : "Heaviest recorded weight for each completed session.")}</p><DateRangeChart until={date} key={`${lift}-${showReps}`} label={`${selectedLift.label} · ${t(showReps ? "Reps" : "Weight")}`} unit={showReps ? t("reps") : "kg"} points={prPoints} emptyTitle={t(showReps ? "No recorded reps in this range" : "No recorded weight in this range")} emptyDescription={t("Record working sets to build this progress chart.")} />
        <div className="mt-auto grid grid-cols-3 pt-4.5" aria-label={t("All-time totals for the selected exercise")}>{[["Total sets", selectedLift.totalSets], ["Total reps", selectedLift.totalReps], ["Volume · kg", Math.round(selectedLift.totalVolume).toLocaleString(locale)]].map(([label, value], index) => <div className={`min-w-0 px-3 py-1 text-center sm:px-5 ${index === 0 ? "" : "border-l border-line"}`} key={label}><p className="text-[11px] leading-[18px] text-muted">{t(String(label))}</p><strong className="mt-1.5 block wrap-break-word text-[19px] font-semibold leading-7 tracking-tight tabular-nums sm:text-[22px]">{value}</strong></div>)}</div>


</>}
      </CardContent></Card>
      <Card className="min-w-0 rounded-xl border border-line bg-surface shadow-none"><CardHeader className="gap-1.5 px-4.5 pt-5 pb-3 sm:px-6 sm:pt-5.5"><CardTitle className="text-[15px] font-semibold"><span className="inline-flex items-center gap-2"><Dumbbell size={16} aria-hidden="true" />{t("Weekly sets by muscle")}</span></CardTitle><p className="text-xs text-muted">{report.weeklyTrainingVolume?.from} — {report.weeklyTrainingVolume?.to}</p><p className="mt-2 text-[11px] leading-5 text-muted">{t('Working sets completed this week.')}</p></CardHeader><CardContent className="px-4.5 pt-2 pb-5 sm:px-6 sm:pb-6"><div className="flex flex-col gap-3" aria-label={t("Weekly sets by muscle")}>{(report.weeklyTrainingVolume?.muscleGroups ?? []).map((item) => <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_8px_auto] items-center gap-x-3 gap-y-1.5 text-left" key={item.category}><span className="col-start-1 row-start-1 text-xs font-medium">{item.label}</span><strong className="col-start-2 row-start-1 flex items-baseline gap-1 text-sm leading-5">{formatTrainingCount(locale, item.totalSets, "set")}</strong><div className="col-span-full row-start-2 h-2 w-full overflow-hidden rounded bg-soft"><svg className="h-full w-full" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={formatMessage(t("{name}: {sets} from {sessions}"), { name: item.label, sets: formatTrainingCount(locale, item.totalSets, "set"), sessions: formatTrainingCount(locale, item.sessionsCount, "session") })}><rect width={item.totalSets / maxMuscleVolume * 100} height="8" fill="var(--accent)" /></svg></div><small className="col-span-full row-start-3 text-[10px] text-muted">{formatTrainingCount(locale, item.sessionsCount, "session")}</small></div>)}</div><div className="mt-5 border-t border-line pt-4"><div className="flex items-center justify-between gap-3"><div><h4 className="text-xs font-semibold">{t('8-week set trend')}</h4><p className="mt-1 text-[10px] text-muted">{t('Track a muscle group over time.')}</p></div><label className="sr-only" htmlFor="muscle-trend-select">{t('Choose a muscle group')}</label><select id="muscle-trend-select" className="min-h-10 max-w-40 rounded-lg border border-line bg-surface px-3 text-xs" value={muscleFocus} onChange={event => setMuscleFocus(event.target.value)}>{report.weeklyTrainingVolume.muscleGroups.map(item => <option key={item.category} value={item.category}>{item.label}</option>)}</select></div><DateRangeChart key={`muscle-${muscleFocus}`} initialRange="ALL" until={date} label={formatMessage(t("{name} weekly working sets"), { name: report.weeklyTrainingVolume.muscleGroups.find(item => item.category === muscleFocus)?.label ?? t("Muscle group") })} unit={t("Sets")} points={hasWeeklyMuscleTrend ? weeklyMuscleTrend : []} emptyTitle={t("No set history yet")} emptyDescription={t("Log working sets for this muscle group to see a trend.")} /></div></CardContent></Card></div>

    </div>}
    {report && section === "RUN" && <RunningProgressReport until={date} report={report.runSummary} />}
    {report && !["all", "GYM", "RUN", "STEPS"].includes(section) && <OtherProgressReport key={section} reports={report.otherActivitySummary ?? []} until={date} fixedSport={section} />}
    {report && section === "STEPS" && <section className="mt-6 grid gap-5 max-md:mt-4.5"><DailyMovementSummary date={date} /><StepsHistory revision={dataRevision} showGoalProgress={false} until={date} /></section>}

  </div>;
};
