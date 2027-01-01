import { createRequestId } from "../../lib/uuid";
import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { localDateKey } from "../../lib/dates";
import { gpsActivities, gpsVariant, type GpsActivityType } from "../../lib/activity-types";
import "./run-theme.css";

export const runPrograms = [
  { id: "first-3k", title: "First 3K", level: "Beginner", distances: [1, 1.5, 2, 3], note: "Alternate easy jogging and walking as needed." },
  { id: "first-5k", title: "5K foundation", level: "Beginner", distances: [2, 3, 4, 5], note: "Keep the effort conversational. Walk whenever needed." },
  { id: "10k-build", title: "10K build", level: "Experienced", distances: [5, 6, 8, 10], note: "For runners already comfortable with regular 5K runs." },
] as const;

export type PlanChoice = { kind: "single"; distance: number } | { kind: "program"; id: string };

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function RunPlanDialog({ activity = "RUN", variant, choice, close, saved }: { activity?: GpsActivityType; variant?: string; choice: PlanChoice; close: () => void; saved: () => void }) {
  const { api } = useApi();
  const { name, distances } = gpsActivities[activity];
  const selectedVariant = gpsVariant(activity, variant);
  const program = choice.kind === "program" ? runPrograms.find(p => p.id === choice.id) : undefined;
  const [distance, setDistance] = useState(selectedVariant.manualOnly ? 0 : choice.kind === "single" ? choice.distance : 5);
  const title = program?.title ?? (distance ? `${selectedVariant.label} · ${distance} km` : selectedVariant.label);
  const planDistances = activity === "RUN" ? [...distances, 42.2] : activity === "WALK" ? [...distances, 10] : distances;
  const [date, setDate] = useState(() => localDateKey(addDays(new Date(), 1)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ids = useRef<string[]>([]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const first = new Date(date + "T09:00:00");
    if (!Number.isFinite(first.getTime()) || date < localDateKey(new Date())) { setError("Choose today or a future date."); return; }
    const sessions = program ? program.distances.flatMap((distance, week) =>
      [0, 2, 5].map((offset, index) => ({
        title: `${program.title} · Week ${week + 1}, run ${index + 1}`,
        scheduledAt: addDays(first, week * 7 + offset).toISOString(),
        distanceKm: Math.round(distance * [0.75, 0.75, 1][index] * 10) / 10,
        comments: program.note + " Warm up and cool down with an easy walk. Rest between runs.",
      }))) : [{
        title, scheduledAt: first.toISOString(), distanceKm: distance || undefined,
      }];
    if (!ids.current.length) ids.current = sessions.map(() => createRequestId());
    setBusy(true); setError("");
    try {
      await api.request(`/workouts/gps-plans/${activity.toLowerCase()}`, { method: "POST", body: JSON.stringify({
        sessions: sessions.map((session, index) => ({ ...session, id: ids.current[index], activityVariant: selectedVariant.id })),
      }) });
      saved();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add the plan. Retry to check."); }
    finally { setBusy(false); }
  };
  return <Dialog open className="run-theme run-dialog" title={program ? "Add running program" : `Plan a ${name}`} popup
    onOpenChange={open => { if (!open && !busy) close(); }}>
    <form onSubmit={submit} className="grid gap-4">
      <div className="run-feature p-4"><h3 className="text-xl font-semibold">{title}</h3>
        {program && <p className="mt-1 text-sm">{program.level} · 4 weeks · 3 runs/week</p>}
        {program && <p className="mt-2 text-sm">{program.note}</p>}
      </div>
      {choice.kind === "single" && <label className="grid gap-2 text-sm">Distance
        <select value={distance} disabled={busy || ids.current.length > 0} onChange={event => setDistance(Number(event.target.value))}
          className="min-h-12 bg-surface px-3 text-ink">
          {selectedVariant.manualOnly && <option value={0}>No distance goal</option>}
          {planDistances.map(km => <option key={km} value={km}>{km} km</option>)}
        </select>
      </label>}
      {program && <div className="run-rule grid gap-2 border-y py-3 text-sm">
        {program.distances.map((km, index) => <div key={index} className="flex justify-between"><span>Week {index + 1}</span><strong>{km} km long run</strong></div>)}
      </div>}
      <label className="grid gap-2 text-sm"> {program ? "Start date" : "Date"}
        <input type="date" required min={localDateKey(new Date())} value={date} disabled={busy || ids.current.length > 0}
          onChange={event => setDate(event.target.value)}
          className="min-h-12 bg-surface px-3 text-ink" />
      </label>
      {program && <p className="run-muted text-xs">12 sessions, spaced across four weeks. Adjust individual runs in Scheduled after adding.</p>}
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={busy} className="run-primary min-h-12 font-semibold disabled:opacity-50">{busy ? "Adding…" : program ? "Add to schedule" : `Schedule ${name}`}</button>
      <button type="button" disabled={busy} onClick={close} className="run-secondary min-h-11">Cancel</button>
    </form>
  </Dialog>;
}
