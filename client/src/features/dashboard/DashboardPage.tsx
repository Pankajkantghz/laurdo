import { useDataRevision } from "../../lib/data-sync";
import { DailySteps } from "../runs/DailySteps";
import { MobileHomeSummary } from "./MobileHomeSummary";
import { TrainingTracker, type TrainingEntry } from "./TrainingTracker";
import { ProfileButton } from "../auth/ProfileButton";
import { ActivityFeed } from "./ActivityFeed";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, Dumbbell, Plus, Flame, ArrowUpRight } from "lucide-react";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";

type Props = { navigate: (page: "workouts" | "runs" | "activity" | "progress" | "nutrition") => void; onLogActivity: () => void };
type Progress = { weeklyTrainingVolume?: { totalSets: number; from: string; to: string }; overallWorkoutTotals?: { totalWorkouts: number; totalSets: number; totalVolume: number }; runSummary?: { runsCount: number; totalDistanceKm: number; entries: { source?: string; id: string; ranAt: string; distanceKm: number; durationSeconds: number }[] }; habitSummary?: { completedToday: number; totalHabits: number }; dailyNutrition?: { calories: number; protein: number; waterMl: number }; movementFocusAnalytics?: Record<string, { label: string; progression: { workoutId: string; date: string; totalVolume: number; maxWeight: number }[] }>; };
type Workout = { activityType?: string; distanceKm?: number | null; durationSeconds?: number | null; id: string; title: string; scheduledAt: string; status: string; workoutExercises?: { exerciseName: string; sets: number; reps: number; weight?: number | string | null; isBodyweight?: boolean }[] };

