import { useToday } from "../../lib/date-context";
import { localDateKey } from "../../lib/dates";
import { useLanguage } from "../../lib/language";
import { CalendarDays, Flame } from "lucide-react";
import type { TrainingEntry } from "./TrainingTracker";

export const weekOf = (date: Date) => {
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return monday;
};

type Props = {
  entries: TrainingEntry[];
  // The desktop sport filter changes the marked days, not the overall streak.
  highlightedEntries?: TrainingEntry[];
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  onChooseDate?: () => void;
};

export const HomeWeeklyStreak = ({ entries, highlightedEntries = entries, selectedDate, onSelectDate, onChooseDate }: Props) => {
  const { t, locale } = useLanguage();
  const today = useToday();
  const monday = weekOf(new Date(`${selectedDate ?? today}T12:00:00`));
  const activeWeeks = new Set<string>();
  for (const entry of entries) {
    const day = localDateKey(entry.date);
    if (day <= today) activeWeeks.add(localDateKey(weekOf(new Date(`${day}T12:00:00`))));
  }
  const cursor = new Date(monday);
  if (!activeWeeks.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while (activeWeeks.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 7);
  }

  const activeDates = new Set(highlightedEntries.map(entry => localDateKey(entry.date)));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const dayNumber = new Intl.DateTimeFormat(locale, { day: "numeric" });
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full" });

  return (
    <section aria-label={t("Weekly streak")} className="home-streak grid min-w-0 gap-2 md:py-5">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-bold">{t("Weekly streak")}</h2>
          {onChooseDate && <button type="button" onClick={onChooseDate} aria-label={t("Choose date")}
            className="grid size-9 place-items-center text-muted hover:bg-soft hover:text-ink"><CalendarDays size={17} aria-hidden="true" /></button>}
        </div>
        <span className="home-streak-count inline-flex items-center gap-1.5 bg-accent-soft px-2.5 py-1.5 text-sm font-bold tabular-nums text-accent">
          <Flame size={17} aria-hidden="true" />{streak.toLocaleString(locale)} {t(streak === 1 ? "week" : "weeks")}
        </span>
      </header>
      <ol className="grid grid-cols-7 gap-3 max-[359px]:gap-2 md:gap-1.5">
        {Array.from({ length: 7 }, (_, index) => {
          const date = new Date(monday);
          date.setDate(date.getDate() + index);
          const key = localDateKey(date);
          const current = key === (selectedDate ?? today);
          const active = key <= today && activeDates.has(key);
          const label = `${fullDate.format(date)}, ${t(active ? "activity completed" : "no activity")}`;
          return (
            <li key={key} className="flex min-w-0 flex-col items-center gap-1.5" title={label}>
              <span aria-hidden="true" className={`text-[11px] ${current ? "font-bold text-ink" : "text-muted"}`}>
                {weekday.format(date)}
              </span>
              {onSelectDate ? <button type="button" disabled={key > today} aria-label={label} aria-pressed={current} aria-current={key === today ? "date" : undefined}
                onClick={() => { if (current) onChooseDate?.(); else onSelectDate(key); }}
                className={`grid aspect-square w-full max-w-11 place-items-center text-sm font-semibold tabular-nums md:text-xs
                  ${current ? "bg-action text-on-bright" : active ? "bg-accent-soft text-accent" : "bg-surface text-muted md:bg-canvas"}`}>
                {dayNumber.format(date)}
              </button> : <time dateTime={key} aria-label={label} aria-current={current ? "date" : undefined}
                className={`grid aspect-square w-full max-w-11 place-items-center text-sm font-semibold tabular-nums md:text-xs
                  ${current ? "bg-action text-on-bright" : active ? "bg-accent-soft text-accent" : "bg-surface text-muted md:bg-canvas"}`}>
                {dayNumber.format(date)}
              </time>}
            </li>
          );
        })}
      </ol>
    </section>
  );
};
