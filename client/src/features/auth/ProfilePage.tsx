import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { StreakBadge } from "../../components/common/StreakBadge";
import "./profile-mobile.css";
import "./profile-desktop.css";
import { ProfileDesktopSummary } from "./ProfileDesktopSummary";
import { ProfileTrainingOverview, profileWeek } from "./ProfileTrainingOverview";
import { Dialog } from "../../components/ui/dialog";
import { localDateKey } from "../../lib/dates";
import { useDataRevision } from "../../lib/data-sync";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { SortControl } from "../../components/common/SortControl";
import { ShareActivity } from "../../components/common/ShareActivity";
import { type Nutrition } from "../progress/NutritionSection";
import { NutritionGoals } from "../progress/NutritionGoals";
import { DailyNutritionHistory } from "../progress/DailyNutritionHistory";
import { PageLoading } from "../../components/common/PageLoading";
import { useCallback, useEffect, useState } from "react";
import { ListChecks, ArrowRight, ChartNoAxesCombined, Utensils, LogOut, Ruler, Weight } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Avatar } from "./Avatar";
import { ProfileButton } from "./ProfileButton";
import { Feedback } from "../../components/common/Feedback";
import { prettyDate } from "../../lib/api";

const emptyNutritionHistory: Nutrition[] = [];
type Report = { nutritionHistory?: { entries: Nutrition[] }; dailyNutrition: Nutrition; overallWorkoutTotals: { totalWorkouts: number; totalSets: number }; runSummary: { runsCount: number; totalDistanceKm: number; entries: { source?: string; id: string; ranAt: string; distanceKm: number }[] } };
type Workout = { distanceKm?: number | null; durationSeconds?: number | null; activityType?: ActivityType; id: string; title: string; scheduledAt: string; workoutExercises: { id: string; exerciseName: string; sets: number; reps: number; weight: number | string | null; isBodyweight?: boolean; restSeconds?: number | null }[] };

