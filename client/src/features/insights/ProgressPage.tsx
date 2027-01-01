import { WorkoutAnalytics, type WorkoutHistoryPoint } from "./WorkoutAnalytics";
import { useLanguage } from "../../lib/language";
import { InsightExercisePicker, type InsightExercise } from "./InsightExercisePicker";
import { notify } from "../../lib/notifications";
import { useReportDate } from "../../lib/date-context";
import { activityTypes } from "../../lib/activity-types";
import { useDataRevision } from "../../lib/data-sync";
import { type ActivitySummary, RunningProgressReport, WalkingProgressReport, CyclingProgressReport, SkatingProgressReport, HikingProgressReport, RowingProgressReport, SwimmingProgressReport, YogaProgressReport, MiscProgressReport, type RunningReport, type OtherReport } from "./ActivityReports";
import { AllActivityInsights } from "./AllActivityInsights";
import { ProgressMetricGrid } from "./ProgressMetrics";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import type { MuscleHistoryDay } from "./muscle-balance-data";
import { ReportDatePicker } from "../../components/common/ReportDatePicker";
import { type Nutrition } from "../nutrition/NutritionSection";
import { useCallback, useEffect, useRef, useState } from "react";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { legacyWorkoutInsights } from "./legacy-workout-insights";
import type { Workout } from "../workouts/WorkoutsPage";

