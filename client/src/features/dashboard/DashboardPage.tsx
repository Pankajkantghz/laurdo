import { useLanguage } from "../../lib/language";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
import { useDataRevision } from "../../lib/data-sync";
import { DailySteps } from "../runs/DailySteps";
import { TrainingTracker, type TrainingEntry } from "./TrainingTracker";
import { ProfileButton } from "../auth/ProfileButton";
import { ActivityFeed } from "./ActivityFeed";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { CalendarDays, Plus, Play, Scale } from "lucide-react";
import { formatWeight, weightUnit } from "../nutrition/weight-units";
import { HomeSectionHeader } from "./HomeSectionHeader";
import { HomeWeeklyStreak } from "./HomeWeeklyStreak";
import { NutritionSummary } from "./NutritionSummary";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { useNavigate as useRouterNavigate } from "react-router-dom";
import { useReportDate, useToday } from "../../lib/date-context";
import { CalendarDatePicker } from "../../components/common/CalendarDatePicker";
import { Dialog } from "../../components/ui/dialog";
import { localDateKey } from "../../lib/dates";
import { gpsActivityTracker, isGpsActivity } from "../../lib/routes";
import { gpsVariant } from "../../lib/activity-types";

type Props = { navigate: (page: "workouts" | "runs" | "activity" | "progress" | "nutrition") => void; onLogActivity: () => void };
type Progress = { weeklyTrainingVolume?: { totalSets: number; from: string; to: string }; overallWorkoutTotals?: { totalWorkouts: number; totalSets: number; totalVolume: number }; runSummary?: { runsCount: number; totalDistanceKm: number; entries: { source?: string; hasRoute?: boolean; id: string; ranAt: string; distanceKm: number; durationSeconds: number }[] }; habitSummary?: { completedToday: number; totalHabits: number }; dailyNutrition?: { calories: number; protein: number; carbs?: number; fat?: number; fibre?: number; waterMl: number; missingNutrients?: string[] }; movementFocusAnalytics?: Record<string, { label: string; progression: { workoutId: string; date: string; totalVolume: number; maxWeight: number }[] }>; };
type Workout = { activityType?: string; activityVariant?: string | null; hasRoute?: boolean; distanceKm?: number | null; durationSeconds?: number | null; id: string; title: string; scheduledAt: string; status: string; comments?: string | null; workoutExercises?: { exerciseId?: string | null; exerciseName: string; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight?: number | string | null; isBodyweight?: boolean; restSeconds?: number | null; notes?: string | null; setEntries?: { reps: number; weight?: number | string | null; isBodyweight?: boolean; isCompleted?: boolean }[] | null }[] };

// Keep short columns below the header; let taller columns scroll until their bottom is visible.
const useStickyColumnTop = (ref: RefObject<HTMLElement | null>) => {
  const [top, setTop] = useState(84);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setTop(Math.min(84, window.innerHeight - element.offsetHeight - 16));
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    update();
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, [ref]);
  return top;
};

