import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

import licensed from "../../lib/licensed-exercise-media.json";
import photoPairs from "../../lib/exercise-photo-pairs.json";

type Credit = { name: string; creator: string; license: string; licenseUrl: string; sourceUrl: string; changes: string };

const credits = [...Object.values(licensed), ...Object.values(photoPairs)].reduce((items, item: Credit) => {
  const key = `${item.name}:${item.sourceUrl}`;
  const existing = items.get(key);
  if (existing) {
    if (!existing.changes.includes(item.changes)) existing.changes.push(item.changes);
  } else {
    items.set(key, { ...item, changes: [item.changes] });
  }
  return items;
}, new Map<string, Omit<Credit, "changes"> & { changes: string[] }>());

const entries = [...credits.values()].sort((a, b) => a.name.localeCompare(b.name));

export default function MediaCreditsPage() {
  return <main className="mx-auto grid w-full max-w-2xl gap-4 pb-8">
    <header className="flex items-center gap-2">
      <Link to="/profile" aria-label="Back to profile" className="grid size-11 shrink-0 place-items-center rounded-lg text-ink hover:bg-soft"><ArrowLeft size={20} aria-hidden="true" /></Link>
      <h1 className="text-xl font-semibold">Exercise media credits</h1>
    </header>
    <p className="text-sm leading-relaxed text-muted">Sources for exercise videos and photos used in Laurdo.</p>
    <div className="grid gap-2">
      {entries.map(entry => <article key={`${entry.name}:${entry.sourceUrl}`} className="rounded-xl border border-line bg-surface p-3.5">
        <h2 className="text-sm font-semibold">{entry.name}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">{entry.creator} · <a className="text-accent underline underline-offset-2" href={entry.licenseUrl} target="_blank" rel="noreferrer">{entry.license}</a></p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{entry.changes.join("; ")}</p>
        <a className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-accent hover:underline" href={entry.sourceUrl} target="_blank" rel="noreferrer">Original media<ExternalLink size={13} aria-hidden="true" /></a>
      </article>)}
    </div>
  </main>;
}
