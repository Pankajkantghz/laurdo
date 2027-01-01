import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "../../lib/language";
import { monthDays, runPeriodStart, type RunPeriod } from "./run-today-data";
import { shiftDay } from "./workout-analytics-data";

export type HabitRange = "Today" | RunPeriod | "1W" | "4W" | "3M";

const dayNumber = (day: string) => Date.parse(day + "T00:00:00Z") / 86400000;
const weekday = (day: string) => (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
const dateLabel = (day: string, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T12:00:00Z").toLocaleDateString(locale, { ...options, timeZone: "UTC" });

export function InsightHabitTracker({ dates, until, range, from: suppliedFrom, weeklyGoal }: {
  dates: string[]; until: string; range: HabitRange; from?: string; weeklyGoal?: number;
}) {
  const { t, locale } = useLanguage();
  const [expanded, setExpanded] = useState(true);
  const contentId = useId();
  const allDays = [...new Set(dates.filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= until))].sort();
  const from = range === "Today" ? until.slice(0, 7) + "-01" : suppliedFrom ??
    (range === "All time" ? allDays[0] ?? until :
      range === "1W" ? shiftDay(until, -6) :
      range === "4W" ? shiftDay(until, -27) :
      range === "3M" ? until.slice(0, 4) + "-" + String(Math.floor((Number(until.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, "0") + "-01" :
      runPeriodStart(until, range));
  const active = allDays.filter(day => day >= from);
  const activeSet = new Set(active);
  const allDaySet = new Set(allDays);
  const span = Math.max(1, dayNumber(until) - dayNumber(from) + 1);
  const longestRest = active.length ? active.slice(1).reduce((max, day, i) =>
    Math.max(max, dayNumber(day) - dayNumber(active[i]) - 1),
    Math.max(0, dayNumber(active[0]) - dayNumber(from), dayNumber(until) - dayNumber(active[active.length - 1]))) : 0;
  let streak = 0;
  let cursor = allDaySet.has(until) ? until : shiftDay(until, -1);
  while (allDaySet.has(cursor)) { streak++; cursor = shiftDay(cursor, -1); }
  const weekStart = shiftDay(until, -weekday(until));
  const weekDays = allDays.filter(day => day >= weekStart).length;
  const monthView = range === "Today" || range === "1M";
  const calendar = monthView ? monthDays(until) : [];
  const monthCounts = new Map<string, number>();
  active.forEach(day => monthCounts.set(day.slice(0, 7), (monthCounts.get(day.slice(0, 7)) ?? 0) + 1));
  const years = range === "All time" ? Array.from({ length: Number(until.slice(0, 4)) - Number(from.slice(0, 4)) + 1 },
    (_, i) => Number(from.slice(0, 4)) + i) : [];
  const yearView = range === "1Y";
  const firstWeek = monthView || yearView || range === "All time" ? from : shiftDay(from, -weekday(from));
  const lastWeek = monthView || yearView || range === "All time" ? until : shiftDay(until, 6 - weekday(until));
  const heatDays = monthView || yearView || range === "All time" ? [] :
    Array.from({ length: dayNumber(lastWeek) - dayNumber(firstWeek) + 1 }, (_, i) => shiftDay(firstWeek, i));
  const weeks = heatDays.length / 7;
  const labelDay = (day: string) => `${dateLabel(day, locale, { dateStyle: "medium" })} · ${t(activeSet.has(day) ? "Active day" : "No activity")}`;
  return <section className="min-w-0 bg-surface p-3.5">
    <button type="button" className="flex min-h-9 w-full items-center justify-between gap-2 text-left" aria-expanded={expanded}
      aria-controls={contentId} onClick={() => setExpanded(value => !value)}>
      <span className="font-semibold">{t("Habit tracker")}</span>
      <span className="inline-flex items-center gap-2 text-xs text-muted">
        <span className="text-accent">{active.length} {t(active.length === 1 ? "active day" : "active days")}</span>
        <ChevronDown size={17} className={expanded ? "rotate-180" : ""} />
      </span>
    </button>
    <div id={contentId} hidden={!expanded}>
      <p className="mt-1 text-xs text-muted">{monthView
        ? dateLabel(until, locale, { month: "long", year: "numeric" })
        : `${dateLabel(from, locale, { month: "short", day: "numeric", year: "numeric" })} – ${dateLabel(until, locale, { month: "short", day: "numeric", year: "numeric" })}`}</p>
      {monthView ? <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-xs">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1 text-muted">
          {dateLabel(shiftDay("2024-01-01", i), locale, { weekday: "narrow" })}</span>)}
        {Array.from({ length: weekday(calendar[0]) }, (_, i) => <span key={`blank-${i}`} />)}
        {calendar.map(day => <span key={day} title={labelDay(day)} aria-label={labelDay(day)}
          className={`py-2 ${activeSet.has(day) ? "bg-action font-semibold text-on-bright" : "bg-soft text-muted"} ${day > until ? "opacity-40" : ""}`}>{Number(day.slice(-2))}</span>)}
      </div> : yearView ? <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => {
          const month = `${until.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
          const first = month + "-01";
          const days = monthDays(first);
          const count = monthCounts.get(month) ?? 0;
          const future = first > until;
          return <div key={month} className={`min-w-0 bg-canvas p-2.5 ${future ? "opacity-50" : ""}`}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-1">
              <strong className="text-xs">{dateLabel(first, locale, { month: "short" })}</strong>
              <span className={`text-[10px] tabular-nums ${count ? "text-accent" : "text-muted"}`}>
                {future ? "—" : `${count} ${t(count === 1 ? "day" : "days")}`}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-[3px]" role="img"
              aria-label={`${dateLabel(first, locale, { month: "long", year: "numeric" })}: ${count} ${t("active days")}`}>
              {Array.from({ length: weekday(first) }, (_, index) => <span key={`blank-${index}`} />)}
              {days.map(day => <span key={day} title={day > until ? day : labelDay(day)}
                className={`aspect-square min-w-0 ${activeSet.has(day) ? "bg-action" : "bg-soft"} ${day > until ? "opacity-35" : ""}`} />)}
            </div>
          </div>;
        })}
      </div> : range === "All time" ? <div className="mt-3 overflow-x-auto">
        <div className="grid min-w-[290px] grid-cols-[32px_repeat(12,minmax(0,1fr))] gap-0.5 text-center text-[10px]">
          <span />{Array.from({ length: 12 }, (_, i) => <span key={i} className="text-muted">{dateLabel(`2024-${String(i + 1).padStart(2, "0")}-01`, locale, { month: "narrow" })}</span>)}
          {years.flatMap(year => [<span key={year} className="self-center text-muted">{year}</span>,
            ...Array.from({ length: 12 }, (_, i) => {
              const key = `${year}-${String(i + 1).padStart(2, "0")}`;
              const count = monthCounts.get(key) ?? 0;
              return <span key={key} title={`${key} · ${count} ${t("active days")}`}
                className={`py-1.5 ${count ? "bg-action text-on-bright" : "bg-soft text-muted"} ${key > until.slice(0, 7) ? "opacity-40" : ""}`}>{count || "·"}</span>;
            })])}
        </div>
      </div> : <div className="mt-3 grid grid-cols-[25px_minmax(0,1fr)] gap-x-1">
        <div className="grid grid-rows-7 gap-[2px] text-[9px] leading-none text-muted" aria-hidden="true">
          {["Mon", "", "Wed", "", "Fri", "", ""].map((label, i) => <span key={i}>{t(label)}</span>)}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-[2px]" role="img" aria-label={`${active.length} ${t("active days")}`}>
          {heatDays.map(day => <span key={day} title={labelDay(day)} className={`aspect-square min-w-0 ${activeSet.has(day) ? "bg-action" : "bg-soft"} ${day < from || day > until ? "opacity-30" : ""}`} />)}
        </div>
        <span /><div className="mt-1 grid text-[9px] text-muted" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0,1fr))` }}>
          {Array.from({ length: weeks }, (_, i) => {
            const day = heatDays[i * 7];
            const show = i === 0 || day.slice(0, 7) !== heatDays[(i - 1) * 7].slice(0, 7);
            return <span key={i} className="whitespace-nowrap">{show ? dateLabel(day, locale, { month: "short" }) : ""}</span>;
          })}
        </div>
      </div>}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 bg-action" />{t("Active day")}</span>
        {range !== "All time" && <span className="inline-flex items-center gap-1.5"><i className="size-2.5 bg-soft" />{t("No activity")}</span>}
      </div>
      <dl className="mt-3 divide-y divide-line text-sm">
        <div className="flex justify-between gap-2 py-2"><dt className="text-muted">{t("Active days")}</dt><dd className="font-semibold">{active.length} / {span}</dd></div>
        {active.length > 0 && <div className="flex justify-between gap-2 py-2"><dt className="text-muted">{t("Current streak")}</dt><dd className="font-semibold">{streak} {t("days")}</dd></div>}
        {active.length > 0 && <div className="flex justify-between gap-2 py-2"><dt className="text-muted">{t("Longest rest")}</dt><dd className="font-semibold">{longestRest} {t("days")}</dd></div>}
        {weeklyGoal != null && <div className="flex justify-between gap-2 py-2"><dt className="text-muted">{t("Weekly goal")}</dt><dd className="font-semibold">{weekDays} / {weeklyGoal} {t("days")}</dd></div>}
      </dl>
    </div>
  </section>;
}
