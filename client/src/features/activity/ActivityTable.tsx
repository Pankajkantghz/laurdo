import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityLabel } from "../../lib/activity-types";
import { ShareActivity } from "../../components/common/ShareActivity";
import { prettyDate } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import type { ActivityEntry } from "./ActivityCard";

export const ActivityTable = ({ entries, busy, sort, changeSort, view, edit, remove }: { entries: ActivityEntry[]; busy: boolean; sort: string; changeSort: (value: string) => void; view: (entry: ActivityEntry) => void; edit: (entry: ActivityEntry) => void; remove: (entry: ActivityEntry) => void }) => {
  const { user } = useApi();
  return <div className="activity-table-wrap"><table className="activity-history-table"><caption className="sr-only">Completed strength workouts and runs.</caption><thead><tr><th scope="col">Type</th><th scope="col" aria-sort={sort === "oldest" ? "ascending" : sort === "newest" ? "descending" : "none"}><button onClick={() => changeSort(sort === "newest" ? "oldest" : "newest")}>Date {sort === "oldest" ? "↑" : "↓"}</button></th><th scope="col" aria-sort={sort === "title" ? "ascending" : "none"}><button onClick={() => changeSort(sort === "title" ? "newest" : "title")}>Activity {sort === "title" ? "↑" : ""}</button></th><th scope="col">Duration</th><th scope="col">Distance / volume</th><th scope="col">Sets</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{entries.map((entry) => {
    const run = entry.kind === "run" || (!!entry.activityType && entry.activityType !== "GYM");
    const exercises = entry.exercises ?? [];
    const sets = exercises.reduce((sum, item) => sum + item.sets, 0);
    const volume = exercises.reduce((sum, item) => sum + item.sets * item.reps * Number(item.weight), 0);
    const duration = entry.durationSeconds ?? 0;
    const time = entry.durationSeconds != null ? `${Math.floor(duration / 3600) ? `${Math.floor(duration / 3600)}:` : ""}${String(Math.floor(duration % 3600 / 60)).padStart(2, "0")}:${String(duration % 60).padStart(2, "0")}` : "—";
    const amount = run ? entry.distanceKm == null ? "—" : `${Number(entry.distanceKm).toFixed(2)} km` : `${volume.toLocaleString()} kg`;
    return <tr key={`${entry.kind}-${entry.id}`}><td className="activity-table-type" data-label="Type"><span className="activity-table-sport"><ActivityTypeIcon type={entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM")} size={19} />{entry.kind === "run" ? "Run" : activityLabel(entry.activityType)}</span></td><td className="activity-table-date" data-label="Date">{prettyDate(entry.date)}</td><td className="activity-table-title"><button onClick={() => view(entry)}>{entry.title}</button><span>{run ? "" : `${exercises.length} exercises`}</span></td><td data-label="Duration" className="activity-table-time">{time}</td><td data-label={run ? "Distance" : "Volume"} className="activity-table-amount" data-mobile-label={run ? "Distance" : "Exercises"}><span className="activity-amount-desktop">{amount}</span><span className="activity-amount-mobile">{run ? amount : exercises.length}</span></td><td data-label="Sets" className="activity-table-sets">{run ? "—" : sets}</td><td className="activity-table-actions"><button disabled={busy} onClick={() => edit(entry)}>Edit</button><button className="activity-table-delete" disabled={busy} onClick={() => remove(entry)}>Delete</button><ShareActivity disabled={busy} title={entry.title} text={[`${user?.name ?? "My"} · ${entry.title}`, `${prettyDate(entry.date)}`, run ? `Distance: ${amount} · Duration: ${time}` : `${exercises.length} exercises · ${sets} sets · ${amount} volume${entry.durationSeconds == null ? "" : ` · Duration: ${time}`}`, ...exercises.map((item) => `${item.exerciseName ?? item.exercise?.name ?? "Custom exercise"}: ${item.sets} × ${item.reps} · ${exerciseWeightLabel(item)}`), "Logged with Laurdo"].join("\n")} /></td></tr>;
  })}</tbody></table></div>;
};
