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
  return <article className="run-feed-card"><header><Avatar id={user?.avatarId} /><div><strong>{user?.name ?? "Your run"}</strong><p>{prettyDate(run.ranAt)} · {new Date(run.ranAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p></div><RunningIcon size={20} className="run-feed-type" /></header><h3>{hour < 12 ? "Morning run" : hour < 17 ? "Afternoon run" : "Evening run"}</h3><dl className="run-feed-stats"><div><dt>Distance</dt><dd>{Number(run.distanceKm).toFixed(2)}<small>km</small></dd></div><div><dt>Pace</dt><dd>{run.paceSecPerKm != null ? formatPace(Math.round(run.paceSecPerKm)) : "—"}<small>/km</small></dd></div><div><dt>Duration</dt><dd>{formatRunTime(run.durationSeconds)}</dd></div></dl>{longest && <p className="run-feed-highlight"><Trophy size={14} />Longest run in this period</p>}<footer><span>{run.caloriesBurned == null ? "Manually logged" : `${run.caloriesBurned.toLocaleString()} kcal burned`}</span><button type="button" disabled={busy} onClick={edit} aria-label={`Edit run from ${prettyDate(run.ranAt)}`}><Pencil size={15} />Edit</button><button type="button" disabled={busy} className="run-delete" onClick={remove} aria-label={`Delete run from ${prettyDate(run.ranAt)}`}><Trash2 size={15} />Delete</button></footer></article>;
};
