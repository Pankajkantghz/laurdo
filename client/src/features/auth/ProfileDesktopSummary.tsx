import { localDateKey } from "../../lib/dates";
import { activityLabel } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { profileWeek } from "./ProfileTrainingOverview";

type Entry = { date: string; activityType: string; durationSeconds?: number | null };
const colors = ["var(--accent)", "#a6b99a", "#9ca8c7", "#b8aaa0"];
const duration = (seconds: number) => seconds >= 3600 ? `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m` : `${Math.floor(seconds / 60)}m`;
export function ProfileDesktopSummary({ entries, date, loading, onSelectDay }: { entries: Entry[]; date: string; loading: boolean; onSelectDay: (day: string) => void }) {
  const start = new Date(`${profileWeek(date)}T12:00:00`);
  start.setDate(start.getDate() - 21);
  const days = Array.from({ length: 28 }, (_, index) => {
    const day = new Date(start); day.setDate(day.getDate() + index);
    const key = localDateKey(day);
    return { key, count: entries.filter(entry => localDateKey(entry.date) === key).length };
  });
  const period = entries.filter(entry => localDateKey(entry.date) >= days[0].key && localDateKey(entry.date) <= date);
  const sports = [...new Set(period.map(entry => entry.activityType))];
  const weeks = Array.from({ length: 4 }, (_, index) => {
    const weekDays = days.slice(index * 7, index * 7 + 7);
    const records = period.filter(entry => localDateKey(entry.date) >= weekDays[0].key && localDateKey(entry.date) <= weekDays[6].key && entry.durationSeconds != null);
    return { date: weekDays[0].key, records, total: records.reduce((sum, entry) => sum + Number(entry.durationSeconds), 0) };
  });
  const maximum = Math.max(1, ...weeks.map(week => week.total));
  return <div className="profile-desktop-summary">
    <div className="profile-four-week-count"><h2>Last 4 weeks</h2><strong>{loading ? "—" : period.length}</strong><span>Total activities</span></div>
    <div className="profile-dot-calendar" aria-label="Four-week activity calendar">
      <h2 className="profile-calendar-total"><strong>{loading ? "—" : period.length} activities</strong><span>Last 4 weeks</span></h2>
      {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => <span key={index}>{label}</span>)}
      {days.map(day => <button key={day.key} type="button" disabled={day.key > date || loading} onClick={() => onSelectDay(day.key)} className={`${day.count ? "has-activity" : ""} ${day.key === date ? "is-today" : ""}`} aria-label={`${day.key}: ${day.count} activities`} title={`${day.key}: ${day.count} activities`}><span>{day.count > 0 ? day.count : ""}</span></button>)}
    </div>
    <div className="profile-weekly-duration"><h2>Weekly duration</h2><div className="profile-duration-legend">{sports.slice(0, 3).map((sport, index) => <span key={sport} title={activityLabel(sport)} style={{ color: colors[index] }}><ActivityTypeIcon type={sport} size={17} /><span>{activityLabel(sport)}</span></span>)}{sports.length > 3 && <span style={{ color: colors[3] }}>Other</span>}</div>
      {weeks.map(week => <div className="profile-duration-row" key={week.date}><span>{new Date(`${week.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><div className="profile-duration-track">{[0, 1, 2, 3].map(index => { const seconds = week.records.filter(entry => index === 3 ? sports.indexOf(entry.activityType) >= 3 : entry.activityType === sports[index]).reduce((sum, entry) => sum + Number(entry.durationSeconds), 0); return <span key={index} style={{ width: `${seconds / maximum * 100}%`, background: colors[index] }} />; })}</div><strong>{loading || !week.records.length ? "—" : duration(week.total)}</strong></div>)}
      <p>Recorded duration · Weeks starting Monday</p>
    </div>
  </div>;
}