export const ProfilePage = ({ navigate }: { navigate: (page: "activity" | "progress") => void }) => {
  const { api, user, logout } = useApi();
  const dataRevision = useDataRevision();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    void api.request<{ data: { isAdmin: boolean } }>("/admin/access").then(result => { if (active) setIsAdmin(result.data.isAdmin); }).catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [api]);
  const [activitySort, setActivitySort] = useState("newest");
  const [activityFilter, setActivityFilter] = useState("all");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState("progress");
  const [report, setReport] = useState<Report | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (throwOnError = false) => {
    setLoading(true); setError(null);
      try {
        const [progress, history] = await Promise.all([api.request<{ data: Report }>("/reports/progress"), api.request<{ data: Workout[] }>("/workouts?status=COMPLETED")]);
        setReport(progress.data); setWorkouts(history.data);
      } catch (err) { setError(err instanceof Error ? err.message : "Could not load profile"); if (throwOnError) throw err; }
      finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load, dataRevision]);
  const today = new Date(); today.setHours(23, 59, 59, 999);
  const entries = [
    ...workouts.map((workout) => ({ id: workout.id, date: workout.scheduledAt, title: workout.title, kind: "workout", activityType: workout.activityType ?? "GYM", distanceKm: workout.distanceKm, durationSeconds: workout.durationSeconds, exercises: workout.workoutExercises ?? [] })),
    ...(report?.runSummary.entries ?? []).filter((run) => run.source !== "WORKOUT").map((run) => ({ id: run.id, date: run.ranAt, title: `${Number(run.distanceKm).toFixed(1)} km run`, kind: "run", activityType: "RUN", distanceKm: run.distanceKm, durationSeconds: null, exercises: [] as Workout["workoutExercises"] })),
  ].filter((entry) => new Date(entry.date) <= today).sort((a, b) => b.date.localeCompare(a.date));
  const filteredEntries = entries.filter((entry) => activityFilter === "all" || entry.activityType === activityFilter).sort((a, b) => activitySort === "title" ? a.title.localeCompare(b.title) : activitySort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  const recentActivities = filteredEntries.slice(0, 5);
  const days = Array.from({ length: 28 }, (_, index) => {
    const date = new Date(today); date.setDate(date.getDate() - 27 + index);
    const key = localDateKey(date);
    return { key, count: entries.filter((entry) => localDateKey(entry.date) === key).length };
  });

  const latestActivity = entries[0];
  const recentCount = days.reduce((sum, day) => sum + day.count, 0);
  const activeWeeks = new Set(entries.map(entry => profileWeek(localDateKey(entry.date))));
  const streakCursor = new Date(`${profileWeek(localDateKey())}T12:00:00`);
  if (!activeWeeks.has(localDateKey(streakCursor))) streakCursor.setDate(streakCursor.getDate() - 7);
  let profileStreak = 0;
  while (activeWeeks.has(localDateKey(streakCursor))) { profileStreak++; streakCursor.setDate(streakCursor.getDate() - 7); }
  return <div className="profile-page profile-reference-mobile profile-desktop-refresh" data-mobile-tab={mobileTab}>
    <section className="profile-overview">
      <div className="profile-header-panel"><div className="profile-identity"><Avatar id={user?.avatarId} className="profile-hero-avatar" /><p className="eyebrow">YOUR PROFILE</p><h1>{user?.name}</h1><p className="text-sm text-muted profile-email">{user?.email}</p><p className="profile-mobile-count">{loading ? "—" : entries.length} activities</p><div className="profile-header-streak"><StreakBadge value={loading ? "—" : profileStreak} /></div><div className="profile-body-measurements"><span><span className="app-icon-label"><Ruler size={13} aria-hidden="true" />Height</span><strong>{user?.heightCm ? `${user.heightCm} cm` : "Not set"}</strong></span><span><span className="app-icon-label"><Weight size={13} aria-hidden="true" />Weight</span><strong>{user?.weightKg ? `${user.weightKg} kg` : "Not set"}</strong></span></div><div className="profile-edit-control">{isAdmin && <Link className="profile-admin-link" to="/admin"><ShieldCheck size={15} aria-hidden="true" />Admin</Link>}<ProfileButton showLabel /><button className="profile-header-logout" aria-label="Log out" title="Log out" type="button" onClick={() => void logout()}><LogOut size={16} aria-hidden="true" />Log out</button></div></div>
      <nav className="profile-mobile-tabs" aria-label="Profile sections">{[{ id: "progress", label: "Progress", icon: ChartNoAxesCombined }, { id: "activities", label: "Activities", icon: ListChecks }, { id: "nutrition", label: "Nutrition", icon: Utensils }].map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={mobileTab === id} onClick={() => setMobileTab(id)}><Icon size={22} aria-hidden="true" />{label}</button>)}</nav></div>
      <ProfileDesktopSummary entries={entries} date={localDateKey()} loading={loading} onSelectDay={setSelectedDay} />
      <div className="profile-mobile-progress"><ProfileTrainingOverview entries={entries} date={localDateKey()} loading={loading} onInsights={() => navigate("progress")} /></div><div className="profile-consistency"><div className="profile-section-heading"><div><p className="eyebrow">LAST 4 WEEKS</p><h2>Your training rhythm</h2></div><span className="profile-active-days">{loading ? "—" : days.filter((day) => day.count > 0).length} active days</span></div><div className="profile-rhythm"><div className="profile-rhythm-count"><strong>{loading ? "—" : recentCount}</strong><p>completed activities</p></div><div className="profile-reference-streak"><ListChecks size={32} aria-hidden="true" /><strong>{loading ? "—" : recentCount}</strong><span>{recentCount === 1 ? "activity" : "activities"}</span></div><div className="profile-calendar" aria-label="Activity over the last 28 days">{days.map((day) => <button type="button" onClick={() => setSelectedDay(day.key)} key={day.key} className={day.count ? "is-active" : ""} title={`${day.key}: ${day.count} activities`} aria-label={`${day.key}: ${day.count} activities`}>{day.count > 0 ? day.count : ""}</button>)}</div></div><p className="profile-calendar-caption">Last 28 days · Tap a day to view activities</p></div>
    </section>
    <nav className="profile-mobile-tabs profile-desktop-section-tabs" aria-label="Profile sections">{[{ id: "progress", label: "Progress", icon: ChartNoAxesCombined }, { id: "activities", label: "Activities", icon: ListChecks }, { id: "nutrition", label: "Nutrition", icon: Utensils }].map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={mobileTab === id} onClick={() => setMobileTab(id)}><Icon size={22} aria-hidden="true" />{label}</button>)}</nav>
    <div className="profile-desktop-progress"><ProfileTrainingOverview entries={entries} date={localDateKey()} loading={loading} onInsights={() => navigate("progress")} /></div>
    <Feedback error={error} />
    <div className="profile-detail-grid"><section className="profile-recent"><div className="profile-section-heading"><div><p className="eyebrow">TRAINING HISTORY</p><h2>Recent activity</h2></div><button onClick={() => navigate("activity")}>View all activity <ArrowRight size={15} /></button></div><div className="profile-activity-filters activity-pill-navigation" aria-label="Activity type">{[{ id: "all", label: "All" }, ...activityTypes].map(({ id, label }) => <button key={id} type="button" aria-pressed={activityFilter === id} onClick={() => setActivityFilter(id)}><ActivityTypeIcon type={id === "all" ? "ALL" : id} size={18} />{label}</button>)}</div><div className="list-sort-row"><SortControl value={activitySort} onChange={setActivitySort} label="Sort profile activities" options={[{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "title", label: "Name A–Z" }]} /></div>{loading ? <PageLoading label="activities" /> : filteredEntries.length ? recentActivities.map((entry) => <div className="profile-shareable-activity" key={`${entry.kind}-${entry.id}`}><button className="profile-activity-row" onClick={() => navigate("activity")}><span className="activity-icon"><ActivityTypeIcon type={entry.activityType} /></span><span><strong>{entry.title}</strong><small>{activityLabel(entry.activityType)} · {prettyDate(entry.date)}</small></span><span className="profile-desktop-activity-metrics">{entry.activityType === "GYM" ? `${entry.exercises.length} exercises · ${entry.exercises.reduce((sum, item) => sum + item.sets, 0)} sets` : entry.distanceKm != null ? `${Number(entry.distanceKm).toFixed(1)} km` : ""}{entry.durationSeconds != null && <small>{Math.round(entry.durationSeconds / 60)} min</small>}</span></button><ShareActivity title={entry.title} text={[`${user?.name ?? "My"} · ${entry.title}`, `${activityLabel(entry.activityType)} · ${prettyDate(entry.date)}`, ...(entry.distanceKm == null ? [] : [`Distance: ${entry.distanceKm} km`]), ...(entry.durationSeconds == null ? [] : [`Duration: ${Math.floor(entry.durationSeconds / 60)}m ${entry.durationSeconds % 60}s`]), ...entry.exercises.map((exercise, index) => `${index + 1}. ${exercise.exerciseName} — ${exercise.sets} sets × ${exercise.reps} reps · ${exerciseWeightLabel(exercise)}${exercise.restSeconds == null ? "" : ` · Rest ${exercise.restSeconds}s`}`), "Logged with Laurdo"].join("\n")} /></div>) : <div className="profile-no-activity"><ListChecks size={28} /><h3>{activityFilter === "all" ? "Your story starts with one session." : `No ${activityFilter === "run" ? "runs" : "strength sessions"} yet.`}</h3><p>Completed activities will appear here.</p></div>}</section>
      <aside className="profile-stats"><h2>All-time totals</h2>{[{ label: "Completed workouts", value: report?.overallWorkoutTotals.totalWorkouts }, { label: "Sets completed", value: report?.overallWorkoutTotals.totalSets }, { label: "Runs logged", value: report?.runSummary.runsCount }, { label: "Distance covered", value: report ? `${Number(report.runSummary.totalDistanceKm).toFixed(1)} km` : undefined }].map((stat) => <div key={stat.label}><span>{stat.label}</span><strong>{loading || error ? "—" : stat.value ?? 0}</strong></div>)}<section className="profile-desktop-latest"><h3>Latest activity</h3>{latestActivity ? <button type="button" onClick={() => setSelectedDay(localDateKey(latestActivity.date))}><ActivityTypeIcon type={latestActivity.activityType} size={22} /><span><strong>{latestActivity.title}</strong><small>{prettyDate(latestActivity.date)}</small></span></button> : <p>No completed activities yet.</p>}</section><button className="scorecard-link" onClick={() => navigate("progress")}>View insights<ArrowRight size={15} /></button></aside>
    </div>
    <section className="profile-mobile-nutrition">
      <div className="profile-nutrition-targets">{loading ? <PageLoading label="nutrition" /> : report && <NutritionGoals intake={report.dailyNutrition} />}</div>
      {mobileTab === "nutrition" && <div className="profile-calorie-history"><DailyNutritionHistory chartHeight={560} entries={report?.nutritionHistory?.entries ?? emptyNutritionHistory} selectedDate={localDateKey()} onSelect={() => {}} /></div>}
    </section>
    <Dialog open={selectedDay !== null} onOpenChange={open => { if (!open) setSelectedDay(null); }} title={selectedDay ? prettyDate(selectedDay) : "Daily activities"} description="Completed activities on this day"><div className="profile-day-activities">{entries.filter(entry => localDateKey(entry.date) === selectedDay).map(entry => <article key={`${entry.kind}-${entry.id}`}><ActivityTypeIcon type={entry.activityType} size={22} /><div><h3>{entry.title}</h3><p>{activityLabel(entry.activityType)}{entry.distanceKm != null ? ` · ${Number(entry.distanceKm).toFixed(1)} km` : entry.exercises.length ? ` · ${entry.exercises.length} exercises · ${entry.exercises.reduce((sum, item) => sum + item.sets, 0)} sets` : ""}{entry.durationSeconds != null ? ` · ${Math.round(entry.durationSeconds / 60)} min` : ""}</p></div></article>)}{!entries.some(entry => localDateKey(entry.date) === selectedDay) && <p className="text-sm text-muted">No activities recorded on this day.</p>}<button type="button" className="profile-day-view-all" onClick={() => { setSelectedDay(null); navigate("activity"); }}>View all activities<ArrowRight size={15} aria-hidden="true" /></button></div></Dialog>

  </div>;
};
