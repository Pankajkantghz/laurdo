import { RunningIcon } from "../../components/common/RunningIcon";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { StreakBadge } from "../../components/common/StreakBadge";
import { localDateKey } from "../../lib/dates";
import { notify } from "../../lib/notifications";
import { useState, type FormEvent } from "react";
import { Layers3, Dumbbell, Check } from "lucide-react";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";

export type TrainingEntry = { recordKind?: "workout" | "run"; activityType?: string; id: string; date: string; kind: "workout" | "run"; title: string; distanceKm: number; sets: number; durationSeconds?: number; exerciseCount?: number; exercises?: { exerciseName: string; sets: number; reps: number; weight?: number | string | null; isBodyweight?: boolean }[] };
const dayKey = (date: Date) => localDateKey(date);
const weekOf = (date: Date) => {
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - (day.getDay() + 6) % 7);
  return day;
};

export const TrainingTracker = ({ entries, navigate }: { entries: TrainingEntry[]; navigate: (page: "activity") => void }) => {
  const { user } = useApi();
  const [kind, setKind] = useState("all");
  const [open, setOpen] = useState(false);
  const goalKey = `laurdo.training-goals.${user?.id}`;
  const [goals, setGoals] = useState<{ workouts?: number; distance?: number }>(() => {
    try { return JSON.parse(localStorage.getItem(goalKey) ?? "{}"); } catch { return {}; }
  });
  const [workoutGoal, setWorkoutGoal] = useState("");
  const [distanceGoal, setDistanceGoal] = useState("");
  const [error, setError] = useState("");
  const now = new Date();
  const monday = weekOf(now);
  const endToday = new Date(now); endToday.setHours(23, 59, 59, 999);
  const eligible = entries.filter((entry) => new Date(entry.date) <= endToday);
  const latest = [...eligible].sort((a, b) => b.date.localeCompare(a.date))[0];
  const selected = eligible.filter((entry) => kind === "all" || (entry.kind === kind && (kind !== "workout" || !entry.activityType || entry.activityType === "GYM")));
  const weekly = selected.filter((entry) => new Date(entry.date) >= monday);
  const yearly = selected.filter((entry) => new Date(entry.date).getFullYear() === now.getFullYear());
  const weekKeys = new Set(eligible.map((entry) => dayKey(weekOf(new Date(entry.date)))));
  const anchor = new Date(monday);
  if (!weekKeys.has(dayKey(anchor))) anchor.setDate(anchor.getDate() - 7);
  let streak = 0;
  while (weekKeys.has(dayKey(anchor))) { streak++; anchor.setDate(anchor.getDate() - 7); }
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday); date.setDate(date.getDate() + index);
    return { date, active: weekly.some((entry) => localDateKey(entry.date) === dayKey(date)) };
  });
  const weeklyDistance = weekly.reduce((sum, entry) => sum + entry.distanceKm, 0);
  const weeklyWorkouts = weekly.filter((entry) => entry.kind === "workout" && (!entry.activityType || entry.activityType === "GYM")).length;
  const weeklySeconds = weekly.reduce((sum, entry) => sum + (entry.durationSeconds ?? 0), 0);
  const weeklyTime = weeklySeconds > 0 ? weeklySeconds >= 3600 ? `${Math.floor(weeklySeconds / 3600)}h ${Math.floor(weeklySeconds % 3600 / 60)}m` : `${Math.floor(weeklySeconds / 60)}m` : "—";

  const saveGoals = (event: FormEvent) => {
    event.preventDefault();
    const next = { workouts: workoutGoal ? Number(workoutGoal) : undefined, distance: distanceGoal ? Number(distanceGoal) : undefined };
    try { localStorage.setItem(goalKey, JSON.stringify(next)); setGoals(next); setOpen(false); notify.success("Weekly training goals saved on this device."); }
    catch { setError("Could not save goals in this browser."); notify.error("Could not save training goals on this device."); }
  };
  return <Card className="training-tracker"><CardContent>
    <div className="tracker-latest"><p className="text-xs text-muted">Latest activity</p>{latest ? <button className="mt-3 flex w-full items-start gap-3 text-left" onClick={() => navigate("activity")}><span className="activity-icon"><ActivityTypeIcon type={latest.activityType ?? (latest.kind === "run" ? "RUN" : "GYM")} size={20} /></span><span className="min-w-0 flex-1"><strong className="mt-1 block text-sm">{latest.kind === "run" ? "Activity logged" : latest.title}</strong><span className="mt-1 block text-xs text-muted">{prettyDate(latest.date)}</span><span className="mt-2 block text-xs">{(latest.kind === "run" || (latest.activityType && latest.activityType !== "GYM")) ? `${latest.distanceKm.toFixed(2)} km · ${Math.round((latest.durationSeconds ?? 0) / 60)} min` : `${latest.exerciseCount ?? 0} exercises · ${latest.sets} sets`}</span></span></button> : <div className="tracker-empty"><Layers3 size={20} /><div><strong>Your next move starts here</strong><p>Complete a workout or log a run to begin.</p></div></div>}</div>
    <div className="tracker-streak"><p className="mb-4 text-xs font-semibold">Weekly streak</p><div className="flex items-center gap-3"><StreakBadge value={streak} /><div className="flex min-w-0 flex-1 justify-between gap-1">{days.map(({ date, active }, index) => <div key={index} className="text-center"><small className="text-[10px] text-muted">{["M", "T", "W", "T", "F", "S", "S"][index]}</small><span className={`tracker-day ${active ? "active" : ""} ${dayKey(date) === dayKey(now) ? "today" : ""}`} title={`${dayKey(date)}: ${active ? "Workout or run completed" : "No activity"}`}>{active ? <Check size={14} strokeWidth={2.7} aria-label="Active day" /> : date.getDate()}</span></div>)}</div></div></div>
    <div className="tracker-tabs">{[{ id: "all", label: "All activity", icon: Layers3 }, { id: "workout", label: "Gym", icon: Dumbbell }, { id: "run", label: "Run", icon: RunningIcon }].map(({ id, label, icon: Icon }) => <button key={id} aria-label={label} aria-pressed={kind === id} onClick={() => setKind(id)}><Icon size={17} /><span>{id === "all" ? "All" : label}</span></button>)}</div>
    <div className="tracker-period"><h3>This week</h3><strong>{kind === "run" ? weeklyDistance.toFixed(1) : kind === "workout" ? weeklyWorkouts : weekly.length}<small>{kind === "run" ? `${goals.distance ? ` / ${goals.distance}` : ""} km` : kind === "workout" ? `${goals.workouts ? ` / ${goals.workouts}` : ""} sessions` : " activities"}</small></strong>{kind === "workout" ? <dl className="tracker-strength-details">{[
      { label: "Exercises", value: weekly.reduce((sum, entry) => sum + (entry.exerciseCount ?? 0), 0) },
      { label: "Sets", value: weekly.reduce((sum, entry) => sum + entry.sets, 0) },
      { label: "Duration", value: weeklyTime },
    ].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl> : <p>{kind === "workout" ? `${weekly.reduce((sum, entry) => sum + entry.sets, 0)} sets completed` : kind === "run" ? `${weekly.length} ${weekly.length === 1 ? "run" : "runs"} logged` : [weeklyDistance > 0 ? `${weeklyDistance.toFixed(1)} km` : "", weeklyWorkouts > 0 ? `${weeklyWorkouts} strength ${weeklyWorkouts === 1 ? "session" : "sessions"}` : ""].filter(Boolean).join(" · ") || "No activities this week"}</p>}

    </div>
    <div className="tracker-period tracker-year"><h3>This year</h3><strong>{kind === "run" ? yearly.reduce((sum, entry) => sum + entry.distanceKm, 0).toFixed(1) : yearly.length}<small>{kind === "run" ? " km" : kind === "workout" ? " sessions" : " activities"}</small></strong></div>
    <button className="scorecard-link" onClick={() => { setWorkoutGoal(goals.workouts?.toString() ?? ""); setDistanceGoal(goals.distance?.toString() ?? ""); setError(""); setOpen(true); }}>Manage goals</button>
    <Dialog open={open} onOpenChange={setOpen} title="Weekly training goals" description="Set your own targets. Goals are saved on this browser."><form onSubmit={saveGoals} className="space-y-4"><Field label="Strength sessions per week" type="number" min="1" step="1" value={workoutGoal} onChange={(event) => setWorkoutGoal(event.target.value)} placeholder="No goal" /><Field label="Running distance per week (km)" type="number" min="0.1" step="0.1" value={distanceGoal} onChange={(event) => setDistanceGoal(event.target.value)} placeholder="No goal" />{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<Button className="w-full" type="submit">Save goals</Button></form></Dialog>
  </CardContent></Card>;
};