export const DashboardPage = ({ navigate, onLogActivity }: Props) => {
  const { t, locale } = useLanguage();
  const leftColumn = useRef<HTMLElement>(null);
  const rightColumn = useRef<HTMLElement>(null);
  const leftTop = useStickyColumnTop(leftColumn);
  const rightTop = useStickyColumnTop(rightColumn);
  const { api, user } = useApi();
  const navigateTo = useRouterNavigate();
  const dataRevision = useDataRevision();
  const [reportDate, setReportDate] = useReportDate();
  const today = useToday();
  const [dateOpen, setDateOpen] = useState(false);
  const requestId = useRef(0);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [completed, setCompleted] = useState<Workout[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (throwOnError = false) => {
      const request = ++requestId.current;
      setLoading(true); setError(null);
      try {
        const [report, plans, history] = await Promise.all([
          api.request<{ data: Progress }>(`/reports/progress?date=${encodeURIComponent(reportDate)}`),
          api.request<{ data: Workout[] }>("/workouts?status=PENDING"),
          api.request<{ data: Workout[] }>("/workouts?status=COMPLETED"),
        ]);
        if (request === requestId.current) { setProgress(report.data); setWorkouts(plans.data); setCompleted(history.data); }
      } catch (err) { if (request === requestId.current) setError(err instanceof Error ? err.message : "Could not load dashboard"); if (throwOnError) throw err; }
      finally { if (request === requestId.current) setLoading(false); }
  }, [api, reportDate]);
  useEffect(() => { setProgress(null); void load(); return () => { requestId.current++; }; }, [load, dataRevision]);

  const now = Date.now();
  const scheduledWorkouts = workouts.filter((workout) => workout.status === "PENDING").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const nextWorkout = scheduledWorkouts.find((workout) => new Date(workout.scheduledAt).getTime() >= now);
  const reportedRuns = progress?.runSummary?.entries ?? [];
  const runs = reportedRuns.filter(run => run.source !== "WORKOUT");
  const linkedRuns = new Map(reportedRuns.filter(run => run.source === "WORKOUT").map(run => [run.id, run]));
  const trainingEntries: TrainingEntry[] = [
    ...completed.filter(workout => !runs.some(run => run.id === workout.id)).map((workout): TrainingEntry => ({ recordKind: "workout", hasRoute: workout.hasRoute ?? linkedRuns.get(workout.id)?.hasRoute, id: workout.id, date: workout.scheduledAt, kind: workout.activityType === "RUN" ? "run" : "workout", activityType: workout.activityType, title: workout.title, distanceKm: workout.distanceKm ?? 0, durationSeconds: workout.durationSeconds ?? undefined, comments: workout.comments, exerciseCount: workout.workoutExercises?.length ?? 0, exercises: workout.workoutExercises, sets: workout.workoutExercises?.reduce((sum, item) => sum + item.sets, 0) ?? 0 })),
    ...runs.map((run): TrainingEntry => ({ recordKind: "run", hasRoute: run.hasRoute, id: run.id, date: run.ranAt, kind: "run", title: completed.find(workout => workout.id === run.id)?.title ?? "Run", distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds, sets: 0 })),
  ];
  const firstName = user?.name?.split(" ")[0] ?? t("athlete");
  const weightAction = <button type="button" onClick={() => navigateTo("/nutrition/weight/add", { state: { from: "/" } })}
    className="flex min-h-14 w-full items-center gap-3 bg-surface px-3 text-left hover:bg-soft">
    <Scale size={20} className="shrink-0 text-accent" aria-hidden="true" />
    <span className="min-w-0 flex-1"><strong className="block text-sm">{t("Log weight")}</strong>
      {user?.weightKg && <span className="block text-xs text-muted">{formatWeight(user.weightKg, weightUnit(user.id))}</span>}</span>
    <Plus size={20} className="shrink-0 text-accent" aria-hidden="true" />
  </button>;
  return <div className="home-dashboard -mt-2.5 max-md:mt-0 grid w-full grid-cols-[minmax(210px,1fr)_minmax(0,1.7fr)_minmax(210px,1fr)] items-start gap-6 xl:max-[1399px]:gap-5 lg:max-[1279px]:gap-4.5 max-[380px]:gap-4 xl:grid-cols-[minmax(230px,1fr)_minmax(0,2fr)_minmax(230px,1fr)] min-[1400px]:grid-cols-[250px_minmax(0,1fr)_270px] lg:max-[1199px]:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)] lg:max-[1199px]:[&>*:nth-child(4)]:col-span-full lg:max-[1199px]:[&>*:nth-child(4)]:grid lg:max-[1199px]:[&>*:nth-child(4)]:grid-cols-2 lg:max-[1199px]:[&>*:nth-child(4)]:items-start md:max-lg:!grid md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:max-lg:[&>*:nth-child(2)]:col-start-1 md:max-lg:[&>*:nth-child(2)]:row-start-2 md:max-lg:[&>*:nth-child(3)]:col-span-full md:max-lg:[&>*:nth-child(3)]:row-start-3 md:max-lg:[&>*:nth-child(4)]:col-start-2 md:max-lg:[&>*:nth-child(4)]:row-start-2 min-[1200px]:!grid-cols-[294px_minmax(0,1fr)_294px] max-lg:flex max-lg:flex-col max-lg:gap-5 max-lg:pt-0 max-md:gap-5 xl:max-[1399px]:-mt-1.5">
    <div className="col-span-full mb-1 flex items-center justify-between gap-3 max-md:hidden"><div><p className="text-xs text-muted">{new Date().toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}</p><h1 className="mt-1.75 text-[clamp(24px,3vw,32px)] font-semibold tracking-[-.035em] max-[380px]:text-[25px]">{formatMessage(t("Your training, your progress, {name}."), { name: firstName })}</h1></div></div>
    <aside ref={leftColumn} style={{ "--dashboard-sticky-top": `${leftTop}px` } as React.CSSProperties} className="col-start-1 row-start-2 flex min-w-0 flex-col gap-5.5 lg:sticky lg:top-(--dashboard-sticky-top) lg:self-start max-lg:w-full max-md:contents">
      <Card className="mt-5.5 rounded-lg text-center lg:mt-0 max-lg:hidden"><CardContent><div className="mt-3 mb-3.5 flex justify-center [&>button]:h-16.5 [&>button]:w-16.5 [&>button]:border-4 [&>button]:border-surface [&>button]:text-[23px] lg:[&>button]:h-14 lg:[&>button]:w-14"><ProfileButton /></div><h1 className="mb-1.5 text-xl font-bold">{user?.name ?? t("Athlete")}</h1><div className="my-5.5 grid grid-cols-3"><div><small className="block text-[10px] text-muted">{t('Workouts')}</small><strong className="mt-1.25 block text-[19px] font-semibold">{progress?.overallWorkoutTotals?.totalWorkouts ?? "—"}</strong></div><div><small className="block text-[10px] text-muted">{t('Runs')}</small><strong className="mt-1.25 block text-[19px] font-semibold">{progress?.runSummary?.runsCount ?? "—"}</strong></div><div><small className="block text-[10px] text-muted">{t('Distance')}</small><strong className="mt-1.25 block text-[19px] font-semibold">{(progress?.runSummary?.totalDistanceKm ?? 0).toFixed(1)}<em className="ml-0.75 text-[10px] not-italic">km</em></strong></div></div><button className="flex min-h-11 w-full items-center justify-center gap-2 pt-2 text-xs font-medium text-moss" onClick={() => navigate("activity")}>{t('Your training log')}</button></CardContent></Card>

    <div className="hidden w-full max-md:order-first max-md:block"><HomeWeeklyStreak entries={trainingEntries} selectedDate={reportDate} onSelectDate={setReportDate} onChooseDate={() => setDateOpen(true)} /></div>
    <div className="hidden w-full max-md:order-2 max-md:block"><NutritionSummary nutrition={progress?.dailyNutrition} loading={loading} onOpen={() => navigate("nutrition")} compact /></div>
    <div className="hidden w-full max-md:order-3 max-md:block"><DailySteps homeCard selectedDate={reportDate} /></div>
    {!completed.length && !loading && !error && <button type="button" onClick={() => navigateTo("/welcome")} className="hidden min-h-16 w-full items-center justify-between gap-3 bg-surface px-4 py-3 text-left hover:bg-soft max-md:order-4 max-md:flex">
      <span><strong className="block text-sm">{t("Find your starting plan")}</strong><span className="mt-1 block text-xs text-muted">{t("Choose your goal and training style")}</span></span>
      <Plus size={18} className="shrink-0 text-accent" aria-hidden="true" />
    </button>}
    {!loading && !error && <div className="hidden w-full max-md:order-5 max-md:block">
      <div className="flex items-center justify-between gap-3 bg-surface p-4">
        {nextWorkout ? <><div className="min-w-0"><p className="text-xs text-muted">{t("Next workout")} · {prettyDate(nextWorkout.scheduledAt)}</p>
          <h2 className="mt-1 text-lg font-bold wrap-anywhere">{nextWorkout.title}</h2>
          <button type="button" onClick={() => navigateTo("/workouts/all/scheduled")}
            className="mt-1 min-h-8 text-left text-xs font-semibold text-accent">{t("View all scheduled workouts")}</button>
        </div>
        <button type="button" onClick={() => isGpsActivity(nextWorkout.activityType) && !gpsVariant(nextWorkout.activityType, nextWorkout.activityVariant).manualOnly
          ? navigateTo(gpsActivityTracker(nextWorkout.activityType), { state: { returnTo: "/", startRun: true, plannedWorkoutId: nextWorkout.id, goalKm: Number(nextWorkout.distanceKm) || undefined, planTitle: nextWorkout.title, activityVariant: nextWorkout.activityVariant } })
          : navigateTo(`/workouts/all/scheduled?sessionAction=start&sessionId=${encodeURIComponent(nextWorkout.id)}`, { state: { returnTo: "/" } })} aria-label={`Start ${nextWorkout.title}`} className="grid size-11 shrink-0 place-items-center bg-action text-on-bright"><Play size={20} fill="currentColor" /></button></> : <div className="min-w-0"><p className="text-xs text-muted">{t("Next scheduled workout")}</p><h2 className="mt-1 text-lg font-bold">{t("No upcoming workouts")}</h2></div>}
      </div>
      {!nextWorkout && <button type="button" onClick={() => navigateTo("/workouts/all/scheduled")} className="mt-px min-h-10 w-full bg-surface text-sm font-semibold text-accent hover:bg-soft">{t("View all scheduled workouts")}</button>}
    </div>}
    <div className="max-md:hidden"><TrainingTracker entries={trainingEntries} navigate={navigate} selectedDate={reportDate} onSelectDate={setReportDate} onChooseDate={() => setDateOpen(true)} /></div>

      {!completed.length && !loading && !error && <button type="button" onClick={() => navigateTo("/welcome")} className="flex min-h-16 w-full items-center justify-between gap-3 bg-surface p-4 text-left max-md:hidden"><span><strong className="block text-sm">{t("Find your starting plan")}</strong><span className="mt-1 block text-xs text-muted">{t("Choose your goal and training style")}</span></span><Plus size={18} className="shrink-0 text-accent" aria-hidden="true" /></button>}
      <div className="max-md:hidden"><NutritionSummary nutrition={progress?.dailyNutrition} loading={loading} onOpen={() => navigate("nutrition")} compact /></div>
      <div className="max-md:hidden">{weightAction}</div>
    </aside>
    <section className="col-span-1 col-start-2 row-start-2 min-w-0 max-[1199px]:lg:col-start-2 max-[1199px]:lg:row-start-2 md:max-lg:col-span-full md:max-lg:col-start-1 md:max-lg:row-start-3 max-md:order-6 max-md:w-full lg:pt-2.5">
      <Feedback error={error} loading={loading} />
      <HomeSectionHeader title={t("Quick actions")} onViewAll={() => navigate("activity")} className="max-md:hidden" />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 max-md:hidden">
        <button className="flex min-h-[94px] items-center gap-3 bg-action p-5 text-left text-on-bright hover:bg-action-hover" onClick={() => navigateTo("/workouts/gym/discover", { state: { fromLog: true, returnTo: "/" } })}>
          <span className="flex-1"><strong className="block text-lg">{t('Log strength')}</strong><small className="mt-1 block text-xs">{t('Plan your session')}</small></span>
          <Plus size={22} className="shrink-0" />
        </button>
        <button className="flex min-h-[94px] items-center gap-3 border border-ink p-5 text-left hover:bg-soft" onClick={onLogActivity}>
          <span className="flex-1"><strong className="block text-lg">{t('Log activity')}</strong><small className="mt-1 block text-xs text-muted">{t('Run, ride, walk, and more')}</small></span>
          <Plus size={22} className="shrink-0" />
        </button>
      </div>
      <ActivityFeed reload={() => load(true)} entries={reportDate === today ? trainingEntries : trainingEntries.filter(entry => localDateKey(entry.date) === reportDate)} onViewAll={() => navigate("activity")} onLogActivity={onLogActivity} />
    </section>
    <aside ref={rightColumn} style={{ "--dashboard-sticky-top": `${rightTop}px` } as React.CSSProperties} className="col-start-3 row-start-2 flex min-w-0 flex-col gap-5.5 lg:sticky lg:top-(--dashboard-sticky-top) lg:self-start max-lg:w-full lg:max-[1199px]:col-start-1 lg:max-[1199px]:row-start-3 md:max-lg:col-start-2 md:max-lg:row-start-2 max-md:hidden">

      <Card className="max-md:order-4"><CardHeader><div className="text-xs text-muted">{t('On your calendar')}</div><CardTitle>{t('Up next')}</CardTitle></CardHeader><CardContent>
        {nextWorkout ? <div className="rounded-xl border border-line bg-soft p-4"><p className="text-xs text-muted">{prettyDate(nextWorkout.scheduledAt)}</p><h3 className="my-2 text-[17px] font-bold tracking-tight">{nextWorkout.title}</h3><p className="text-xs text-muted">{formatTrainingCount(locale, nextWorkout.workoutExercises?.length ?? 0, "exercise")} · {formatTrainingCount(locale, nextWorkout.workoutExercises?.reduce((sum, item) => sum + item.sets, 0) ?? 0, "set")}</p><div className="mt-4 space-y-2">{nextWorkout.workoutExercises?.slice(0, 3).map((item, index) => <div key={index} className="flex gap-2 text-xs"><span className="text-muted">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate">{item.exerciseName}</span><span className="text-muted">{item.sets} × {item.reps}</span></div>)}</div></div> : <div className="py-4"><CalendarDays size={24} className="text-muted" /><h3 className="mt-3 font-semibold">{t('A fresh start awaits.')}</h3><p className="mt-2 text-xs leading-5 text-muted">{t('Choose a few movements and make a plan for your next session.')}</p></div>}
        <Button className="mt-4 w-full justify-center" onClick={() => navigateTo("/workouts/all/scheduled")}>{t(nextWorkout ? "View schedule" : "Plan your first workout")}</Button>
      </CardContent></Card>
      <Card className="max-md:hidden"><CardHeader><CardTitle>{t('Running summary')}</CardTitle></CardHeader><CardContent><div className="flex items-end justify-between gap-3"><strong className="text-3xl font-bold tracking-tight">{(progress?.runSummary?.totalDistanceKm ?? 0).toFixed(1)}<small className="ml-1 text-sm font-normal text-muted">km</small></strong><span className="text-xs text-muted">{progress?.runSummary?.runsCount ?? 0} runs</span></div><button className="mt-5 flex min-h-11 w-full items-center gap-2 pt-2 text-left text-xs font-medium text-moss" onClick={() => navigate("runs")}>{t('View your runs')}</button></CardContent></Card>
    <div className="flex w-full min-w-0 flex-col gap-5.5 rounded-[14px] border border-line bg-surface p-5"><DailySteps compact selectedDate={reportDate} className="w-full" /></div>
    </aside>
    <Dialog open={dateOpen} onOpenChange={setDateOpen} title={t("Choose date")} popup squarePopup>
      <CalendarDatePicker selected={reportDate} today={today} maxDate={today} locale={locale} onSelect={date => { setReportDate(date); setDateOpen(false); }} />
    </Dialog>
  </div>;
};
