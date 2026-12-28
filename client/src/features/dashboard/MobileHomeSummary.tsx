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
  return <section className="hidden w-full rounded-none border-0 bg-transparent p-0 max-md:order-first max-md:block"><header className="flex items-center justify-between gap-3"><div className="flex w-full items-center gap-2.5"><Flame className="shrink-0 text-moss" size={16} aria-hidden="true" /><h2 className="text-[13px] font-bold">{t("Weekly streak")}</h2><span className="ml-auto whitespace-nowrap text-[13px] font-bold text-moss">{streak} {t(streak === 1 ? "week" : "weeks")}</span></div><button className="hidden" type="button" onClick={onView}>{t("Training log")}</button></header><div className="mt-5 grid grid-cols-7 gap-1"><div className="contents">{days.map((day) => <div className="flex flex-col items-center gap-2" key={day.key}><span className="text-[10px] text-muted">{new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(`${day.key}T12:00:00`))}</span><span className={`grid size-7 place-items-center rounded-full text-xs ${day.active ? "!bg-action !text-on-bright" : "bg-soft text-muted"} ${day.today ? "outline-2 outline-offset-0 outline-moss" : ""}`} aria-label={`${day.key}: ${day.active ? "activity completed" : "no activity"}`}>{day.active ? <Check size={12} /> : day.day}</span></div>)}</div></div></section>;
};
