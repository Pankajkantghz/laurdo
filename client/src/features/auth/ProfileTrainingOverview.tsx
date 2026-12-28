import { useState } from "react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityTypes } from "../../lib/activity-types";
import { TrendChart } from "../../components/common/TrendChart";
import { localDateKey } from "../../lib/dates";

type Entry = { date: string; activityType: string; distanceKm?: number | null; durationSeconds?: number | null; exercises?: { sets: number }[] };
const dateAt = (key: string) => new Date(`${key}T12:00:00`);
const formatDay = (key: string) => dateAt(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const profileWeek = (key: string) => {
  const date = dateAt(key);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return localDateKey(date);
};
export const ProfileTrainingOverview = ({ entries, date, loading, onInsights }: { entries: Entry[]; date: string; loading: boolean; onInsights: () => void }) => {
  const [sport, setSport] = useState("all");
  const [selected, setSelected] = useState(11);
  const filtered = entries.filter(entry => sport === "all" || entry.activityType === sport);
  const weekStart = dateAt(profileWeek(date));
  const weeks = Array.from({ length: 12 }, (_, index) => {
    const start = new Date(weekStart); start.setDate(start.getDate() - (11 - index) * 7);
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const from = localDateKey(start), to = localDateKey(end);
    const records = filtered.filter(entry => { const day = localDateKey(entry.date); return day >= from && day <= to; });
    return { from, to, count: records.length, distance: records.reduce((sum, entry) => sum + Number(entry.distanceKm ?? 0), 0), seconds: records.reduce((sum, entry) => sum + (entry.durationSeconds ?? 0), 0), recordedDistances: records.filter(entry => entry.distanceKm != null).length, sets: records.reduce((sum, entry) => sum + (entry.exercises ?? []).reduce((total, exercise) => total + exercise.sets, 0), 0), recordedDurations: records.filter(entry => entry.durationSeconds != null).length };
  });
  const current = weeks[selected];
  const distanceSport = ["RUN", "CYCLING", "WALK", "SWIMMING", "HIKING", "ROWING"].includes(sport);
  const unit = distanceSport ? "km" : "sessions";
  const value = (week: typeof current) => distanceSport ? week.distance : week.count;
  const minutes = Math.round(current.seconds / 60);
  return <section className="profile-reference-chart mb-4 min-w-0 rounded-2xl border border-line bg-surface p-4.5 max-md:!border max-md:!border-line md:mb-0 md:h-full md:p-6" aria-label="Weekly training progress">
    <div className="profile-reference-sports flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain py-0.5 *:inline-flex *:shrink-0 *:items-center *:justify-center *:gap-2 *:min-h-10.5 *:!rounded-full *:border *:border-line *:bg-transparent *:px-3 *:py-2.25 *:text-xs *:font-normal *:leading-normal *:text-muted *:hover:bg-soft *:hover:text-ink *:aria-pressed:border-moss *:aria-pressed:bg-action *:aria-pressed:font-medium *:aria-pressed:text-on-bright *:aria-pressed:hover:bg-action-hover *:aria-pressed:hover:text-on-bright *:focus-visible:outline-2 *:focus-visible:outline-offset-[-3px] *:focus-visible:outline-moss *:[&>svg]:block *:[&>svg]:size-5 *:[&>svg]:shrink-0 *:[&>svg]:text-inherit max-md:*:min-h-10 max-md:*:!rounded-full max-md:*:[&>svg]:size-4.5" role="group" aria-label="Filter weekly progress">{[{ id: "all", label: "All sports" }, ...activityTypes].map(type => <button key={type.id} type="button" aria-pressed={sport === type.id} onClick={() => { setSport(type.id); setSelected(11); }}><ActivityTypeIcon type={type.id === "all" ? "ALL" : type.id} size={17} />{type.label}</button>)}</div>
    <h2 className="my-5 flex flex-wrap items-baseline gap-1.5 text-lg leading-[1.4] font-semibold tracking-tight md:my-4.5 md:text-[21px]">{formatDay(current.from)} – {formatDay(current.to)}<span className="text-[11px] font-normal text-subtle md:text-xs">{current.from.slice(0, 4)}</span></h2>
    <dl className={`profile-reference-week-stats grid ${sport === "YOGA" || sport === "OTHER" ? "grid-cols-2" : "grid-cols-3"} gap-2.5 md:gap-4.5`}><div><dt className="text-[10px] text-subtle md:text-[11px]">Sessions</dt><dd className="mt-1 text-xl leading-[1.4] font-medium tracking-tight md:text-2xl">{loading ? "—" : current.count}</dd></div><div><dt className="text-[10px] text-subtle md:text-[11px]">Duration</dt><dd className="mt-1 text-xl leading-[1.4] font-medium tracking-tight md:text-2xl">{loading || !current.recordedDurations ? "—" : minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`}</dd></div>{sport !== "YOGA" && sport !== "OTHER" && <div><dt className="text-[10px] text-subtle md:text-[11px]">{sport === "GYM" ? "Sets" : "Distance"}</dt><dd className="mt-1 text-xl leading-[1.4] font-medium tracking-tight md:text-2xl">{sport === "GYM" ? (loading ? "—" : current.sets) : <>{loading || !current.recordedDistances ? "—" : current.distance.toFixed(1)}<small className="ml-1 text-[10px] font-normal text-subtle">km</small></>}</dd></div>}</dl>
    <p className="profile-reference-chart-caption my-5 mt-5 mb-2 text-[11px] text-subtle md:mt-4">Past 12 weeks · {distanceSport ? "Distance" : "Completed sessions"}</p>
    <TrendChart points={weeks.map(week => ({ date: week.from, label: `${formatDay(week.from)} – ${formatDay(week.to)}`, value: value(week) }))} label={`Weekly ${unit}`} unit={unit} onSelect={setSelected} />
    <button type="button" className="profile-reference-insights mt-4 block min-h-11 w-full rounded-[10px] border border-line px-3 py-2.5 text-xs font-medium hover:bg-soft max-md:rounded-[10px] md:mt-3 md:min-h-9.5 md:rounded-lg md:px-3" onClick={onInsights}>See more of your progress</button>
  </section>;
};
