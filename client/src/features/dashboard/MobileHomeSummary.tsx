import { StreakBadge } from "../../components/common/StreakBadge";
import { localDateKey } from "../../lib/dates";
import { Check } from "lucide-react";
import type { TrainingEntry } from "./TrainingTracker";

export const MobileHomeSummary = ({ entries, onView }: { entries: TrainingEntry[]; onView: () => void }) => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = new Date(today); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const end = new Date(today); end.setHours(23, 59, 59, 999);
  const weekly = entries.filter((entry) => new Date(entry.date) >= monday && new Date(entry.date) <= end);
  const weekKey = (value: Date) => {
    const date = new Date(value); date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    return localDateKey(date);
  };
  const activeWeeks = new Set(entries.filter((entry) => new Date(entry.date) <= end).map((entry) => weekKey(new Date(entry.date))));
  const cursor = new Date(monday);
  if (!activeWeeks.has(weekKey(cursor))) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while (activeWeeks.has(weekKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 7); }
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday); date.setDate(date.getDate() + index);
    const key = localDateKey(date);
    return { key, day: date.getDate(), active: weekly.some((entry) => localDateKey(entry.date) === key), today: key === localDateKey(today) };
  });
  return <section className="mobile-home-week"><header><div className="mobile-week-heading"><span className="mobile-streak-total"><StreakBadge value={streak} /></span><h2>Weekly streak</h2></div><button type="button" onClick={onView}>Training log</button></header><div className="mobile-home-weekdays" aria-label="Activity this week">{days.map((day, index) => <div key={day.key}><span>{["M", "T", "W", "T", "F", "S", "S"][index]}</span><span className={`${day.active ? "is-active" : ""} ${day.today ? "is-today" : ""}`} aria-label={`${day.key}: ${day.active ? "activity completed" : "no activity"}`}>{day.active ? <Check size={14} /> : day.day}</span></div>)}</div></section>;
};
