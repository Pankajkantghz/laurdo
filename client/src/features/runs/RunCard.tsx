import { RunningIcon } from "../../components/common/RunningIcon";
import { Pencil, Trash2, Trophy } from "lucide-react";
import { Avatar } from "../auth/Avatar";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";

export type Run = { source?: string; id: string; distanceKm: number; durationSeconds: number; caloriesBurned: number | null; paceSecPerKm: number | null; ranAt: string };
export const formatPace = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
export const formatRunTime = (seconds: number) => seconds >= 3600 ? `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
export const RunCard = ({ run, longest, busy, edit, remove }: { run: Run; longest: boolean; busy: boolean; edit: () => void; remove: () => void }) => {
  const { user } = useApi();
  const hour = new Date(run.ranAt).getHours();
  return (
    <article className="min-w-0 rounded-2xl border border-line bg-surface p-6 max-md:px-4.5 max-md:py-5">
      <header className="flex items-center gap-2.5">
        <Avatar className="size-9 shrink-0" id={user?.avatarId} />
        <div className="min-w-0 flex-1">
          <strong className="wrap-anywhere text-xs font-semibold">{user?.name ?? "Your run"}</strong>
          <p className="mt-1 text-[10px] leading-relaxed text-muted">{prettyDate(run.ranAt)} · {new Date(run.ranAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <RunningIcon size={20} className="shrink-0 text-moss" />
      </header>
      <h3 className="mt-5.5 text-[21px] font-semibold tracking-[-.03em]">{hour < 12 ? "Morning run" : hour < 17 ? "Afternoon run" : "Evening run"}</h3>
      <dl className="my-5.5 grid grid-cols-3">
        {[{ label: "Distance", value: <>{Number(run.distanceKm).toFixed(2)}<small className="ml-1 text-[10px] font-normal text-muted">km</small></> }, { label: "Pace", value: <>{run.paceSecPerKm != null ? formatPace(Math.round(run.paceSecPerKm)) : "—"}<small className="ml-1 text-[10px] font-normal text-muted">/km</small></> }, { label: "Duration", value: formatRunTime(run.durationSeconds) }].map((stat) => (
          <div className="min-w-0 border-l border-line pl-4.5 first:border-l-0 first:pl-0 max-md:pl-3" key={stat.label}>
            <dt className="text-[10px] text-muted">{stat.label}</dt>
            <dd className="mt-2 text-[18px] font-semibold tracking-tight tabular-nums md:text-[21px]">{stat.value}</dd>
          </div>
        ))}
      </dl>
      {longest && <p className="mb-4 flex items-center gap-1.75 rounded-lg bg-accent-soft px-3 py-2.5 text-[10px] text-moss"><Trophy size={14} />Longest run in this period</p>}
      <footer className="flex items-center gap-1 border-t border-line pt-3">
        <span className="min-w-0 flex-1 text-[10px] text-muted">{run.caloriesBurned == null ? "Manually logged" : `${run.caloriesBurned.toLocaleString()} kcal burned`}</span>
        <button className="flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[11px] text-muted hover:bg-soft hover:text-ink disabled:opacity-50" type="button" disabled={busy} onClick={edit} aria-label={`Edit run from ${prettyDate(run.ranAt)}`}><Pencil size={15} />Edit</button>
        <button className="flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[11px] text-muted hover:bg-soft hover:text-[#df6363] disabled:opacity-50" type="button" disabled={busy} onClick={remove} aria-label={`Delete run from ${prettyDate(run.ranAt)}`}><Trash2 size={15} />Delete</button>
      </footer>
    </article>
  );
};
