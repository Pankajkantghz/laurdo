import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { clockText, paceText } from "./gps-utils";
import { RunMap } from "./RunMap";
import { RunSpeedChart } from "./RunSpeedChart";
import type { RoutePoint, RunActivityDetails } from "./types";

export function clearRunDetailsDraft(key: string) {
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function RunSavePage({ points, elevationM, averageSpeedKmh, maxSpeedKmh, distanceKm, seconds, draftKey, initialTitle, saving, error, onSave, onLeave, onDiscard }: {
  points: RoutePoint[]; elevationM: number | null; averageSpeedKmh: number | null; maxSpeedKmh: number | null;
  distanceKm: number; seconds: number; draftKey: string; initialTitle?: string;
  saving: boolean; error: string; onSave: (details: RunActivityDetails) => void;
  onLeave: () => void; onDiscard: () => void;
}) {
  const [details, setDetails] = useState<RunActivityDetails>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null") as RunActivityDetails | null;
      if (saved && typeof saved.title === "string") return {
        title: saved.title, description: saved.description ?? "", activityTag: saved.activityTag,
        effort: saved.effort, gear: saved.gear,
      };
    } catch { /* Start with defaults when storage is unavailable. */ }
    return { title: initialTitle || "Run", description: "" };
  });
  const [confirm, setConfirm] = useState<"leave" | "discard" | null>(null);
  const [plain, setPlain] = useState(false);
  const altitudes = points.flatMap(p => p.altitude != null && Number.isFinite(p.altitude) ? [p.altitude] : []);
  const maxAltitude = altitudes.length ? altitudes.reduce((a, b) => Math.max(a, b)) : null;
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(details)); } catch { /* The route draft remains independent. */ }
  }, [details, draftKey]);
  const update = <K extends keyof typeof details>(key: K, value: typeof details[K]) =>
    setDetails(current => ({ ...current, [key]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (details.title.trim() && !saving) onSave({ ...details, title: details.title.trim() });
  };
  const field = "min-h-[52px] w-full border border-[#4a4a4a] bg-[#1b1b1b] px-3.5 text-base text-white placeholder:text-[#909090] focus:border-white focus:outline-none";
  return <section className="run-theme fixed inset-0 z-50 overflow-y-auto" aria-label="Save activity">
    <form onSubmit={submit} className="mx-auto flex min-h-full w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
      <header className="mb-3 flex items-center gap-3">
        <button type="button" aria-label="Leave save screen" disabled={saving} onClick={() => setConfirm("leave")} className="run-map-control"><ArrowLeft size={18} /></button>
        <h1 className="text-2xl font-normal">Save run</h1>
      </header>
      <div className="grid gap-2">
        <label className="sr-only" htmlFor="run-title">Activity title</label>
        <input id="run-title" className={field} required maxLength={200} placeholder="Title your run" value={details.title} onChange={event => update("title", event.target.value)} />
        <label className="sr-only" htmlFor="run-description">Description</label>
        <textarea id="run-description" className={field + " min-h-[60px] resize-y py-3"} maxLength={2000} placeholder="+ Add note" value={details.description ?? ""} onChange={event => update("description", event.target.value)} />
      </div>
      <div className="relative isolate mt-3 h-28 overflow-hidden border border-[#3c3c3c]">
        {points.length > 0 ? <RunMap points={points} position={null} history plain={plain} /> : <p className="run-muted grid h-full place-items-center text-sm">No GPS route available</p>}
        {points.length > 0 && <button type="button" onClick={() => setPlain(v => !v)} className="run-secondary absolute right-2 top-2 z-[1000] min-h-9 bg-[#131414] px-2 text-xs" aria-label={plain ? "Show street map" : "Show offline grid"}>{plain ? "Street map" : "Offline grid"}</button>}
      </div>
      <section className="run-rule mt-4 border-y py-3" aria-label="Run summary">
        <h2 className="text-base font-semibold">Run summary</h2>
        <div className="mt-3 grid grid-cols-3 gap-y-3 text-center tabular-nums">
          {[
            [distanceKm.toFixed(2) + " km", "Distance"],
            [paceText(seconds, distanceKm), "Pace /km"],
            [clockText(seconds), "Time"],
            [elevationM == null ? "—" : Math.round(elevationM) + " m", "Elevation gain"],
            [maxAltitude == null ? "—" : Math.round(maxAltitude) + " m", "Max elevation"],
          ].map(([value, label]) => <div key={label}><p className="text-base font-semibold">{value}</p><p className="run-muted text-[10px] uppercase">{label}</p></div>)}
        </div>
        <div className="mt-3 grid grid-cols-2 text-center tabular-nums">
          {[
            [averageSpeedKmh == null ? "—" : averageSpeedKmh.toFixed(1) + " km/h", "Avg speed"],
            [maxSpeedKmh == null ? "—" : maxSpeedKmh.toFixed(1) + " km/h", "Max speed"],
          ].map(([value, label]) => <div key={label}><p className="text-base font-semibold">{value}</p><p className="run-muted text-[10px] uppercase">{label}</p></div>)}
        </div>
      </section>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs">Activity tag
          <select className={field} value={details.activityTag ?? ""} onChange={e => update("activityTag", e.target.value || undefined)}>
            <option value="">None</option>
            {["Easy", "Long run", "Tempo", "Intervals", "Race", "Other"].map(tag => <option key={tag}>{tag}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs">Effort
          <select className={field} value={details.effort ?? ""} onChange={e => update("effort", e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Optional</option>
            {Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} / 10</option>)}
          </select>
        </label>
        <label className="col-span-2 grid gap-1 text-xs">Gear · Optional
          <input className={field} maxLength={200} placeholder="e.g. Running shoes" value={details.gear ?? ""} onChange={e => update("gear", e.target.value || undefined)} />
        </label>
      </div>
      <section className="run-rule mt-4 border-y py-3" aria-label="Speed graph">
        <RunSpeedChart points={points} average={averageSpeedKmh} initialInspect />
      </section>
      <div className="mt-auto grid gap-2 pt-6">
        {error && <p role="alert" className="text-sm text-[#ff9470]">{error}</p>}
        <button type="submit" disabled={saving} className="run-primary min-h-[54px] font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save run"}</button>
        <button type="button" className="run-muted min-h-11 text-sm" disabled={saving} onClick={() => setConfirm("discard")}>Discard activity</button>
      </div>
    </form>
    {confirm && <div className="fixed inset-0 z-[1100] grid place-items-center bg-black/70 p-5">
      <div role="dialog" aria-modal="true" aria-label="Leave activity" className="w-full max-w-sm border border-[#555] bg-[#131414] p-5">
        <h2 className="text-lg font-semibold">{confirm === "leave" ? "Leave save screen?" : "Discard this activity?"}</h2>
        <p className="run-muted my-3 text-sm">{confirm === "leave" ? "Keep the run as a local draft to save later." : "Discarding removes this local run and its notes."}</p>
        <div className="grid gap-2">
          {confirm === "leave" && <button type="button" className="run-primary min-h-11" onClick={onLeave}>Keep draft and leave</button>}
          {confirm === "discard" && <button type="button" className="run-secondary min-h-11" onClick={onDiscard}>Discard activity</button>}
          <button type="button" className="min-h-11" onClick={() => setConfirm(null)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
