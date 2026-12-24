import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityLabel, type ActivityType } from "../../lib/activity-types";
import { ShareActivity } from "../../components/common/ShareActivity";
import { Dumbbell, Pencil, Trash2 } from "lucide-react";
import { Avatar } from "../auth/Avatar";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";

type Exercise = { exerciseName?: string; exercise?: { name: string } | null; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: number | null; isBodyweight?: boolean };
export type ActivityEntry = { id: string; date: string; title: string; kind: "workout" | "run"; activityType?: ActivityType; exercises?: Exercise[]; distanceKm?: number; durationSeconds?: number; comments?: string | null };
const pace = (distance: number, duration: number) => {
  if (distance <= 0) return "—";
  const seconds = Math.round(duration / distance);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
export const ActivityCard = ({ entry, busy, edit, remove }: { entry: ActivityEntry; busy: boolean; edit: () => void; remove: () => void }) => {
  const { user } = useApi();
  const exercises = entry.exercises ?? [];
  const stats = (entry.kind === "workout" && (!entry.activityType || entry.activityType === "GYM")) ? [
    ...(entry.durationSeconds == null ? [] : [{ label: "Time", value: `${Math.floor(entry.durationSeconds / 60)}m ${entry.durationSeconds % 60}s` }]),
    { label: "Exercises", value: exercises.length },
    { label: "Sets", value: exercises.reduce((sum, item) => sum + item.sets, 0) },
    { label: "Volume", value: `${exercises.reduce((sum, item) => sum + (item.measurementType === "TIME" ? 0 : item.sets * item.reps * Number(item.weight)), 0).toLocaleString(undefined, { maximumFractionDigits: 1 })} kg` },
  ] : [
    { label: "Distance", value: `${Number(entry.distanceKm ?? 0).toFixed(2)} km` },
    { label: "Time", value: `${Math.floor((entry.durationSeconds ?? 0) / 60)}m ${Math.round((entry.durationSeconds ?? 0) % 60)}s` },
    { label: "Pace", value: `${pace(entry.distanceKm ?? 0, entry.durationSeconds ?? 0)} /km` },
  ];
  const displayStats = entry.kind === "run" || entry.activityType === "RUN" ? stats : stats.filter((stat) => stat.label !== "Pace" && !(entry.activityType === "YOGA" && stat.label === "Distance"));
  return <article className="rounded-2xl border border-line bg-surface p-5 md:p-6">
    <header className="flex items-center gap-3"><Avatar id={user?.avatarId} /><div className="min-w-0 flex-1"><strong className="block text-[13px] font-semibold">{user?.name ?? "Your activity"}</strong><p className="mt-1 text-[11px] text-subtle">{prettyDate(entry.date)} · {new Date(entry.date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</p></div><span className="inline-flex items-center gap-1.5 text-[11px] text-subtle"><ActivityTypeIcon type={entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM")} size={15} />{entry.kind === "run" ? "Run" : activityLabel(entry.activityType)}</span></header>
    <h2 className="mt-5 text-lg leading-snug font-semibold tracking-[-.02em]">{entry.title}</h2>{entry.comments && <p className="mt-2 text-sm leading-relaxed text-subtle">{entry.comments}</p>}
    <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">{displayStats.map((stat) => <div key={stat.label}><dt className="text-[11px] text-subtle">{stat.label}</dt><dd className="mt-1.5 text-lg font-semibold tabular-nums">{stat.value}</dd></div>)}</dl>
    {entry.kind === "workout" && exercises.length > 0 && <div className="mt-5 border-t border-line pt-4"><div className="mb-2 flex justify-between gap-3 text-[10px] text-subtle"><span>Exercise</span><span>Sets × reps / time</span></div>{exercises.slice(0, 3).map((exercise, index) => <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-line py-3 last:border-0" key={index}><span className="text-moss"><Dumbbell size={16} /></span><strong className="min-w-0 text-[13px] font-medium">{exercise.exerciseName ?? exercise.exercise?.name ?? "Custom exercise"}</strong><span className="text-right text-xs tabular-nums">{exercise.sets} × {exercise.reps}{exercise.measurementType === "TIME" ? " sec" : ""}<small className="mt-1 block text-[10px] text-subtle">{exerciseWeightLabel(exercise)}</small></span></div>)}{exercises.length > 3 && <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted">Show {exercises.length - 3} more exercises</summary>{exercises.slice(3).map((exercise, index) => <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-line py-3 last:border-0" key={index}><span className="text-moss"><Dumbbell size={16} /></span><strong className="min-w-0 text-[13px] font-medium">{exercise.exerciseName ?? exercise.exercise?.name ?? "Custom exercise"}</strong><span className="text-right text-xs tabular-nums">{exercise.sets} × {exercise.reps}{exercise.measurementType === "TIME" ? " sec" : ""}<small className="mt-1 block text-[10px] text-subtle">{exerciseWeightLabel(exercise)}</small></span></div>)}</details>}</div>}
    <footer className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4"><span className="mr-auto text-[11px] text-subtle">Completed session</span><ShareActivity activity={entry} disabled={busy} text={[`${user?.name ?? "My"} · ${entry.title}`, `${prettyDate(entry.date)}`, ...displayStats.map((stat) => `${stat.label}: ${stat.value}`), ...exercises.map((exercise) => `${exercise.exerciseName ?? exercise.exercise?.name ?? "Custom exercise"}: ${exercise.sets} × ${exercise.reps} ${exercise.measurementType === "TIME" ? "sec" : "reps"} · ${exerciseWeightLabel(exercise)}`), "Logged with Laurdo"].join("\n")} /><button className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs text-subtle hover:bg-soft hover:text-ink disabled:opacity-45" type="button" disabled={busy} onClick={edit} aria-label={`Edit ${entry.title}`}><Pencil size={15} />Edit</button><button className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs text-subtle hover:bg-[#ef77771a] hover:text-[#ef7777] disabled:opacity-45" type="button" disabled={busy} onClick={remove} aria-label={`Delete ${entry.title}`}><Trash2 size={15} />Delete</button></footer>
  </article>;
};
