import { notify } from "../../lib/notifications";
import { LogEditor } from "../activity/LogEditor";
import { Feedback } from "../../components/common/Feedback";
import { useState } from "react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityLabel } from "../../lib/activity-types";
import { ShareActivity } from "../../components/common/ShareActivity";
import { Avatar } from "../auth/Avatar";
import { useApi } from "../../lib/api-context";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { ClipboardList, Pencil, Trash2, MoreHorizontal, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { prettyDate } from "../../lib/api";
import type { TrainingEntry } from "./TrainingTracker";

const sport = (entry: TrainingEntry) => entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM");
const duration = (seconds?: number) => {
  if (!seconds || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m ${Math.floor(seconds % 60)}s`;
};
const metrics = (entry: TrainingEntry) => {
  const type = sport(entry);
  if (type === "GYM") return [
    { label: "Exercises", value: String(entry.exerciseCount ?? 0), unit: "" },
    { label: "Sets", value: String(entry.sets), unit: "" },
    { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
  ];
  const seconds = entry.distanceKm > 0 && entry.durationSeconds ? Math.round(entry.durationSeconds / entry.distanceKm) : null;
  return [
    ...(type === "YOGA" ? [] : [{ label: "Distance", value: entry.distanceKm > 0 ? entry.distanceKm.toFixed(2) : "—", unit: entry.distanceKm > 0 ? "km" : "" }]),
    { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
    ...(type === "RUN" ? [{ label: "Average pace", value: seconds == null ? "—" : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, unit: seconds == null ? "" : "/km" }] : []),
  ];
};
const timeLabel = (date: string) => `${prettyDate(date)} · ${new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(date))}`;

export const ActivityFeed = ({ entries, onViewAll, reload }: { entries: TrainingEntry[]; onViewAll: () => void; reload: () => Promise<void> }) => {
  const { api, user } = useApi();
  const [editing, setEditing] = useState<TrainingEntry | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const remove = async (entry: TrainingEntry) => {
    if (removing || !window.confirm(`Delete “${entry.title}”? This cannot be undone.`)) return;
    setRemoving(entry.id); setActionError(null);
    try {
      await api.request(`/${(entry.recordKind ?? entry.kind) === "workout" ? "workouts" : "runs"}/${entry.id}`, { method: "DELETE" });
      setSelected(null);
      notify.success("Activity deleted.");
      await reload();
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not delete activity."); }
    finally { setRemoving(null); }
  };
  const [selected, setSelected] = useState<TrainingEntry | null>(null);
  const endToday = new Date(); endToday.setHours(23, 59, 59, 999);
  const activities = entries.filter(entry => new Date(entry.date) <= endToday).sort((a, b) => b.date.localeCompare(a.date));
  const pagination = usePagination(activities, 7, "", reload);
  const shareText = (entry: TrainingEntry) => [
    `${user?.name ?? "My"} · ${entry.title}`,
    `${activityLabel(sport(entry))} · ${timeLabel(entry.date)}`,
    ...metrics(entry).map(stat => `${stat.label}: ${stat.value} ${stat.unit}`.trim()),
    ...(entry.exercises ?? []).map(item => `${item.exerciseName}: ${item.sets} sets × ${item.reps} reps${item.weight == null ? "" : ` · ${Number(item.weight)} kg`}`),
    "Logged with Laurdo",
  ].join("\n");
  const statList = (entry: TrainingEntry) => <dl className="home-session-stats">{metrics(entry).map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}{stat.unit && <small>{stat.unit}</small>}</dd></div>)}</dl>;
  return <>
    <Card className="activity-feed home-training-feed">
      <CardHeader><div className="home-feed-title-row"><CardTitle>Recent activity</CardTitle><button type="button" onClick={onViewAll}>View all<ArrowUpRight size={14} aria-hidden="true" /></button></div></CardHeader>
      <CardContent><Feedback error={actionError} />{activities.length ? <div className="home-session-list" role="region" aria-label="Recent activities" tabIndex={0}>
        {pagination.items.map(entry => <article className="home-session-card" key={`${entry.kind}-${entry.id}`}>
          <div className="home-session-author"><Avatar id={user?.avatarId} /><div><strong>{user?.name ?? "Your activity"}</strong><time dateTime={entry.date}>{timeLabel(entry.date)}</time></div><details className="home-activity-menu" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}><summary title="Activity options" aria-label={`Options for ${entry.title}`}><MoreHorizontal size={20} aria-hidden="true" /></summary><div><button type="button" disabled={Boolean(removing)} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); setActionError(null); setEditing(entry); }}><Pencil size={16} aria-hidden="true" />Edit activity</button><button className="home-activity-delete" type="button" disabled={Boolean(removing)} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); void remove(entry); }}><Trash2 size={16} aria-hidden="true" />Delete activity</button></div></details></div>
          <div className="home-session-heading"><span className="home-session-icon"><ActivityTypeIcon type={sport(entry)} size={20} /></span><div><h3><button type="button" onClick={() => setSelected(entry)}>{entry.title}</button></h3></div></div>
          {statList(entry)}
          {sport(entry) === "GYM" && Boolean(entry.exercises?.length) && <div className="home-workout-preview"><ol>{entry.exercises?.slice(0, 3).map((exercise, index) => <li key={index}><span className="home-preview-sets">{exercise.sets}<small>sets</small></span><div><strong>{exercise.exerciseName}</strong><span>{exercise.reps} reps{exercise.weight == null ? "" : Number(exercise.weight) === 0 ? " · Bodyweight" : ` · ${Number(exercise.weight).toLocaleString()} kg`}</span></div></li>)}</ol>{(entry.exercises?.length ?? 0) > 3 && <p>+{(entry.exercises?.length ?? 0) - 3} more exercises</p>}</div>}
          <footer><div className="home-session-actions"><div className="home-session-navigation"><ShareActivity disabled={Boolean(removing)} showIcon={false} title={entry.title} text={shareText(entry)} /><button className="home-session-details" type="button" onClick={() => setSelected(entry)} aria-label={`View details for ${entry.title}`}>View details</button></div></div></footer>
        </article>)}
        <Pagination {...pagination} label="activities" />
      </div> : <div className="home-feed-empty"><span><ClipboardList size={25} /></span><h3>No activities yet</h3><p>Your completed sessions will appear here.</p></div>}</CardContent>
    </Card>
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null); }} className="home-activity-details-dialog" title={selected?.title ?? "Activity details"} description={selected ? `${activityLabel(sport(selected))} · ${timeLabel(selected.date)}` : undefined}>
      {selected && <div className="home-session-detail-body">{statList(selected)}{Boolean(selected.exercises?.length) && <section><h3>Exercises</h3><ol>{selected.exercises?.map((item, index) => <li key={index}><span>{String(index + 1).padStart(2, "0")}</span><div><strong>{item.exerciseName}</strong><p>{item.sets} sets × {item.reps} reps{item.weight == null ? "" : ` · ${Number(item.weight)} kg`}</p></div></li>)}</ol></section>}<Feedback error={actionError} /><div className="home-detail-actions"><div className="home-detail-management"><Button variant="outline" disabled={Boolean(removing)} onClick={() => { const entry = selected; setSelected(null); setActionError(null); setEditing(entry); }}><Pencil size={16} />Edit activity</Button><Button variant="ghost" className="home-detail-delete" disabled={Boolean(removing)} onClick={() => void remove(selected)}><Trash2 size={16} />{removing === selected.id ? "Deleting…" : "Delete activity"}</Button></div></div></div>}
    </Dialog>
    {editing && <LogEditor entry={{ id: editing.id, kind: editing.recordKind ?? editing.kind }} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload().catch(error => setActionError(error instanceof Error ? error.message : "Could not refresh activities.")); }} />}
  </>;
};
