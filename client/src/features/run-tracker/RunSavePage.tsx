import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { clockText } from "./gps-utils";
import type { RunActivityDetails } from "./types";

export function clearRunDetailsDraft(key: string) {
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function RunSavePage({ distanceKm, seconds, draftKey, initialTitle, saving, error, onSave, onBack, onDiscard }: {
  distanceKm: number; seconds: number; draftKey: string; initialTitle?: string;
  saving: boolean; error: string; onSave: (details: RunActivityDetails) => void;
  onBack: () => void; onDiscard: () => void;
}) {
  const [details, setDetails] = useState<Pick<RunActivityDetails, "title" | "description">>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null") as RunActivityDetails | null;
      if (saved && typeof saved.title === "string") return { title: saved.title, description: saved.description ?? "" };
    } catch { /* Start with defaults when storage is unavailable. */ }
    return { title: initialTitle || "Run", description: "" };
  });
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(details)); } catch { /* The route draft remains independent. */ }
  }, [details, draftKey]);
  const update = <K extends keyof typeof details>(key: K, value: typeof details[K]) =>
    setDetails(current => ({ ...current, [key]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (details.title.trim() && !saving) onSave({ ...details, title: details.title.trim() });
  };
  const field = "min-h-[52px] w-full border border-[#4a4a4a] bg-transparent px-3.5 text-sm text-white placeholder:text-[#909090] focus:border-white focus:outline-none";
  return <section className="run-theme fixed inset-0 z-50 overflow-y-auto" aria-label="Save activity">
    <form onSubmit={submit} className="mx-auto grid w-full max-w-[480px] gap-3 px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Back to run summary" disabled={saving} onClick={onBack} className="run-map-control"><ArrowLeft size={18} /></button>
        <h1 className="text-2xl font-normal">Save activity</h1>
      </header>
      <label className="sr-only" htmlFor="run-title">Activity title</label>
      <input id="run-title" className={field} required maxLength={200} placeholder="Title your run" value={details.title} onChange={event => update("title", event.target.value)} />
      <label className="sr-only" htmlFor="run-description">Activity description</label>
      <textarea id="run-description" className={field + " min-h-[92px] py-3"} maxLength={2000} placeholder="How’d it go? Describe your activity." value={details.description ?? ""} onChange={event => update("description", event.target.value)} />
      <div className="run-muted text-sm">Run · {distanceKm.toFixed(2)} km · {clockText(seconds)}</div>
      {error && <p role="alert" className="text-sm text-[#ff9470]">{error}</p>}
      <button type="button" className="min-h-12 border border-[#ff9470] text-[#ff9470]" disabled={saving} onClick={() => setConfirm(true)}>Discard activity</button>
      <button type="submit" disabled={saving} className="run-primary min-h-[58px] font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save activity"}</button>
    </form>
    {confirm && <div className="fixed inset-0 z-[1100] grid place-items-center bg-black/70 p-5">
      <div role="dialog" aria-modal="true" aria-label="Leave activity" className="w-full max-w-sm border border-[#555] bg-[#131414] p-5">
        <h2 className="text-lg font-semibold">Discard this activity?</h2>
        <p className="run-muted my-3 text-sm">Discarding removes this local run and its notes.</p>
        <div className="grid gap-2">
          <button type="button" className="run-secondary min-h-11" onClick={onDiscard}>Discard activity</button>
          <button type="button" className="min-h-11" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