type RepPoint = { workoutId: string; date: string; totalReps: number };
type LiftAnalytics = { bestSet?: { weight: number; reps: number } | null; estimatedOneRepMax?: number | null; repProgression?: RepPoint[]; label: string; matchedExercises?: string[]; supportedExercises?: string[]; maxWeight: number; totalVolume: number; sessionsCount: number; totalSets: number; totalReps: number; progression: { workoutId: string; date: string; maxWeight: number; totalVolume: number; totalSets: number; totalReps: number }[] };
type Progress = {
  activitySummary: ActivitySummary;
  date: string;
  weeklyTrainingVolume: { from: string; to: string; totalSets: number; muscleGroups: { category: string; label: string; totalSets: number; sessionsCount: number; totalVolume: number; totalReps: number }[]; progression: { week: string; muscleGroups: { category: string; label: string; totalSets: number }[] }[] };
  workoutHistory?: WorkoutHistoryPoint[];
  muscleHistory?: MuscleHistoryDay[];
  overallWorkoutTotals: { totalWorkouts: number; totalSets: number; totalReps: number; totalVolume: number };
  scheduledCompletion: { from: string; to: string; scheduledCount: number; completedCount: number };
  averageWorkoutDuration: { averageSeconds: number | null; sessionsCount: number };
  movementFocusAnalytics: Record<string, LiftAnalytics>;
  exerciseAnalytics?: {
    id: string; label: string; maxWeight: number; sessionsCount: number;
    progression: { date: string; maxWeight: number }[];
    bestSet?: { weight: number; reps: number } | null; estimatedOneRepMax?: number | null;
  }[];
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
  const section = sectionId === "STEPS" ? "WALK" : activityTypes.some(type => type.id === sectionId) ? sectionId! : "all";
  const setSection = (next: string) => navigate(next === "all" ? "/insights" : `/insights/${next === "RUN" ? "runs" : next.toLowerCase()}`);
  const [lift, setLift] = useState<string>();
  const [date, setDate] = useReportDate();
  const [report, setReport] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (day = date) => {
    const currentRequest = ++requestId.current;
    setLoading(true); setError(null);
    try {
      const result = await api.request<{ data: Progress }>(`/reports/progress?date=${encodeURIComponent(day)}`);
      let data = result.data;
      if ((section === "GYM" || section === "all") && (!data.workoutHistory || !data.muscleHistory || !data.exerciseAnalytics)) {
        try {
          const completed = await api.request<{ data: Workout[] }>("/workouts?status=COMPLETED");
          const fallback = legacyWorkoutInsights(completed.data, day);
          data = { ...data, workoutHistory: data.workoutHistory ?? fallback.workoutHistory,
            muscleHistory: data.muscleHistory ?? fallback.muscleHistory,
            exerciseAnalytics: data.exerciseAnalytics ?? fallback.exerciseAnalytics };
        } catch {
          // Keep the available summary if the older API cannot return workouts.
        }
      }
      if (currentRequest === requestId.current) setReport(data);
    } catch (err) { if (currentRequest === requestId.current) setError(err instanceof Error ? err.message : "Could not load progress"); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, date, section]);
  useEffect(() => { void load(date); }, [load, dataRevision]);

  const exerciseChoices = new Map<string, InsightExercise>(exerciseCatalog.map(item => [item.id, item]));
  for (const item of report?.exerciseAnalytics ?? []) {
    const catalogItem = exerciseChoices.get(item.id);
    exerciseChoices.set(item.id, { ...catalogItem, id: item.id, name: catalogItem?.name ?? item.label, sessionsCount: item.sessionsCount });
  }
  const filters = [{ id: "all", label: "All" }, ...activityTypes];
  return <div className={`insights-page mx-auto w-full min-w-0 ${section === "GYM" ? "workout-insights-page" : ""}`}>
    <header className="insights-heading">
      {["RUN", "WALK", "CYCLING", "SKATING", "HIKING", "ROWING", "SWIMMING", "YOGA", "OTHER"].includes(section) ? <div className="flex items-center gap-3">
        <Link to="/insights" aria-label={t("Back")} className="grid size-11 shrink-0 place-items-center bg-surface"><ArrowLeft size={18} /></Link>
        <div><h1>{t("Insights")}</h1><div className="insights-subtitle"><p>{t("Your training, at a glance.")}</p></div></div>
      </div> : <>
        <h1>{t("Insights")}</h1>
        <div className="insights-subtitle"><p>{t("Your training, at a glance.")}</p></div>
      </>}
      <ReportDatePicker date={date} onChange={setDate} />
    </header>
    <div className="insights-activity-filters mb-3 flex gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden" aria-label={t("Activity filters. Scroll horizontally for more activities.")}>
      {filters.map(tab => <button key={tab.id} type="button" aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}
        className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 px-3 text-xs font-medium transition-colors ${section === tab.id ? "bg-action text-on-bright" : "bg-surface text-muted hover:bg-soft hover:text-ink"}`}>
        <ActivityTypeIcon type={tab.id.toUpperCase()} size={17} />
        {t(tab.label)}
      </button>)}
    </div>
    <Feedback error={error} loading={loading} />
    {choosingExercise && <InsightExercisePicker exercises={[...exerciseChoices.values()].sort((a, b) => a.name.localeCompare(b.name))} selected={trackedExercises.map(item => item.id)} loading={catalogLoading} error={catalogError} onClose={() => setChoosingExercise(false)} onChoose={exercise => { if (!trackedExercises.some(item => item.id === exercise.id)) saveTracked([...trackedExercises, { id: exercise.id, name: exercise.name }]); setLift(exercise.id); setChoosingExercise(false); }} />}
    {report && section === "all" && <AllActivityInsights until={date} entries={report.activitySummary.entries} runs={report.runSummary} lifts={report.exerciseAnalytics ?? []} />}
    {report && section === "GYM" && (report.workoutHistory ?
      <WorkoutAnalytics history={report.workoutHistory} exercises={report.exerciseAnalytics ?? []} until={date}
        selected={lift} choices={trackedExercises} muscles={report.weeklyTrainingVolume?.muscleGroups ?? []}
        muscleHistory={report.muscleHistory}
        weeklyGoal={user?.onboardingPreferences && ["gym", "home", "both"].includes(user.onboardingPreferences.training) ? user.onboardingPreferences.trainingDays : undefined}
        onSelect={setLift} onAdd={() => setChoosingExercise(true)}
        onRemove={id => { saveTracked(trackedExercises.filter(item => item.id !== id)); if (lift === id) setLift(undefined); }} /> :
      <ProgressMetricGrid metrics={[
        { label: t("Completed workouts"), value: report.overallWorkoutTotals.totalWorkouts },
        { label: t("Total volume"), value: Math.round(report.overallWorkoutTotals.totalVolume).toLocaleString(locale), unit: "kg" },
        { label: t("Weekly sets"), value: report.weeklyTrainingVolume?.totalSets ?? 0 },
        { label: t("Average workout duration"), value: report.averageWorkoutDuration.averageSeconds == null ? "—" : Math.round(report.averageWorkoutDuration.averageSeconds / 60), unit: "min" },
      ]} />)}
    {report && section === "RUN" && <RunningProgressReport until={date} report={report.runSummary} />}
    {report && section === "WALK" && <WalkingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "WALK")} />}
    {report && section === "CYCLING" && <CyclingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "CYCLING")} />}
    {report && section === "SKATING" && <SkatingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "SKATING")} />}
    {report && section === "HIKING" && <HikingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "HIKING")} />}
    {report && section === "ROWING" && <RowingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "ROWING")} />}
    {report && section === "SWIMMING" && <SwimmingProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "SWIMMING")} />}
    {report && section === "YOGA" && <YogaProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "YOGA")} />}
    {report && section === "OTHER" && <MiscProgressReport until={date} report={report.otherActivitySummary?.find(item => item.type === "OTHER")} />}

  </div>;
};
