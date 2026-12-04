import { exerciseWeightLabel } from "../../lib/exercise-weight";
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
import {
  ClipboardList,
  Pencil,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import {
  Card,
  CardContent,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { prettyDate } from "../../lib/api";
import type { TrainingEntry } from "./TrainingTracker";
import { HomeSectionHeader } from "./HomeSectionHeader";

const sport = (entry: TrainingEntry) =>
  entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM");
const duration = (seconds?: number) => {
  if (!seconds || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    : `${minutes}m ${Math.floor(seconds % 60)}s`;
};
const metrics = (entry: TrainingEntry) => {
  const type = sport(entry);
  if (type === "GYM")
    return [
      { label: "Exercises", value: String(entry.exerciseCount ?? 0), unit: "" },
      { label: "Sets", value: String(entry.sets), unit: "" },
      { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
    ];
  const seconds =
    entry.distanceKm > 0 && entry.durationSeconds
      ? Math.round(entry.durationSeconds / entry.distanceKm)
      : null;
  return [
    ...(type === "YOGA"
      ? []
      : [
          {
            label: "Distance",
            value: entry.distanceKm > 0 ? entry.distanceKm.toFixed(2) : "—",
            unit: entry.distanceKm > 0 ? "km" : "",
          },
        ]),
    { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
    ...(type === "RUN"
      ? [
          {
            label: "Average pace",
            value:
              seconds == null
                ? "—"
                : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
            unit: seconds == null ? "" : "/km",
          },
        ]
      : []),
  ];
};
const timeLabel = (date: string) =>
  `${prettyDate(date)} · ${new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(date))}`;

export const ActivityFeed = ({
  entries,
  onViewAll,
  onLogActivity,
  reload,
}: {
  entries: TrainingEntry[];
  onViewAll: () => void;
  onLogActivity: () => void;
  reload: () => Promise<void>;
}) => {
  const { api, user } = useApi();
  const [editing, setEditing] = useState<TrainingEntry | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const remove = async (entry: TrainingEntry) => {
    if (
      removing ||
      !window.confirm(`Delete “${entry.title}”? This cannot be undone.`)
    )
      return;
    setRemoving(entry.id);
    setActionError(null);
    try {
      await api.request(
        `/${(entry.recordKind ?? entry.kind) === "workout" ? "workouts" : "runs"}/${entry.id}`,
        { method: "DELETE" },
      );
      setSelected(null);
      notify.success("Activity deleted.");
      await reload();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete activity.",
      );
    } finally {
      setRemoving(null);
    }
  };
  const [selected, setSelected] = useState<TrainingEntry | null>(null);
  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(() => new Set());
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);
  const activities = entries
    .filter((entry) => new Date(entry.date) <= endToday)
    .sort((a, b) => b.date.localeCompare(a.date));
  const pagination = usePagination(activities, 7, "", reload);
  const shareText = (entry: TrainingEntry) =>
    [
      `${user?.name ?? "My"} · ${entry.title}`,
      `${activityLabel(sport(entry))} · ${timeLabel(entry.date)}`,
      ...metrics(entry).map((stat) =>
        `${stat.label}: ${stat.value} ${stat.unit}`.trim(),
      ),
      ...(entry.exercises ?? []).map(
        (item) =>
          `${item.exerciseName}: ${item.sets} sets × ${item.reps} reps${` · ${exerciseWeightLabel(item)}`}`,
      ),
      "Logged with Laurdo",
    ].join("\n");
  const statList = (entry: TrainingEntry, centered = false) => (
    <dl className={`my-5 grid grid-cols-3 items-start gap-3 ${centered ? "my-0 gap-4" : ""}`}>
      {metrics(entry).map((stat) => (
        <div key={stat.label} className={`min-w-0 ${centered ? "grid content-center justify-items-center gap-1.5 text-center" : "pl-3 first:pl-0"}`}>
          <dt className="text-[10px] text-muted">{stat.label}</dt>
          <dd className={`${centered ? "mt-0 leading-8.5" : "mt-1.5"} text-[clamp(16px,2vw,24px)] font-semibold tabular-nums tracking-tight`}>
            {stat.value}
            {stat.unit && <small className="ml-1 text-[10px] font-normal text-muted">{stat.unit}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <>
      <Card className="w-full min-w-0 border-0 bg-transparent shadow-none max-md:order-6">
        <HomeSectionHeader title="Recent activity" onViewAll={onViewAll} />
        <CardContent className="p-0 max-md:!p-0">
          <Feedback error={actionError} />
          {activities.length ? (
            <div
              className="flex flex-col gap-3.5"
              role="region"
              aria-label="Recent activities"
              tabIndex={0}
            >
              {pagination.items.map((entry) => (
                <article
                  className="flex flex-col gap-3.5 rounded-xl border border-line bg-surface p-5 md:p-6"
                  key={`${entry.kind}-${entry.id}`}
                >
                  <div className="mb-1 flex min-w-0 items-center gap-2.5">
                    <span className="size-9 shrink-0">
                      <Avatar id={user?.avatarId} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="block text-xs font-medium">{user?.name ?? "Your activity"}</strong>
                      <time className="mt-1 block text-[10px] leading-normal text-muted" dateTime={entry.date}>{timeLabel(entry.date)}</time>
                    </div>
                    <details
                      className="group relative shrink-0"
                      onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget))
                          event.currentTarget.removeAttribute("open");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.currentTarget.removeAttribute("open");
                          event.currentTarget.querySelector("summary")?.focus();
                        }
                      }}
                    >
                      <summary className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink group-open:bg-soft group-open:text-ink [&::-webkit-details-marker]:hidden"
                        title="Activity options"
                        aria-label={`Options for ${entry.title}`}
                      >
                        <MoreHorizontal size={20} aria-hidden="true" />
                      </summary>
                      <div className="absolute right-0 top-full z-20 mt-1 min-w-42.5 rounded-lg border border-line bg-surface p-1 shadow-lg">
                        <button
                          className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"
                          type="button"
                          disabled={Boolean(removing)}
                          onClick={(event) => {
                            event.currentTarget
                              .closest("details")
                              ?.removeAttribute("open");
                            setActionError(null);
                            setEditing(entry);
                          }}
                        >
                          <Pencil size={16} aria-hidden="true" />
                          Edit activity
                        </button>
                        <button
                          className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs text-red-400 hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"
                          type="button"
                          disabled={Boolean(removing)}
                          onClick={(event) => {
                            event.currentTarget
                              .closest("details")
                              ?.removeAttribute("open");
                            void remove(entry);
                          }}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                          Delete activity
                        </button>
                      </div>
                    </details>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center self-center text-moss [&>svg]:block">
                      <ActivityTypeIcon type={sport(entry)} size={20} />
                    </span>
                    <div>
                      <h3 className="mt-0.5 text-lg font-semibold leading-snug tracking-tight">
                        <button className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss"
                          type="button"
                          onClick={() => setSelected(entry)}
                        >
                          {entry.title}
                        </button>
                      </h3>
                    </div>
                  </div>
                  {statList(entry, true)}
                  {sport(entry) === "GYM" &&
                    Boolean(entry.exercises?.length) && (
                      <div className="min-w-0">
                        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                          {entry.exercises
                            ?.slice(0, expandedExercises.has(`${entry.kind}-${entry.id}`) ? undefined : 3)
                            .map((exercise, index) => (
                              <li className="flex items-center gap-3.5" key={index}>
                                <span className="flex min-w-8.5 shrink-0 flex-col items-center justify-center text-base font-medium tabular-nums leading-tight">
                                  {exercise.sets}
                                  <small className="mt-0.5 text-[9px] font-normal text-muted">sets</small>
                                </span>
                                <div className="min-w-0">
                                  <strong className="block wrap-break-word text-xs font-medium leading-normal">{exercise.exerciseName}</strong>
                                  <span className="mt-0.5 block text-[11px] leading-normal text-muted">
                                    {exercise.reps} reps
                                    {` · ${exerciseWeightLabel(exercise)}`}
                                  </span>
                                </div>
                              </li>
                            ))}
                        </ol>
                        {(entry.exercises?.length ?? 0) > 3 && (
                          <button className="ml-12 mt-2.5 text-left text-[10px] font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss" type="button" aria-expanded={expandedExercises.has(`${entry.kind}-${entry.id}`)} onClick={() => setExpandedExercises((current) => { const next = new Set(current); const key = `${entry.kind}-${entry.id}`; if (next.has(key)) next.delete(key); else next.add(key); return next; })}>
                            {expandedExercises.has(`${entry.kind}-${entry.id}`) ? "Show fewer exercises" : `+${(entry.exercises?.length ?? 0) - 3} more exercises`}
                          </button>
                        )}
                      </div>
                    )}
                  <footer className="flex justify-end border-0 pt-0">
                    <div className="flex w-full items-center justify-end gap-2">
                      <div className="ml-auto flex items-center gap-2 max-md:grid max-md:w-full max-md:grid-cols-2 max-md:[&_.activity-share-control]:w-full max-md:[&_.activity-share-control>button]:w-full">
                        <ShareActivity
                          disabled={Boolean(removing)}
                          showIcon={false}
                          buttonClassName="inline-flex h-11 w-31 items-center justify-center rounded-lg border border-line text-xs font-medium text-muted hover:bg-soft hover:text-ink disabled:opacity-50"
                          title={entry.title}
                          text={shareText(entry)}
                        />
                        <button
                          className="h-11 w-31 rounded-lg border border-transparent bg-[#fc4c02] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#d94302] max-md:w-full"
                          type="button"
                          onClick={() => setSelected(entry)}
                          aria-label={`View details for ${entry.title}`}
                        >
                          View details
                        </button>
                      </div>
                    </div>
                  </footer>
                </article>
              ))}
              <Pagination {...pagination} label="activities" />
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-line bg-surface px-5 py-9 text-center lg:min-h-[max(360px,calc(100dvh-300px))]">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-soft text-muted">
                <ClipboardList size={25} />
              </span>
              <h3 className="text-sm font-semibold">No activities yet</h3>
              <p className="mt-2.5 max-w-70 text-xs leading-relaxed text-muted">Your completed sessions will appear here.</p>
              <Button className="mt-5" onClick={onLogActivity}>Log an activity</Button>
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.title ?? "Activity details"}
        description={
          selected
            ? `${activityLabel(sport(selected))} · ${timeLabel(selected.date)}`
            : undefined
        }
      >
        {selected && (
          <div>
            <div className="rounded-xl border border-line bg-soft px-4 py-4">{statList(selected, true)}</div>
            {Boolean(selected.exercises?.length) && (
              <section className="my-6 rounded-xl border border-line bg-surface p-4">
                <h3 className="mb-2 text-sm font-semibold">Exercises <span className="ml-1 text-xs font-normal text-muted">{selected.exercises?.length}</span></h3>
                <ol className="flex flex-col">
                  {selected.exercises?.map((item, index) => (
                    <li className="flex items-start gap-3 border-b border-line py-3 last:border-b-0" key={index}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-xs font-medium text-moss">{String(index + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <strong className="block text-sm font-medium leading-snug">{item.exerciseName}</strong>
                        <p className="mt-1 text-xs text-muted">
                          {item.sets} sets × {item.reps} reps
                          {` · ${exerciseWeightLabel(item)}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <Feedback error={actionError} />
            <div className="mt-7 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-2">
                <Button
                  variant="outline"
                  className="max-md:w-full max-md:justify-center"
                  disabled={Boolean(removing)}
                  onClick={() => {
                    const entry = selected;
                    setSelected(null);
                    setActionError(null);
                    setEditing(entry);
                  }}
                >
                  <Pencil size={16} />
                  Edit activity
                </Button>
                <Button
                  variant="ghost"
                  className="home-detail-delete !border !border-transparent !bg-[#fc4c02] !text-white hover:!bg-[#d94302] max-md:w-full max-md:justify-center"
                  disabled={Boolean(removing)}
                  onClick={() => void remove(selected)}
                >
                  <Trash2 size={16} />
                  {removing === selected.id ? "Deleting…" : "Delete activity"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>
      {editing && (
        <LogEditor
          entry={{ id: editing.id, kind: editing.recordKind ?? editing.kind }}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload().catch((error) =>
              setActionError(
                error instanceof Error
                  ? error.message
                  : "Could not refresh activities.",
              ),
            );
          }}
        />
      )}
    </>
  );
};
