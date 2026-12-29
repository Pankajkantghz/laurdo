import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { RunMap } from "./RunMap";
import type { RoutePoint, RunActivityDetails } from "./types";

export function clearRunDetailsDraft(key: string) {
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function RunSavePage({ points, draftKey, initialTitle, saving, error, onSave, onBack }: {
  points: RoutePoint[]; draftKey: string; initialTitle?: string;
  saving: boolean; error: string; onSave: (details: RunActivityDetails) => void;
  onBack: () => void;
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
        <button type="button" aria-label="Back to review" disabled={saving} onClick={onBack} className="run-map-control"><ArrowLeft size={18} /></button>
        <h1 className="text-2xl font-bold">Save run</h1>
      </header>
      <div className="relative isolate mb-4 h-[clamp(200px,34dvh,320px)] shrink-0 overflow-hidden border border-[#3c3c3c]">
        {points.length > 1 ? <RunMap points={points} position={null} history /> :
          <p className="run-muted grid h-full place-items-center text-sm">No GPS route available</p>}
      </div>
      <div className="grid gap-2">
        <label className="sr-only" htmlFor="run-title">Activity title</label>
        <input id="run-title" className={field} required maxLength={200} placeholder="Title your run" value={details.title} onChange={event => update("title", event.target.value)} />
        <label className="sr-only" htmlFor="run-description">Description</label>
        <textarea id="run-description" className={field + " min-h-[60px] resize-y py-3"} maxLength={2000} placeholder="+ Add note" value={details.description ?? ""} onChange={event => update("description", event.target.value)} />
      </div>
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
      <div className="mt-auto grid gap-2 pt-6">
        <p className="run-muted text-center text-xs">Saving requires an internet connection.</p>
        {error && <p role="alert" className="text-sm text-[#ff9470]">{error}</p>}
        <button type="submit" disabled={saving} className="run-primary min-h-[54px] font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save run"}</button>
      </div>
    </form>
  </section>;
}