export const DashboardPage = ({ navigate, onLogActivity }: Props) => {
  const { api, user } = useApi();
  const leftColumn = useRef<HTMLElement>(null);
  const rightColumn = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => {
      const navbar = document.querySelector(".site-topbar")?.getBoundingClientRect().height ?? 64;
      for (const column of [leftColumn.current, rightColumn.current]) {
        if (column) column.style.setProperty("--home-sticky-top", `${Math.min(navbar + 20, window.innerHeight - column.getBoundingClientRect().height - 24)}px`);
      }
    };
    const observer = new ResizeObserver(update);
    for (const column of [leftColumn.current, rightColumn.current]) if (column) observer.observe(column);
    window.addEventListener("resize", update);
    update();
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  const dataRevision = useDataRevision();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [completed, setCompleted] = useState<Workout[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (throwOnError = false) => {
      setLoading(true); setError(null);
      try {
        const [report, plans, history] = await Promise.all([
          api.request<{ data: Progress }>("/reports/progress"),
          api.request<{ data: Workout[] }>("/workouts"),
          api.request<{ data: Workout[] }>("/workouts?status=COMPLETED"),
        ]);
        setProgress(report.data); setWorkouts(plans.data); setCompleted(history.data);
      } catch (err) { setError(err instanceof Error ? err.message : "Could not load dashboard"); if (throwOnError) throw err; }
      finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load, dataRevision]);

  const nextWorkout = workouts.find((workout) => new Date(workout.scheduledAt) >= new Date()) ?? workouts[0];
  const trainingEntries: TrainingEntry[] = [
    ...completed.map((workout): TrainingEntry => ({ recordKind: "workout", id: workout.id, date: workout.scheduledAt, kind: workout.activityType === "RUN" ? "run" : "workout", activityType: workout.activityType, title: workout.title, distanceKm: workout.distanceKm ?? 0, durationSeconds: workout.durationSeconds ?? undefined, exerciseCount: workout.workoutExercises?.length ?? 0, exercises: workout.workoutExercises, sets: workout.workoutExercises?.reduce((sum, item) => sum + item.sets, 0) ?? 0 })),
    ...(progress?.runSummary?.entries ?? []).filter((run) => run.source !== "WORKOUT").map((run): TrainingEntry => ({ recordKind: "run", id: run.id, date: run.ranAt, kind: "run", title: "Running", distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds, sets: 0 })),
  ];
  const firstName = user?.name?.split(" ")[0] ?? "athlete";
  return <div className="strava-home-grid">
    <div className="home-welcome"><div><p>{new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}</p><h1>Make today count, {firstName}.</h1></div></div>
    <aside ref={leftColumn} className="home-profile-column">
      <Card className="athlete-profile-card"><CardContent><div className="profile-card-avatar"><ProfileButton /></div><h1>{user?.name ?? "Athlete"}</h1><div className="profile-totals"><div><small>Workouts</small><strong>{progress?.overallWorkoutTotals?.totalWorkouts ?? "—"}</strong></div><div><small>Runs</small><strong>{progress?.runSummary?.runsCount ?? "—"}</strong></div><div><small>Distance</small><strong>{(progress?.runSummary?.totalDistanceKm ?? 0).toFixed(1)}<em>km</em></strong></div></div><button className="scorecard-link" onClick={() => navigate("activity")}>Your training log</button></CardContent></Card>

    <TrainingTracker entries={trainingEntries} navigate={navigate} />

    </aside>
    <section className="home-feed-column">
      <Feedback error={error} loading={loading} />
      <div className="feed-heading"><h2>Quick actions</h2><button onClick={() => navigate("activity")}>View all<ArrowUpRight size={14} aria-hidden="true" /></button></div>
    <div className="record-actions"><button onClick={onLogActivity}><span><strong>Log strength</strong><small>Plan your session</small></span><Plus size={20} /></button><button onClick={onLogActivity}><span><strong>Log activity</strong><small>Run, ride, walk, and more</small></span><Plus size={20} /></button></div>
      <ActivityFeed reload={() => load(true)} entries={trainingEntries} onViewAll={() => navigate("activity")} />
    </section>
    <aside ref={rightColumn} className="home-insight-column">

    <Card className="home-nutrition">    <CardHeader><CardTitle>Today’s nutrition</CardTitle></CardHeader>
    <div className="daily-health-summary"><div><span className="daily-icon"><Flame size={19} /></span><strong>{progress?.dailyNutrition?.calories ?? "—"}</strong><small>kcal logged today</small></div><div><span className="daily-icon"><Dumbbell size={19} /></span><strong>{progress?.dailyNutrition?.protein ?? "—"}<em>g</em></strong><small>protein today</small></div><button onClick={() => navigate("nutrition")}><span>Food & nutrition</span><strong>View daily log</strong></button></div></Card>

      <Card className="home-upcoming"><CardHeader><div className="eyebrow">On your calendar</div><CardTitle>Up next</CardTitle></CardHeader><CardContent>
        {nextWorkout ? <div className="next-workout-preview"><p className="text-xs text-muted">{prettyDate(nextWorkout.scheduledAt)}</p><h3>{nextWorkout.title}</h3><p className="text-xs text-muted">{nextWorkout.workoutExercises?.length ?? 0} exercises · {nextWorkout.workoutExercises?.reduce((sum, item) => sum + item.sets, 0) ?? 0} sets</p><div className="mt-4 space-y-2">{nextWorkout.workoutExercises?.slice(0, 3).map((item, index) => <div key={index} className="flex gap-2 text-xs"><span className="text-muted">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate">{item.exerciseName}</span><span className="text-muted">{item.sets} × {item.reps}</span></div>)}</div></div> : <div className="py-4"><CalendarDays size={24} className="text-muted" /><h3 className="mt-3 font-semibold">A fresh start awaits.</h3><p className="mt-2 text-xs leading-5 text-muted">Choose a few movements and make a plan for your next session.</p></div>}
        <Button className="mt-4 w-full justify-center" onClick={() => navigate("workouts")}>{nextWorkout ? "Open workouts" : "Plan your first workout"}</Button>
      </CardContent></Card>
      <Card className="home-running-summary"><CardHeader><CardTitle>Running summary</CardTitle></CardHeader><CardContent><div className="flex items-end justify-between gap-3"><strong className="text-3xl font-bold tracking-tight">{(progress?.runSummary?.totalDistanceKm ?? 0).toFixed(1)}<small className="ml-1 text-sm font-normal text-muted">km</small></strong><span className="text-xs text-muted">{progress?.runSummary?.runsCount ?? 0} runs</span></div><button className="scorecard-link mt-5" onClick={() => navigate("runs")}>View your runs</button></CardContent></Card>
<div className="home-daily-movement"><MobileHomeSummary entries={trainingEntries} onView={() => navigate("activity")} /><DailySteps compact className="home-step-card" /></div>
    </aside>
  </div>;
};
