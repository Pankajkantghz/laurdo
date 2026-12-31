import { Pencil, Trash2 } from "lucide-react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityLabel } from "../../lib/activity-types";
import { prettyDate } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import { ShareActivity } from "../sharing/ShareActivity";
import type { ActivityEntry } from "./ActivityCard";

export function MobileActivityCard({ entry, busy, view, edit, remove }: {
  entry: ActivityEntry; busy: boolean; view: () => void; edit: () => void; remove: () => void;
}) {
  const { user } = useApi();
  const run = entry.kind === "run" || (!!entry.activityType && entry.activityType !== "GYM");
  const exercises = entry.exercises ?? [];
  const sets = exercises.reduce((sum, item) => sum + item.sets, 0);
  const volume = exercises.reduce((sum, item) => sum + (item.measurementType === "TIME" ? 0 : item.sets * item.reps * Number(item.weight)), 0);
  const seconds = entry.durationSeconds;
  const duration = seconds == null ? "—" : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
  const stats = [
    ["Duration", duration],
    run ? ["Distance", entry.distanceKm == null ? "—" : `${entry.distanceKm.toFixed(2)} km`] :
      ["Volume", volume ? `${volume.toLocaleString()} kg` : "—"],
    ...(!run ? [["Sets", String(sets)]] : []),
  ];
  return <article className="grid gap-3 bg-surface p-4">
    <header className="flex min-w-0 items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center bg-action text-on-bright"><ActivityTypeIcon type={entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM")} size={20} /></span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={view} className="text-left text-base font-bold wrap-anywhere text-ink hover:text-accent">{entry.title}</button>
        <p className="mt-0.5 text-xs text-muted">{run ? activityLabel(entry.activityType ?? "RUN") : "Workout"} · {prettyDate(entry.date)}</p>
      </div>
    </header>
    {!run && <p className="text-xs text-muted">{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>}
    <dl className={`grid gap-2 ${run ? "grid-cols-2" : "grid-cols-3"}`}>
      {stats.map(([label, value]) => <div key={label} className="bg-canvas p-2.5">
        <dt className="text-[11px] text-muted">{label}</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{value}</dd>
      </div>)}
    </dl>
    <footer className="grid grid-cols-3 items-center">
      <button type="button" disabled={busy} onClick={edit} aria-label={`Edit ${entry.title}`} title="Edit" className="grid min-h-11 place-items-center text-accent"><Pencil size={20} /></button>
      <button type="button" disabled={busy} onClick={remove} aria-label={`Delete ${entry.title}`} title="Delete" className="grid min-h-11 place-items-center text-muted hover:text-danger"><Trash2 size={20} /></button>
      <span className="grid place-items-center"><ShareActivity iconOnly disabled={busy} activity={entry} text={[
        `${user?.name ?? "My"} · ${entry.title}`, prettyDate(entry.date),
        ...stats.map(([label, value]) => `${label}: ${value}`), "Logged with Laurdo",
      ].join("\n")} /></span>
    </footer>
  </article>;
}
