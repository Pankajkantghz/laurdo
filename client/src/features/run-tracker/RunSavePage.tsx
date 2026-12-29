import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { RunMap } from "./RunMap";
import { clockText } from "./gps-utils";
import type { RoutePoint, RunActivityDetails } from "./types";

export function clearRunDetailsDraft(key: string) {
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function RunSavePage({ points, distanceKm, seconds, draftKey, initialTitle, saving, error, summary, onSave, onLeave, onDiscard }: {
  points: RoutePoint[]; distanceKm: number; seconds: number; draftKey: string; initialTitle?: string;
  saving: boolean; error: string; summary: ReactNode; onSave: (details: RunActivityDetails) => void;
  onLeave: () => void; onDiscard: () => void;
}) {
  const [details, setDetails] = useState<RunActivityDetails>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null") as RunActivityDetails | null;
      if (saved && typeof saved.title === "string") return saved;
    } catch { /* Start with defaults when storage is unavailable. */ }
    return { title: initialTitle || "Run", description: "", privateNotes: "", gear: "" };
  });
  const [plain, setPlain] = useState(false);
  const [confirm, setConfirm] = useState<"leave" | "discard" | null>(null);
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(details)); } catch { /* The route draft remains independent. */ }
  }, [details, draftKey]);
  const update = <K extends keyof RunActivityDetails>(key: K, value: RunActivityDetails[K]) =>
    setDetails(current => ({ ...current, [key]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (details.title.trim() && !saving) onSave({ ...details, title: details.title.trim() });
  };
  const field = "min-h-[52px] w-full border border-[#4a4a4a] bg-transparent px-3.5 text-sm text-white placeholder:text-[#909090] focus:border-white focus:outline-none";
  return <section className="run-theme fixed inset-0 z-50 overflow-y-auto" aria-label="Save activity">
    <form onSubmit={submit} className="mx-auto grid w-full max-w-[480px] gap-3 px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Back" disabled={saving} onClick={() => setConfirm("leave")} className="run-map-control"><ArrowLeft size={18} /></button>
        <h1 className="text-2xl font-normal">Save activity</h1>
      </header>
      <label className="sr-only" htmlFor="run-title">Activity title</label>
      <input id="run-title" className={field} required maxLength={200} placeholder="Title your run" value={details.title} onChange={event => update("title", event.target.value)} />
      <label className="sr-only" htmlFor="run-description">Activity description</label>
      <textarea id="run-description" className={field + " min-h-[92px] py-3"} maxLength={2000} placeholder="How’d it go? Describe your activity." value={details.description ?? ""} onChange={event => update("description", event.target.value)} />
      <div className={field + " flex items-center justify-between"}><span>Run</span><span className="run-muted text-xs uppercase">Activity</span></div>
      <div className="relative h-36 overflow-hidden border border-[#4a4a4a]" aria-label="Recorded route preview">
        {points.length ? <RunMap points={points} position={null} history plain={plain} /> : <p className="run-muted grid h-full place-items-center text-sm">No GPS route available</p>}
      </div>
      <div className="run-muted flex justify-between text-sm"><span>{distanceKm.toFixed(2)} km</span><span>{clockText(seconds)}</span></div>
      <button type="button" className="run-secondary min-h-12" onClick={() => setPlain(v => !v)}>Change map type</button>
      <h2 className="mt-3 text-lg font-semibold">Details</h2>
      <label className="grid gap-1 text-sm">Activity tag
        <select className={field} value={details.activityTag ?? ""} onChange={event => update("activityTag", event.target.value || undefined)}>
          <option value="">Choose activity tag</option>
          {["Easy", "Long run", "Tempo", "Intervals", "Race", "Other"].map(tag => <option key={tag}>{tag}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">How hard was this workout?
        <select className={field} value={details.effort ?? ""} onChange={event => update("effort", event.target.value ? Number(event.target.value) : undefined)}>
          <option value="">Optional effort rating</option>
          {Array.from({ length: 10 }, (_, index) => index + 1).map(n => <option key={n} value={n}>{n} / 10</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Private notes
        <textarea className={field + " min-h-[92px] py-3"} maxLength={2000} placeholder="Notes for yourself" value={details.privateNotes ?? ""} onChange={event => update("privateNotes", event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">Gear
        <input className={field} maxLength={200} placeholder="e.g. Running shoes" value={details.gear ?? ""} onChange={event => update("gear", event.target.value)} />
      </label>
      <div className="mt-2 border-t border-[#3c3c3c] pt-3">
        <h2 className="font-semibold">Visibility</h2>
        <p className="run-muted mt-1 text-sm">Saved to your account. Share a summary manually from activity history.</p>
      </div>
      <details className="run-rule border-y py-3">
        <summary className="cursor-pointer text-sm font-semibold">Run summary and speed graph</summary>
        <div className="mt-3">{summary}</div>
      </details>
      {error && <p role="alert" className="text-sm text-[#ff9470]">{error}</p>}
      <button type="button" className="min-h-12 border border-[#ff9470] text-[#ff9470]" disabled={saving} onClick={() => setConfirm("discard")}>Discard activity</button>
      <button type="submit" disabled={saving} className="run-primary min-h-[58px] font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save activity"}</button>
    </form>
    {confirm && <div className="fixed inset-0 z-[1100] grid place-items-center bg-black/70 p-5">
      <div role="dialog" aria-modal="true" aria-label="Leave activity" className="w-full max-w-sm border border-[#555] bg-[#131414] p-5">
        <h2 className="text-lg font-semibold">{confirm === "discard" ? "Discard this activity?" : "Leave save screen?"}</h2>
        <p className="run-muted my-3 text-sm">Discarding removes this local run and its notes.</p>
        <div className="grid gap-2">
          {confirm === "leave" && <button type="button" className="run-primary min-h-11" onClick={onLeave}>Keep draft and leave</button>}
          <button type="button" className="run-secondary min-h-11" onClick={onDiscard}>Discard activity</button>
          <button type="button" className="min-h-11" onClick={() => setConfirm(null)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
