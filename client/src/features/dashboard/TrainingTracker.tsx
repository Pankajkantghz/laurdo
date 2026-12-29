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

export type TrainingSetEntry = { reps: number; weight?: number | string | null; isBodyweight?: boolean; isCompleted?: boolean };
export type TrainingEntry = { recordKind?: "workout" | "run"; hasRoute?: boolean; activityType?: string; id: string; date: string; kind: "workout" | "run"; title: string; distanceKm: number; sets: number; durationSeconds?: number; exerciseCount?: number; comments?: string | null; exercises?: { exerciseName: string; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight?: number | string | null; isBodyweight?: boolean; restSeconds?: number | null; notes?: string | null; setEntries?: TrainingSetEntry[] | null }[] };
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
  const latest = [...eligible].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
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
  return <Card className="rounded-[14px] max-md:order-first"><CardContent className="px-5.5 pt-5 pb-5 max-md:px-5.5 max-md:pb-5">
    <div className="border-b border-line pb-5"><p className="text-xs text-muted">Latest activity</p>{latest ? <button className="mt-3 flex w-full items-center gap-3 text-left" onClick={() => navigate("activity")}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-moss"><ActivityTypeIcon type={latest.activityType ?? (latest.kind === "run" ? "RUN" : "GYM")} size={20} /></span><span className="min-w-0 flex-1"><strong className="block text-sm">{latest.title}</strong><span className="mt-1 block text-xs text-muted">{prettyDate(latest.date)}</span><span className="mt-2 block text-xs">{(latest.kind === "run" || (latest.activityType && latest.activityType !== "GYM")) ? `${latest.distanceKm.toFixed(2)} km · ${Math.round((latest.durationSeconds ?? 0) / 60)} min` : `${latest.exerciseCount ?? 0} exercises · ${latest.sets} sets`}</span></span></button> : <div className="mt-3.5 flex items-start gap-3"><Layers3 size={20} className="mt-0.5 shrink-0 text-moss" /><div><strong className="block text-[13px] leading-snug">Your next move starts here</strong><p className="mt-1 text-xs leading-relaxed text-muted">Complete a workout or log a run to begin.</p></div></div>}</div>
    <div className="border-b border-line pt-5 pb-5"><p className="mb-4 text-xs font-semibold">Weekly streak</p><div className="flex items-center gap-3"><StreakBadge value={streak} /><div className="flex min-w-0 flex-1 justify-between gap-1">{days.map(({ date, active }, index) => <div key={index} className="text-center"><small className="text-[10px] text-muted">{["M", "T", "W", "T", "F", "S", "S"][index]}</small><span className={`mt-1.5 grid size-6.75 place-items-center rounded-full border border-line text-[11px] ${active ? "border-ink bg-ink text-surface" : ""} ${dayKey(date) === dayKey(now) ? "outline-2 outline-offset-2 outline-moss" : ""}`} title={`${dayKey(date)}: ${active ? "Workout or run completed" : "No activity"}`}>{active ? <Check size={14} strokeWidth={2.7} aria-label="Active day" /> : date.getDate()}</span></div>)}</div></div></div>
    <div className="mt-4 grid w-full grid-cols-3 gap-1.5">{[
      { id: "all", label: "All activity", icon: Layers3, count: eligible.length },
      { id: "workout", label: "Workout", icon: Dumbbell, count: eligible.filter((entry) => entry.kind === "workout" && (!entry.activityType || entry.activityType === "GYM")).length },
      { id: "run", label: "Run", icon: RunningIcon, count: eligible.filter((entry) => entry.kind === "run").length },
    ].map(({ id, label, icon: Icon, count }) => <button className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-moss ${kind === id ? "bg-soft font-medium text-accent" : "text-muted hover:bg-soft hover:text-ink"}`} key={id} aria-label={`${label}: ${count}`} aria-pressed={kind === id} onClick={() => setKind(id)}><Icon size={17} /><span>{id === "all" ? "All" : label}</span></button>)}</div>
    <div className="pt-7 pb-5 text-center"><h3 className="text-[10px] tracking-widest text-muted">This week</h3><strong className="mt-2.5 block text-[25px] font-semibold">{kind === "run" ? weeklyDistance.toFixed(1) : kind === "workout" ? weeklyWorkouts : weekly.length}<small className="text-xs font-normal text-muted">{kind === "run" ? `${goals.distance ? ` / ${goals.distance}` : ""} km` : kind === "workout" ? `${goals.workouts ? ` / ${goals.workouts}` : ""} sessions` : " activities"}</small></strong>{kind === "workout" ? <dl className="mt-4 grid grid-cols-3 gap-2.5 text-left">{[
      { label: "Exercises", value: weekly.reduce((sum, entry) => sum + (entry.exerciseCount ?? 0), 0) },
      { label: "Sets", value: weekly.reduce((sum, entry) => sum + entry.sets, 0) },
      { label: "Duration", value: weeklyTime },
    ].map(item => <div key={item.label}><dt className="min-h-4 text-[10px] leading-4 text-muted">{item.label}</dt><dd className="mt-1.5 min-h-6 text-[15px] font-medium leading-6 tabular-nums">{item.value}</dd></div>)}</dl> : <p className="mt-2 text-[10px] text-muted">{kind === "workout" ? `${weekly.reduce((sum, entry) => sum + entry.sets, 0)} sets completed` : kind === "run" ? `${weekly.length} ${weekly.length === 1 ? "run" : "runs"} logged` : [weeklyDistance > 0 ? `${weeklyDistance.toFixed(1)} km` : "", weeklyWorkouts > 0 ? `${weeklyWorkouts} strength ${weeklyWorkouts === 1 ? "session" : "sessions"}` : ""].filter(Boolean).join(" · ") || "No activities this week"}</p>}

    </div>
    <div className="py-5 text-center"><h3 className="text-[10px] tracking-widest text-muted">This year</h3><strong className="mt-2.5 block text-[25px] font-semibold">{kind === "run" ? yearly.reduce((sum, entry) => sum + entry.distanceKm, 0).toFixed(1) : yearly.length}<small className="text-xs font-normal text-muted">{kind === "run" ? " km" : kind === "workout" ? " sessions" : " activities"}</small></strong></div>
    <div className="mt-2 flex justify-center"><button className="min-h-10 px-2 text-xs font-medium text-moss hover:underline" type="button" onClick={() => { setWorkoutGoal(goals.workouts?.toString() ?? ""); setDistanceGoal(goals.distance?.toString() ?? ""); setError(""); setOpen(true); }}>Manage goals</button></div>
    <Dialog open={open} onOpenChange={setOpen} title="Weekly training goals" description="Set your own targets. Goals are saved on this browser."><form onSubmit={saveGoals} className="space-y-4"><Field className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(180px,1fr)] items-center gap-x-4 gap-y-1 [&>label]:mb-0 [&>label]:text-xs [&>input]:w-full [&>input]:min-w-0 max-sm:grid-cols-1 max-sm:gap-y-2" label="Strength sessions per week" type="number" min="1" step="1" value={workoutGoal} onChange={(event) => setWorkoutGoal(event.target.value)} placeholder="No goal" /><Field className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(180px,1fr)] items-center gap-x-4 gap-y-1 [&>label]:mb-0 [&>label]:text-xs [&>input]:w-full [&>input]:min-w-0 max-sm:grid-cols-1 max-sm:gap-y-2" label="Running distance per week (km)" type="number" min="0.1" step="0.1" value={distanceGoal} onChange={(event) => setDistanceGoal(event.target.value)} placeholder="No goal" />{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<Button className="w-full" type="submit">Save goals</Button></form></Dialog>
  </CardContent></Card>;
};
