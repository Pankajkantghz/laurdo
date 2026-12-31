import { BackButton } from "../../components/common/BackButton";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarDays, ChevronRight, Minus, Plus } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";
import { formatWeight, fromKg, saveWeightUnit, toKg, weightUnit, type WeightUnit } from "./weight-units";

type Entry = { id: string; date: string; weightKg: number };
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(date + "T12:00:00Z").toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
const ranges = ["1 Week", "1 Month", "1 Year", "5 Years", "All"] as const;
const rangeDays = [7, 30, 365, 1826, Infinity];

export const WeightPage = ({ mode }: { mode: "history" | "add" }) => {
  const { api, user, setSession } = useApi();
  const navigate = useNavigate(), location = useLocation();
  const [params] = useSearchParams();
  const editDate = mode === "add" ? params.get("date") : null;
  const [unit, setUnit] = useState<WeightUnit>(() => weightUnit(user?.id));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [date, setDate] = useState(editDate ?? todayKey());
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState(0);
  const displayDate = date ? new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Choose date";
  const initialUnit = useRef(unit);
  const initialized = useRef(false);
  const from = (location.state as { from?: string } | null)?.from;
  const backPath = from === "/" || from === "/nutrition" || from === "/nutrition/weight" || from === "/insights/nutrition" ? from : mode === "add" ? "/nutrition/weight" : "/nutrition";
  useEffect(() => {
    let active = true;
    api.request<{ data: Entry[] }>("/weights").then(result => {
      if (!active) return;
      setEntries(result.data);
      if (mode === "add" && !initialized.current) {
        const entry = editDate ? result.data.find(item => item.date === editDate) : null;
        const kg = entry?.weightKg ?? user?.weightKg;
        setAmount(kg ? String(Number(fromKg(kg, initialUnit.current).toFixed(2))) : "");
        initialized.current = true;
      }
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load weight history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, mode, editDate, user?.id]);
  const changeUnit = (next: WeightUnit) => {
    if (next === unit) return;
    if (amount && Number.isFinite(Number(amount))) setAmount(String(Number(fromKg(toKg(Number(amount), unit), next).toFixed(2))));
    setUnit(next); saveWeightUnit(next, user?.id);
  };
  const stepWeight = (step: number) => {
    const current = Number(amount) || (user?.weightKg ? fromKg(user.weightKg, unit) : fromKg(66, unit));
    const next = Math.min(fromKg(400, unit), Math.max(fromKg(20, unit), current + step));
    setAmount(String(Number(next.toFixed(2))));
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const kg = toKg(Number(amount), unit);
    if (!amount || !Number.isFinite(kg) || kg < 20 || kg > 400 || !date || date > todayKey()) {
      setError("Enter a valid past or current date and weight between 20 and 400 kg."); return;
    }
    setSaving(true); setError("");
    try {
      const result = await api.request<{ data: { currentWeightKg: number } }>("/weights", { method: "PUT",
        body: JSON.stringify({ date, weightKg: kg }) }, false);
      if (user) setSession({ ...user, weightKg: result.data.currentWeightKg });
      navigate(backPath, { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save weight."); }
    finally { setSaving(false); }
  };
  const shown = useMemo(() => {
    const cutoff = new Date(todayKey() + "T12:00:00Z").getTime() - (rangeDays[range] - 1) * 86400000;
    return entries.filter(entry => range === 4 || new Date(entry.date + "T12:00:00Z").getTime() >= cutoff).slice().reverse();
  }, [entries, range]);
  const graph = useMemo(() => {
    if (!shown.length) return null;
    const values = shown.map(entry => fromKg(entry.weightKg, unit));
    const lo = Math.min(...values), hi = Math.max(...values);
    const padding = Math.max((hi - lo) * 0.15, unit === "kg" ? 0.5 : 1);
    const min = lo - padding, max = hi + padding;
    const times = shown.map(entry => new Date(entry.date + "T12:00:00Z").getTime());
    const start = times[0], end = times.at(-1)!;
    const points = values.map((value, index) => ({
      x: start === end ? 170 : 40 + (times[index] - start) / (end - start) * 280,
      y: 150 - (value - min) / (max - min) * 130,
    }));
    return { min, max, points };
  }, [shown, unit]);
  return <div className={mode === "add" ? "weight-entry-page mx-auto flex w-full max-w-[560px] flex-col gap-3 text-ink" : "mx-auto grid w-full max-w-[560px] gap-4 text-ink"}>
    <header className="flex min-h-12 items-center gap-3">
      <BackButton onClick={() => navigate(backPath)} />
      <h1 className={`flex-1 font-bold ${mode === "add" ? "text-lg" : "text-xl"}`}>{mode === "add" ? (editDate ? "Edit weight" : "Add weight") : "Measurements"}</h1>
      {mode === "history" && <button type="button" aria-label="Add weight" onClick={() => navigate("/nutrition/weight/add", { state: { from: "/nutrition/weight" } })} className="grid size-11 place-items-center rounded-full bg-action text-on-bright"><Plus size={20} /></button>}
    </header>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    {mode === "add" ? <form id="weight-form" onSubmit={save} className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="grid grid-cols-2 gap-1 bg-surface p-1" role="group" aria-label="Weight unit">{(["kg", "lb"] as const).map(choice => <button key={choice} type="button" aria-pressed={unit === choice} onClick={() => changeUnit(choice)}
        className={`min-h-11 text-sm font-semibold ${unit === choice ? "bg-action text-on-bright" : "text-muted"}`}>{choice === "lb" ? "lbs" : "kg"}</button>)}</div>
      <div className="flex min-h-32 items-center justify-between gap-2 bg-surface px-3 py-4">
        <button type="button" aria-label="Decrease weight" onClick={() => stepWeight(-1)} className="grid size-11 shrink-0 place-items-center bg-soft"><Minus size={19} /></button>
        <label className="flex min-w-0 flex-1 items-baseline justify-center gap-1 text-action">
          <span className="sr-only">Weight in {unit}</span>
          <input type="number" inputMode="decimal" step="any" required value={amount} onChange={event => setAmount(event.target.value)}
            className="w-full min-w-0 bg-transparent text-center text-[clamp(36px,13vw,56px)] font-bold leading-tight tabular-nums text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
          <span aria-hidden="true" className="shrink-0 text-sm font-bold">{unit === "lb" ? "lbs" : "kg"}</span>
        </label>
        <button type="button" aria-label="Increase weight" onClick={() => stepWeight(1)} className="grid size-11 shrink-0 place-items-center bg-soft"><Plus size={19} /></button>
      </div>
      <label className="relative flex min-h-14 items-center justify-between gap-3 bg-surface px-3 text-sm text-muted focus-within:outline-2 focus-within:outline-accent">Date
        <span aria-hidden="true" className="flex items-center gap-1 text-right text-xs font-bold text-ink">{date === todayKey() ? "Today, " : ""}{displayDate}<CalendarDays size={15} /></span>
        <input aria-label="Weight date" type="date" required max={todayKey()} value={date} onChange={event => setDate(event.target.value)} onClick={event => { try { event.currentTarget.showPicker?.(); } catch { /* Native date input remains available. */ } }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <div className="mt-auto pt-6"><button type="submit" disabled={saving || loading} className="min-h-12 w-full bg-action text-sm font-bold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save weight"}</button></div>
    </form> : <>
      <div className="flex items-center justify-between gap-2 rounded-[20px] bg-surface p-4">
        <div><p className="text-xs text-muted">Current weight</p><strong className="text-2xl">{user?.weightKg ? formatWeight(user.weightKg, unit) : "N/A"}</strong></div>
        <div className="flex gap-1">{(["kg", "lb"] as const).map(choice => <button key={choice} type="button" aria-pressed={unit === choice} onClick={() => changeUnit(choice)}
          className={`min-h-10 rounded-full px-4 text-xs font-semibold ${unit === choice ? "bg-action text-on-bright" : "bg-canvas"}`}>{choice === "lb" ? "lbs" : "kg"}</button>)}</div>
      </div>
      <section className="grid gap-3 rounded-[20px] bg-surface p-4">
        <div className="flex items-center justify-between"><h2 className="font-bold">Weight history</h2><span className="text-xs text-muted">{shown.length} entries</span></div>
        <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Weight history range">{ranges.map((value, index) => <button key={value} type="button" aria-pressed={range === index}
          onClick={() => setRange(index)} className={`min-h-10 shrink-0 rounded-full px-3 text-xs font-semibold ${range === index ? "bg-action text-on-bright" : "bg-canvas"}`}>{value}</button>)}</div>
        {loading ? <p role="status" className="text-sm text-muted">Loading weight history…</p> : !graph ? <p className="py-8 text-center text-sm text-muted">No weight entries in this period.</p> :
          <div>
            <svg viewBox="0 0 330 175" role="img" aria-label={`Weight trend, ${shown.length} entries`} className="w-full">
              {[0, 0.5, 1].map(tick => <g key={tick}><line x1="40" x2="320" y1={150 - tick * 130} y2={150 - tick * 130} stroke="var(--line)" />
                <text x="35" y={154 - tick * 130} textAnchor="end" fill="var(--subtle)" fontSize="10">{(graph.min + (graph.max - graph.min) * tick).toFixed(1)}</text></g>)}
              <polyline points={graph.points.map(point => `${point.x},${point.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
              {graph.points.map((point, index) => <circle key={shown[index].id} cx={point.x} cy={point.y} r="3.5" fill="var(--accent)" />)}
            </svg>
            <div className="flex justify-between text-[11px] text-muted"><span>{dateLabel(shown[0].date, { day: "numeric", month: "short" })}</span><span>{dateLabel(shown.at(-1)!.date, { day: "numeric", month: "short" })}</span></div>
          </div>}
      </section>
      <section className="grid gap-2"><h2 className="font-bold">Entries</h2>
        {entries.map(entry => <div key={entry.id} className="flex items-center gap-2 rounded-[18px] bg-surface p-3">
          <button type="button" onClick={() => navigate(`/nutrition/weight/add?date=${entry.date}`, { state: { from: "/nutrition/weight" } })}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left">
            <span><strong className="block text-sm">{dateLabel(entry.date, { weekday: "long", day: "numeric", month: "short" })}</strong><span className="text-xs text-muted">{formatWeight(entry.weightKg, unit)}</span></span>
            <ChevronRight size={16} className="text-muted" />
          </button>
        </div>)}
      </section>
    </>}
  </div>;
};
