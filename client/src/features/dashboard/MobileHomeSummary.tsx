import { useLanguage } from "../../lib/language";
import { localDateKey } from "../../lib/dates";
import { Check, Flame } from "lucide-react";
import type { TrainingEntry } from "./TrainingTracker";

export const MobileHomeSummary = ({ entries, onView }: { entries: TrainingEntry[]; onView: () => void }) => {
  const { t, locale } = useLanguage();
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
  return <section className="hidden w-full border-b border-line bg-transparent pb-5 max-md:order-first max-md:block">
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2"><Flame className="text-moss" size={18} aria-hidden="true" /><h2 className="text-sm font-semibold">{t("Weekly streak")}</h2></div>
      <button type="button" onClick={onView} className="min-h-10 px-2 text-xs font-medium text-moss">{t("View log")}</button>
    </header>
    <div className="mt-3 flex items-end gap-3">
      <div className="w-11 shrink-0"><strong className="block text-2xl leading-none tabular-nums">{streak}</strong><span className="text-[10px] text-muted">{t(streak === 1 ? "week" : "weeks")}</span></div>
      <div className="grid min-w-0 flex-1 grid-cols-7 gap-1.5">{days.map(day => <div className="flex min-w-0 flex-col items-center gap-1.5" key={day.key}>
        <span className="text-[10px] text-muted">{new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(`${day.key}T12:00:00`))}</span>
        <span className={`grid aspect-square w-full max-w-9 place-items-center rounded-md border text-xs tabular-nums ${day.active ? "border-moss bg-action text-on-bright" : day.today ? "border-moss text-ink" : "border-line text-muted"}`}
          aria-label={`${day.key}: ${day.active ? "activity completed" : "no activity"}`}>{day.active ? <Check size={14} /> : day.day}</span>
      </div>)}</div>
    </div>
  </section>;
};
