import { useId, useState } from "react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityTypes } from "../../lib/activity-types";
import { localDateKey } from "../../lib/dates";

type Entry = { date: string; activityType: string; distanceKm?: number | null; durationSeconds?: number | null };
const dateAt = (key: string) => new Date(`${key}T12:00:00`);
const formatDay = (key: string) => dateAt(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const profileWeek = (key: string) => {
  const date = dateAt(key);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return localDateKey(date);
};
export const ProfileTrainingOverview = ({ entries, date, loading, onInsights }: { entries: Entry[]; date: string; loading: boolean; onInsights: () => void }) => {
  const id = useId().replaceAll(":", "");
  const [sport, setSport] = useState("all");
  const [selected, setSelected] = useState(11);
  const filtered = entries.filter(entry => sport === "all" || entry.activityType === sport);
  const weekStart = dateAt(profileWeek(date));
  const weeks = Array.from({ length: 12 }, (_, index) => {
    const start = new Date(weekStart); start.setDate(start.getDate() - (11 - index) * 7);
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const from = localDateKey(start), to = localDateKey(end);
    const records = filtered.filter(entry => { const day = localDateKey(entry.date); return day >= from && day <= to; });
    return { from, to, count: records.length, distance: records.reduce((sum, entry) => sum + Number(entry.distanceKm ?? 0), 0), seconds: records.reduce((sum, entry) => sum + (entry.durationSeconds ?? 0), 0), recordedDurations: records.filter(entry => entry.durationSeconds != null).length };
  });
  const current = weeks[selected];
  const distanceSport = ["RUN", "CYCLING", "WALK", "SWIMMING", "HIKING", "ROWING"].includes(sport);
  const unit = distanceSport ? "km" : "sessions";
  const value = (week: typeof current) => distanceSport ? week.distance : week.count;
  const max = Math.max(2, Math.ceil(Math.max(...weeks.map(value)) / 2) * 2);
  const left = 10, right = 302, top = 18, bottom = 158;
  const x = (index: number) => left + index / 11 * (right - left);
  const y = (amount: number) => bottom - amount / max * (bottom - top);
  const path = weeks.map((week, index) => `${index ? "L" : "M"}${x(index)},${y(value(week))}`).join(" ");
  const minutes = Math.round(current.seconds / 60);
  return <section className="profile-reference-chart" aria-label="Weekly training progress">
    <div className="profile-reference-sports activity-pill-navigation" role="group" aria-label="Filter weekly progress">{[{ id: "all", label: "All sports" }, ...activityTypes].map(type => <button key={type.id} type="button" aria-pressed={sport === type.id} onClick={() => { setSport(type.id); setSelected(11); }}><ActivityTypeIcon type={type.id === "all" ? "ALL" : type.id} size={17} />{type.label}</button>)}</div>
    <h2>{formatDay(current.from)} – {formatDay(current.to)}<span>{current.from.slice(0, 4)}</span></h2>
    <dl className="profile-reference-week-stats"><div><dt>Sessions</dt><dd>{loading ? "—" : current.count}</dd></div><div><dt>Duration</dt><dd>{loading || !current.recordedDurations ? "—" : minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`}</dd></div><div><dt>Distance</dt><dd>{loading || !current.count || !current.distance ? "—" : current.distance.toFixed(1)}<small>km</small></dd></div></dl>
    <p className="profile-reference-chart-caption">Past 12 weeks · {distanceSport ? "Distance" : "Completed sessions"}</p>
    <svg viewBox="0 0 360 192" role="group" aria-label={`Weekly ${unit}; select a point to view that week`}>
      <defs><linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".28" /><stop offset="100%" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
      {[0, .5, 1].map(tick => <g key={tick}><line x1={left} x2={right} y1={y(max * tick)} y2={y(max * tick)} stroke="var(--line)" /><text x={right + 12} y={y(max * tick) + 4} fill="var(--subtle)" fontSize="10">{max * tick} {unit === "km" ? "km" : ""}</text></g>)}
      {!loading && <><path d={`${path}L${right},${bottom}L${left},${bottom}Z`} fill={`url(#${id}-fill)`} /><path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" /><line x1={x(selected)} x2={x(selected)} y1={top} y2={bottom} stroke="var(--fg)" opacity=".65" />{weeks.map((week, index) => <g key={week.from} role="button" tabIndex={0} aria-pressed={selected === index} aria-label={`${formatDay(week.from)}: ${value(week).toFixed(distanceSport ? 1 : 0)} ${unit}`} onClick={() => setSelected(index)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(index); } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); setSelected(previous => Math.max(0, Math.min(11, previous + (event.key === "ArrowRight" ? 1 : -1)))); } }}><rect x={x(index) - 12} y={top - 8} width="24" height={bottom - top + 16} fill="transparent" />{selected === index && <circle cx={x(index)} cy={y(value(week))} r="10" fill="var(--accent)" opacity=".2" />}<circle cx={x(index)} cy={y(value(week))} r={selected === index ? 4 : 3} fill={selected === index ? "var(--accent)" : "var(--surface)"} stroke="var(--accent)" strokeWidth="2" pointerEvents="none" /></g>)}</>}
      {[0, 5, 11].map(index => <text key={index} x={x(index)} y="180" textAnchor={index === 0 ? "start" : index === 11 ? "end" : "middle"} fill="var(--subtle)" fontSize="10">{formatDay(weeks[index].from)}</text>)}
    </svg>
    <button type="button" className="profile-reference-insights" onClick={onInsights}>See more of your progress</button>
  </section>;
};
