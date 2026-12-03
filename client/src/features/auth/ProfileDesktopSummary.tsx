import { localDateKey } from "../../lib/dates";
import { activityLabel } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { profileWeek } from "./ProfileTrainingOverview";

type Entry = { date: string; activityType: string; durationSeconds?: number | null };
const colorClasses = ["text-moss", "text-[#a6b99a]", "text-[#9ca8c7]", "text-[#b8aaa0]"];
const fillClasses = ["fill-moss", "fill-[#a6b99a]", "fill-[#9ca8c7]", "fill-[#b8aaa0]"];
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
  return <div className="profile-desktop-summary hidden min-w-0 items-start gap-6 md:col-start-2 md:row-start-1 md:grid md:grid-cols-[182px_minmax(170px,260px)] md:justify-between md:gap-10 md:pt-0 max-[1050px]:md:grid-cols-[minmax(182px,260px)] max-[1050px]:md:justify-self-end min-[1051px]:md:grid-cols-[90px_168px_minmax(0,1fr)] min-[1051px]:md:gap-6">
    <div className="profile-four-week-count hidden p-0 min-[1051px]:md:block"><h2 className="m-0 text-[11px] font-medium leading-5 text-subtle">Last 4 weeks</h2><strong className="my-4.5 block text-left text-[52px] leading-none font-medium tracking-tighter">{loading ? "—" : period.length}</strong><span className="text-[10px] leading-4 text-subtle">Total activities</span></div>
    <div className="profile-dot-calendar grid w-[168px] grid-cols-7 items-center gap-x-1 gap-y-1.25 p-0" aria-label="Four-week activity calendar">
      <h2 className="profile-calendar-total hidden"><strong>{loading ? "—" : period.length} activities</strong><span>Last 4 weeks</span></h2>
      {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => <span className="mb-3 h-5 text-center text-[9px] leading-5 text-subtle" key={index}>{label}</span>)}
      {days.map(day => <button key={day.key} type="button" disabled={day.key > date || loading} onClick={() => onSelectDay(day.key)} className={`grid h-[20px] w-[20px] place-items-center rounded-[4px] bg-soft p-0 transition-colors disabled:cursor-default disabled:opacity-30 ${day.count ? "has-activity bg-accent-soft" : ""} ${day.key === date ? "is-today shadow-[inset_0_0_0_1px_var(--accent)]" : ""} enabled:hover:shadow-[inset_0_0_0_1px_var(--subtle)]`} aria-label={`${day.key}: ${day.count} activities`} title={`${day.key}: ${day.count} activities`}><span className="grid size-full place-items-center rounded-[inherit] bg-transparent text-[9px] font-semibold text-ink">{day.count > 0 ? day.count : ""}</span></button>)}
    </div>
    <div className="profile-weekly-duration min-w-0 md:w-full md:max-w-[260px] md:justify-self-start max-[1050px]:md:col-start-1 max-[1050px]:md:row-start-2"><h2 className="text-[11px] text-subtle min-[1051px]:md:hidden">Weekly duration</h2><div className="profile-duration-legend my-0 mb-3 flex h-5 min-h-5 flex-wrap items-center gap-2.5 md:mb-3.5">{sports.slice(0, 3).map((sport, index) => <span key={sport} title={activityLabel(sport)} className={`inline-flex items-center gap-1 text-[9px] ${colorClasses[index]}`}><ActivityTypeIcon type={sport} size={17} /><span>{activityLabel(sport)}</span></span>)}{sports.length > 3 && <span className={`${colorClasses[3]} text-[9px]`}>Other</span>}</div>
      {weeks.map(week => <div className="profile-duration-row my-0 mb-1 grid min-h-5 grid-cols-[36px_minmax(0,1fr)_44px] items-center gap-2 md:mb-1.25" key={week.date}><span className="text-[9px] leading-4 text-subtle">{new Date(`${week.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><div className="profile-duration-track flex h-2.5 gap-px overflow-hidden rounded-sm bg-soft">{[0, 1, 2, 3].map(index => { const seconds = week.records.filter(entry => index === 3 ? sports.indexOf(entry.activityType) >= 3 : entry.activityType === sports[index]).reduce((sum, entry) => sum + Number(entry.durationSeconds), 0); const percent = seconds / maximum * 100; return <svg key={index} className={`min-w-0 flex-none opacity-80 ${fillClasses[index]}`} width={`${percent}%`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" rx="2" /></svg>; })}</div><strong className="text-right text-[10px] leading-4 font-medium">{loading || !week.records.length ? "—" : duration(week.total)}</strong></div>)}
      <p className="mt-3 text-[8px] text-subtle">Recorded duration · Weeks starting Monday</p>
    </div>
  </div>;
}
