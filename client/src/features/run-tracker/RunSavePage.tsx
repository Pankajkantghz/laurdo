import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState, type FormEvent } from "react";
import { RunRoutePreview } from "./RunRoutePreview";
import type { RoutePoint, RunActivityDetails } from "./types";

export function clearRunDetailsDraft(key: string) {
  try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function RunSavePage({ activity = "run", points, draftKey, initialTitle, saving, error, onSave, onBack }: {
  activity?: string;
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
    return { title: initialTitle || activity[0].toUpperCase() + activity.slice(1), description: "" };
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
  const field = "min-h-[52px] w-full bg-surface px-3.5 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent";
  return <section className="run-theme fixed inset-0 z-50 overflow-y-auto" aria-label="Save activity">
    <form onSubmit={submit} className="mx-auto flex min-h-full w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
      <header className="mb-3 flex items-center gap-3">
        <BackButton onClick={onBack} label="Back to review" disabled={saving} />
        <h1 className="text-2xl font-bold">Save {activity}</h1>
      </header>
      <div className="mb-4">
        <RunRoutePreview points={points} />
      </div>
      <div className="grid gap-2">
        <label className="sr-only" htmlFor="run-title">Activity title</label>
        <input id="run-title" className={field} required maxLength={200} placeholder={`Title your ${activity}`} value={details.title} onChange={event => update("title", event.target.value)} />
        <label className="sr-only" htmlFor="run-description">Description</label>
        <textarea id="run-description" className={field + " min-h-[60px] resize-y py-3"} maxLength={2000} placeholder="+ Add note" value={details.description ?? ""} onChange={event => update("description", event.target.value)} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs">Activity tag
          <select className={field} value={details.activityTag ?? ""} onChange={e => update("activityTag", e.target.value || undefined)}>
            <option value="">None</option>
            {(activity === "run" ? ["Easy", "Long run", "Tempo", "Intervals", "Race", "Other"] : activity === "walk" ? ["Easy", "Brisk", "Long walk", "Other"] : ["Easy", "Intervals", "Race", "Other"]).map(tag => <option key={tag}>{tag}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs">Effort
          <select className={field} value={details.effort ?? ""} onChange={e => update("effort", e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Optional</option>
            {Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} / 10</option>)}
          </select>
        </label>
        <label className="col-span-2 grid gap-1 text-xs">Gear · Optional
          <input className={field} maxLength={200} placeholder="Add gear" value={details.gear ?? ""} onChange={e => update("gear", e.target.value || undefined)} />
        </label>
      </div>
      <div className="mt-auto grid gap-2 pt-6">
        <p className="run-muted text-center text-xs">Saving requires an internet connection.</p>
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <button type="submit" disabled={saving} className="run-primary min-h-[54px] font-semibold disabled:opacity-50">{saving ? "Saving…" : `Save ${activity}`}</button>
      </div>
    </form>
  </section>;
}
