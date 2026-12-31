import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../../lib/language";
import { Button } from "../ui/button";

export const shiftDay = (key: string, amount: number) => {
  const day = new Date(`${key}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
};
export const weekStart = (key: string) => shiftDay(key, -((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7));
export const dateObject = (key: string) => new Date(`${key}T12:00:00`);
const monthStart = (key: string) => `${key.slice(0, 7)}-01`;
const shiftMonth = (key: string, amount: number) => {
  const value = new Date(`${monthStart(key)}T12:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + amount);
  return value.toISOString().slice(0, 10);
};

export const CalendarDatePicker = ({ selected, today, locale, onSelect, maxDate }: {
  selected: string; today: string; locale: string; onSelect: (date: string) => void; maxDate?: string;
}) => {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(selected);
  const [month, setMonth] = useState(() => monthStart(selected));
  const start = weekStart(month);
  const nextMonth = shiftMonth(month, 1);
  const days = Array.from({ length: 42 }, (_, index) => shiftDay(start, index));
  while (days.length > 35 && days[days.length - 7] >= nextMonth) days.splice(-7);
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  return <form className="grid gap-4" onSubmit={event => { event.preventDefault(); onSelect(draft); }}>
    <div className="bg-surface p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-base font-bold" aria-live="polite">{monthLabel.format(dateObject(month))}</p>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))} className="grid size-10 place-items-center bg-soft hover:bg-soft"><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(value => shiftMonth(value, 1))} className="grid size-10 place-items-center bg-soft hover:bg-soft"><ChevronRight size={19} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.slice(0, 7).map(day => <span key={day} className="py-1 text-center text-[11px] font-semibold text-muted">{weekday.format(dateObject(day))}</span>)}
        {days.map(day => <button key={day} type="button" disabled={!!maxDate && day > maxDate} aria-label={fullDate.format(dateObject(day))} aria-pressed={day === draft}
          aria-current={day === today ? "date" : undefined}
          onClick={() => { setDraft(day); setMonth(monthStart(day)); }}
          className={`mx-auto grid size-9 place-items-center text-sm font-semibold disabled:opacity-30 sm:size-10 ${day === draft ? "bg-action text-on-bright" : day.slice(0, 7) !== month.slice(0, 7) ? "text-muted opacity-50 hover:bg-soft" : day === today ? "bg-accent-soft text-action hover:bg-soft" : "text-ink hover:bg-soft"}`}>
          {dateObject(day).getDate()}
        </button>)}
      </div>
    </div>
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-sm font-semibold text-muted">{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(dateObject(draft))}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => { setDraft(today); setMonth(monthStart(today)); }}>{t("Today")}</Button>
    </div>
    <Button type="submit" disabled={!!maxDate && draft > maxDate} className="min-h-12 w-full">{t("Select date")}</Button>
  </form>;
};
