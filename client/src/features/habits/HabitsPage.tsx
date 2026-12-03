import { notify } from "../../lib/notifications";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, CheckCheck, CalendarCheck, Flame, Plus, Sparkles } from "lucide-react";
import { PageHeader } from "../../components/common/PageHeader";
import { Feedback } from "../../components/common/Feedback";
import { Field, SelectField, TextField } from "../../components/common/Field";
import { StatCard } from "../../components/common/StatCard";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Table, Td, Th } from "../../components/ui/table";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";

type Habit = { id: string; name: string; description?: string | null; frequency: "DAILY" | "WEEKLY" | "UNKNOWN"; daysOfWeek: number[]; createdAt?: string };
type Report = { habitSummary: { totalHabits: number; completedToday: number; currentStreak: number; longestStreak: number; completionRate: number }; habitHeatmap: { days: { date: string; completionCount: number; intensity: number }[]; longestStreak: number }; habitHistory: { dailyStatus: { date: string; habitId: string; name: string; scheduled: boolean; completed: boolean }[]; entries: { habitId: string; habitName: string; date: string }[] } };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const HabitsPage = () => {
  const { api } = useApi();
  const [report, setReport] = useState<Report | null>(null);
  const [created, setCreated] = useState<Habit[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<"DAILY" | "WEEKLY">("DAILY");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { const response = await api.request<{ data: Report }>("/reports/progress"); setReport(response.data); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load habit history"); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);

  const habits = useMemo(() => {
    const byId = new Map<string, Habit>();
    for (const habit of created) byId.set(habit.id, habit);
    for (const item of report?.habitHistory.dailyStatus ?? []) {
      if (!byId.has(item.habitId)) byId.set(item.habitId, { id: item.habitId, name: item.name, frequency: "UNKNOWN", daysOfWeek: [] });
    }
    return [...byId.values()];
  }, [created, report]);
  const completedToday = new Set((report?.habitHistory.dailyStatus ?? []).filter((item) => item.date === todayKey() && item.completed).map((item) => item.habitId));

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(null);
    try {
      const result = await api.request<{ data: Habit }>("/habits", { method: "POST", body: JSON.stringify({ name, description: description || undefined, frequency, daysOfWeek: frequency === "WEEKLY" ? daysOfWeek : [] }) });
      setCreated((items) => [result.data, ...items]); notify.success("Habit created."); setName(""); setDescription(""); setDaysOfWeek([]); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create habit"); }
    finally { setLoading(false); }
  };
  const complete = async (habit: Habit) => {
    setLoading(true); setError(null);
    try { await api.request(`/habits/${habit.id}/completions`, { method: "POST", body: JSON.stringify({}) }); notify.success(`${habit.name} marked complete for today.`); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not complete habit"); }
    finally { setLoading(false); }
  };
  const toggleDay = (day: number) => setDaysOfWeek((days) => days.includes(day) ? days.filter((value) => value !== day) : [...days, day].sort());
  const intensityClass = (intensity: number) => ["heat-0", "heat-1", "heat-2", "heat-3", "heat-4"][Math.min(4, intensity)];

  return <>
    <PageHeader eyebrow="Daily consistency" title="Habits" description="Create daily or weekly routines, record completions, and review your activity calendar." />
    <Feedback error={error} loading={loading} />
    <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Active habits" value={report?.habitSummary.totalHabits ?? "—"} detail={`${report?.habitSummary.completedToday ?? 0} completed today`} icon={Sparkles} /><StatCard streakDays={report?.habitSummary.currentStreak ?? 0} label="Current streak" value={`${report?.habitSummary.currentStreak ?? 0} days`} detail={`Longest ${report?.habitSummary.longestStreak ?? 0} days`} icon={Flame} /><StatCard label="Completion rate" value={`${Math.round(report?.habitSummary.completionRate ?? 0)}%`} detail="Since scheduled habits began" icon={CheckCheck} /><StatCard label="Active days" value={report?.habitHeatmap.days.filter((day) => day.completionCount > 0).length ?? "—"} detail="In the past 12 months" icon={CalendarCheck} /></div>
    <div className="mt-5 grid gap-5 xl:grid-cols-[.72fr_1.28fr]">
      <Card><CardHeader><div className="text-[10px] font-[650] tracking-[.13em]">Build a routine</div><CardTitle className="mt-1">New habit</CardTitle></CardHeader><CardContent><form onSubmit={submit} className="space-y-4"><Field label="Habit name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Morning mobility" required maxLength={100} /><TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional notes" rows={2} maxLength={500} /><SelectField label="Frequency" value={frequency} onChange={value => { setFrequency(value as "DAILY" | "WEEKLY"); setDaysOfWeek([]); }} options={[{ value: "DAILY", label: "Every day" }, { value: "WEEKLY", label: "Selected weekdays" }]} />{frequency === "WEEKLY" && <div><div className="label">Scheduled weekdays</div><div className="mt-2 flex flex-wrap gap-1.5">{WEEKDAYS.map((day, index) => <button key={day} type="button" onClick={() => toggleDay(index)} className={`weekday-pill ${daysOfWeek.includes(index) ? "weekday-pill-active" : ""}`}>{day}</button>)}</div></div>}<Button className="w-full justify-center" type="submit" disabled={loading}><Plus size={15} />Create habit</Button></form></CardContent></Card>
      <div className="space-y-5"><Card><CardHeader><div className="text-[10px] font-[650] tracking-[.13em]">Year in motion</div><CardTitle className="mt-1">Activity calendar</CardTitle></CardHeader><CardContent><div className="heatmap-grid">{(report?.habitHeatmap.days ?? []).map((day) => <div key={day.date} className={`heat-cell ${intensityClass(day.completionCount ? day.intensity : 0)}`} title={`${day.date}: ${day.completionCount} completed`} />)}</div><div className="mt-3 flex items-center justify-between text-[10px] text-muted"><span>{report?.habitHeatmap.days[0]?.date ?? "Past year"}</span><span className="flex items-center gap-1.5">Less <i className="heat-cell heat-0" /><i className="heat-cell heat-1" /><i className="heat-cell heat-2" /><i className="heat-cell heat-3" /><i className="heat-cell heat-4" /> More</span><span>{todayKey()}</span></div></CardContent></Card>
      <Card><CardHeader><div className="text-[10px] font-[650] tracking-[.13em]">Your routines</div><CardTitle className="mt-1">Today’s habits</CardTitle></CardHeader><CardContent className="pt-1">{habits.length ? <div className="divide-y divide-line">{habits.map((habit) => <div key={habit.id} className="flex items-center gap-3 py-3"><span className={`grid h-9 w-9 place-items-center rounded-xl ${completedToday.has(habit.id) ? "bg-[#e9f2d3] text-[#55751a]" : "bg-soft text-muted"}`}><Sparkles size={15} /></span><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{habit.name}</div><div className="mt-0.5 text-[10px] text-muted">{habit.frequency === "DAILY" ? "Daily" : habit.frequency === "WEEKLY" ? habit.daysOfWeek.map((day) => WEEKDAYS[day]).join(", ") : "Schedule in activity history"}</div></div><Button variant={completedToday.has(habit.id) ? "ghost" : "outline"} size="sm" disabled={loading || completedToday.has(habit.id)} onClick={() => void complete(habit)}>{completedToday.has(habit.id) ? <><Check size={14} />Done</> : "Complete"}</Button></div>)}</div> : <p className="py-8 text-center text-sm text-muted">Add a habit to get started.</p>}</CardContent></Card></div>
    </div>
    <Card className="mt-5"><CardHeader><div className="text-[10px] font-[650] tracking-[.13em]">Completion records</div><CardTitle className="mt-1">Recent habit history</CardTitle></CardHeader><CardContent className="pt-1"><Table><thead><tr><Th>Habit</Th><Th>Date</Th><Th>Status</Th></tr></thead><tbody>{[...(report?.habitHistory.entries ?? [])].reverse().slice(0, 20).map((entry, index) => <tr key={`${entry.habitId}-${entry.date}-${index}`}><Td className="font-medium">{entry.habitName}</Td><Td>{entry.date}</Td><Td><Badge className="bg-[#edf4d8] text-[#526b18]">Completed</Badge></Td></tr>)}</tbody></Table>{!report?.habitHistory.entries.length && <div className="py-10 text-center text-sm text-muted">Completions will show here as you record them.</div>}</CardContent></Card>
  </>;
};
