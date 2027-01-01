import { useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import { BackButton } from "../../components/common/BackButton";
import { useApi } from "../../lib/api-context";
import { activityTypes, isGpsActivity, gpsActivities } from "../../lib/activity-types";
import { activityDetailPath } from "../../lib/activity-route";
import { publishDataChange } from "../../lib/data-sync";
import { returnFrom, trainingPath } from "../../lib/routes";

function localDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function LogActivityPage() {
  const { api } = useApi();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const type = params.get("type")?.toUpperCase() === "YOGA" ? "YOGA" : "OTHER";
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(localDateTime);
  const [status, setStatus] = useState<"COMPLETED" | "PENDING">("COMPLETED");
  const [minutes, setMinutes] = useState("0");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const back = () => returnFrom(navigate, location.state?.returnTo, `/log/${type.toLowerCase()}`);

  const changeType = (value: string) => {
    if (value === "YOGA" || value === "OTHER") {
      setParams({ type: value.toLowerCase() }, { replace: true, state: location.state });
      return;
    }
    const destination = isGpsActivity(value) ? gpsActivities[value].home : trainingPath("GYM", "discover");
    navigate(destination, { replace: true, state: { returnTo: location.state?.returnTo ?? "/log", fromLog: true } });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const duration = Number(minutes);
    if (!title.trim() || !Number.isFinite(duration) || duration < 0 || duration > 1440 || (status === "COMPLETED" && duration <= 0)) {
      setError("Enter a session name and a valid duration in minutes."); return;
    }
    const scheduledAt = new Date(date);
    if (!Number.isFinite(scheduledAt.getTime()) || (status === "COMPLETED" && scheduledAt.getTime() > Date.now())) {
      setError("Choose a valid date at or before the current time for a completed session."); return;
    }
    setBusy(true); setError("");
    try {
      const { data } = await api.request<{ data: { id: string } }>("/workouts", { method: "POST", body: JSON.stringify({
        title: title.trim(), activityType: type, scheduledAt: scheduledAt.toISOString(), status,
        wasScheduled: status === "PENDING", durationSeconds: duration ? Math.round(duration * 60) : null,
        comments: notes.trim() || null, exercises: [],
      }) });
      publishDataChange();
      if (status === "PENDING") navigate(`${trainingPath(type, "scheduled")}?reviewSession=${encodeURIComponent(data.id)}`, { replace: true, state: { actionFrom: location.state?.returnTo } });
      else navigate(activityDetailPath("workout", data.id), { replace: true, state: { returnTo: location.state?.returnTo ?? `/log/${type.toLowerCase()}` } });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save activity."); }
    finally { setBusy(false); }
  };

  const field = "min-h-12 w-full min-w-0 bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent";
  return <section className="fixed inset-0 z-40 overflow-y-auto bg-canvas text-ink">
    <form onSubmit={submit} className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="mb-4 flex items-center gap-3"><BackButton onClick={back} disabled={busy} /><h1 className="text-2xl font-bold">Log activity</h1></header>
      <p className="mb-4 text-sm text-muted">Choose your activity and record your session.</p>
      <div className="grid gap-3">
        <label className="grid gap-1 text-xs text-muted">Activity type<select className={field} value={type} onChange={event => changeType(event.target.value)}>
          {activityTypes.map(item => <option key={item.id} value={item.id}>{item.id === "OTHER" ? "Other activity" : item.label}</option>)}
        </select></label>
        <label className="grid gap-1 text-xs text-muted">Session name<input className={field} required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder={type === "YOGA" ? "e.g. Morning yoga" : "e.g. Evening dance"} /></label>
        <label className="grid gap-1 text-xs text-muted">Date and time<input className={field} type="datetime-local" required max={status === "COMPLETED" ? localDateTime() : undefined} value={date} onChange={event => setDate(event.target.value)} /></label>
        <label className="grid gap-1 text-xs text-muted">Session status<select className={field} value={status} onChange={event => setStatus(event.target.value as typeof status)}><option value="COMPLETED">Completed</option><option value="PENDING">Scheduled</option></select></label>
        <div className="bg-surface p-3 text-center">
          <label htmlFor="activity-minutes" className="text-xs text-muted">Duration (minutes)</label>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" aria-label="Decrease duration" className="grid size-11 shrink-0 place-items-center bg-soft" onClick={() => setMinutes(String(Math.max(0, Number(minutes) - 1)))}><Minus size={18} /></button>
            <input id="activity-minutes" type="number" min="0" max="1440" step="any" value={minutes} onChange={event => setMinutes(event.target.value)} className="w-full min-w-0 bg-transparent text-center text-4xl font-bold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
            <button type="button" aria-label="Increase duration" className="grid size-11 shrink-0 place-items-center bg-soft" onClick={() => setMinutes(String(Math.min(1440, (Number(minutes) || 0) + 1)))}><Plus size={18} /></button>
          </div>
        </div>
        <details className="bg-surface p-3"><summary className="cursor-pointer text-sm font-semibold">Session notes <span className="float-right text-xs font-normal text-muted">Optional</span></summary>
          <textarea aria-label="Session notes" className="mt-3 min-h-20 w-full bg-canvas p-3 text-sm" maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} />
        </details>
      </div>
      <footer className="mt-auto grid gap-2 pt-6">
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <button type="submit" disabled={busy} className="min-h-12 bg-action font-semibold text-on-bright hover:bg-action-hover disabled:opacity-50">{busy ? "Saving…" : status === "PENDING" ? "Schedule activity" : "Save activity"}</button>
        <button type="button" disabled={busy} onClick={back} className="min-h-11 text-sm font-semibold text-accent">Cancel</button>
      </footer>
    </form>
  </section>;
}
