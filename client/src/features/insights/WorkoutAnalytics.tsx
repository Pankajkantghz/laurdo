import { useState } from "react";
import { ArrowRight, CalendarDays, Clock, Dumbbell, Layers3, Trophy, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../lib/language";

export type WorkoutHistoryPoint = {
  id: string; date: string; sets: number; reps: number; volume: number; durationSeconds: number | null;
};
type ExerciseRecord = { id: string; label: string; maxWeight: number; sessionsCount: number };

const shiftDay = (day: string, offset: number) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const weekOf = (day: string) => {
  const d = new Date(day + "T00:00:00Z");
  return shiftDay(day, -((d.getUTCDay() + 6) % 7));
};

export function WorkoutAnalytics({ history, exercises, until, compact = false, onSelectExercise }: {
  history: WorkoutHistoryPoint[]; exercises: ExerciseRecord[]; until: string; compact?: boolean; onSelectExercise?: (exercise: ExerciseRecord) => void;
}) {
  const { t, locale } = useLanguage();
  const [weeks, setWeeks] = useState(8);
  const endWeek = weekOf(until);
  const firstWeek = shiftDay(endWeek, -(weeks - 1) * 7);
  const rows = history.filter(item => item.date >= firstWeek && item.date <= until);
  const volume = rows.reduce((sum, item) => sum + item.volume, 0);
  const sets = rows.reduce((sum, item) => sum + item.sets, 0);
  const timed = rows.filter(item => item.durationSeconds != null);
  const seconds = timed.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0);
  const weekly = Array.from({ length: weeks }, (_, index) => {
    const start = shiftDay(firstWeek, index * 7);
    const sessions = rows.filter(item => weekOf(item.date) === start);
    return { start, volume: sessions.reduce((sum, item) => sum + item.volume, 0), count: sessions.length };
  });
  const activeWeeks = weekly.filter(week => week.count > 0).length;
  const maxVolume = Math.max(1, ...weekly.map(week => week.volume));
  const records = exercises.filter(item => item.maxWeight > 0).sort((a, b) => b.maxWeight - a.maxWeight).slice(0, 4);
  const number = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  const dateLabel = (day: string) => new Date(day + "T00:00:00Z").toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  if (compact) return <section className="mb-5 grid gap-3 bg-surface p-4">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold"><Dumbbell size={18} className="text-accent" />{t("Workout analytics")}</h2>
      <Link to="/insights/gym" className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-accent">{t("See details")} <ArrowRight size={15} /></Link>
    </div>
    <p className="text-xs text-muted">{t("Completed workouts")} · {number(history.filter(item => item.date <= until).length)}</p>
  </section>;

  const metrics = [
    { label: "Workouts", value: number(rows.length), unit: "", icon: Dumbbell },
    { label: "Total volume", value: volume > 0 ? number(volume) : "—", unit: volume > 0 ? "kg" : "", icon: Layers3 },
    { label: "Total sets", value: number(sets), unit: "", icon: TrendingUp },
    { label: "Training time", value: timed.length ? number(Math.round(seconds / 60)) : "—", unit: timed.length ? "min" : "", icon: Clock },
  ];
  return <section className="grid min-w-0 gap-4">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold tracking-tight">{t("Workout analytics")}</h2>
      <div className="flex gap-1 bg-surface p-1" role="group" aria-label={t("Time range")}>
        {[4, 8, 12].map(value => <button key={value} type="button" aria-pressed={weeks === value}
          className={`min-h-9 px-2.5 text-xs font-semibold ${weeks === value ? "bg-action text-on-bright" : "text-muted hover:bg-soft"}`}
          onClick={() => setWeeks(value)}>{value} {t("weeks")}</button>)}
      </div>
    </header>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {metrics.map(({ label, value, unit, icon: Icon }) => <div key={label} className="min-w-0 bg-surface p-3.5">
        <Icon size={19} className="mb-3 text-accent" aria-hidden="true" />
        <dt className="text-xs text-muted">{t(label)}</dt>
        <dd className="mt-1 wrap-anywhere text-xl font-bold tabular-nums">{value} {unit && <small className="text-xs font-medium text-muted">{unit}</small>}</dd>
      </div>)}
    </dl>
    <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <article className="min-w-0 bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h3 className="font-semibold">{t("Weekly training volume")}</h3><p className="mt-1 text-xs text-muted">{t("Recorded weight × reps")}</p></div>
          <strong className="text-lg text-accent">{volume > 0 ? number(volume) + " kg" : "—"}</strong>
        </div>
        {volume > 0 ? <div className="mt-5 grid h-36 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }} aria-label={t("Weekly volume chart")}>
          {weekly.map(week => <div key={week.start} className="flex h-full min-w-0 flex-col justify-end gap-1.5">
            <div className="flex min-h-0 flex-1 items-end">
              <div className="w-full bg-action" style={{ height: `${week.volume / maxVolume * 100}%` }} role="img" aria-label={`${dateLabel(week.start)}: ${number(week.volume)} kg`} title={`${dateLabel(week.start)} · ${number(week.volume)} kg`} />
            </div>
            <span className="overflow-hidden text-center text-[9px] text-muted">{weeks > 8 ? new Date(week.start + "T00:00:00Z").getUTCDate() : dateLabel(week.start)}</span>
          </div>)}
        </div> : <p className="mt-5 bg-soft p-3 text-xs text-muted">{t("Log weight and reps to see volume over time.")}</p>}
      </article>
      <article className="bg-surface p-4">
        <h3 className="flex items-center gap-2 font-semibold"><CalendarDays size={17} className="text-accent" />{t("Consistency")}</h3>
        <p className="mt-4 text-2xl font-bold tabular-nums">{activeWeeks}<small className="text-sm font-medium text-muted"> / {weeks}</small></p>
        <p className="mt-1 text-xs text-muted">{t("Weeks with a completed workout")}</p>
        <div className="mt-4 flex gap-1" aria-hidden="true">{weekly.map(week => <span key={week.start} className={`h-2 flex-1 ${week.count ? "bg-action" : "bg-soft"}`} />)}</div>
        <p className="mt-3 text-xs text-muted">{t("Average workout duration")} · {timed.length ? number(Math.round(seconds / timed.length / 60)) + " min" : "—"}</p>
      </article>
    </div>
    <article className="bg-surface p-4">
      <h3 className="flex items-center gap-2 font-semibold"><Trophy size={18} className="text-accent" />{t("Heaviest recorded lifts")}</h3>
      <p className="mt-1 text-xs text-muted">{t("All-time best recorded weight through the selected date.")}</p>
      {records.length ? <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">{records.map(record => <li key={record.id} className="flex min-w-0 items-center justify-between gap-3 bg-soft px-3 py-2.5">
        <button type="button" disabled={!onSelectExercise} onClick={() => onSelectExercise?.(record)} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left disabled:cursor-default">
          <span className="min-w-0 wrap-anywhere text-sm">{record.label}</span><strong className="shrink-0 text-sm text-accent">{number(record.maxWeight)} kg</strong>
        </button>
      </li>)}</ul> : <p className="mt-3 text-xs text-muted">{t("No weighted lifts recorded yet.")}</p>}
    </article>
  </section>;
}
