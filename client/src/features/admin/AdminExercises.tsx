import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { notify } from "../../lib/notifications";

const categories = ["CHEST", "SHOULDER", "BACK", "LEG", "BICEPS", "TRICEPS", "GLUTES", "ABS", "FOREARMS", "CARDIO", "FLEXIBILITY", "OTHER"];
type Exercise = { id: string; name: string; description: string | null; category: string };
const categoryLabel = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, char => char.toUpperCase());

export const AdminExercises = () => {
  const { api } = useApi();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [newCategory, setNewCategory] = useState("OTHER");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await api.request<{ data: Exercise[] }>("/exercises?scope=global"); setExercises(result.data); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load exercises"); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  const filtered = useMemo(() => exercises.filter(item => (category === "all" || item.category === category) && `${item.name} ${item.description ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())), [exercises, query, category]);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages - 1);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError("");
    try {
      await api.request("/admin/exercises", { method: "POST", body: JSON.stringify({ name: name.trim(), description: description.trim(), category: newCategory }) });
      setOpen(false); setName(""); setDescription(""); setNewCategory("OTHER"); setPage(0); setQuery(""); setCategory("all");
      notify.success("Shared exercise added to the catalogue."); await load();
    } catch (err) { setFormError(err instanceof Error ? err.message : "Could not add exercise"); }
    finally { setSaving(false); }
  };
  return <section className="min-w-0 rounded-xl border border-line bg-surface p-4 md:p-6"><header className="mb-6 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-medium">Exercise catalogue</h2><p className="mt-1.5 text-xs leading-relaxed text-muted">Shared exercises appear in the exercise picker for all users.</p></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={loading} onClick={() => void load()}><RefreshCw size={15} />Refresh</Button><Button type="button" onClick={() => { setFormError(""); setOpen(true); }}><Plus size={15} />Add exercise</Button></div></header>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(140px,1fr)]">{["Search", "Muscle group"].map((label, index) => <label className="grid gap-2 text-[11px] text-muted" key={label}>{label}{index === 0 ? <input className="min-h-10.5 w-full min-w-0 rounded-lg border border-line bg-paper px-3 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss" type="search" placeholder="Search exercises" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} /> : <select className="min-h-10.5 w-full min-w-0 rounded-lg border border-line bg-paper px-3 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss" value={category} onChange={event => { setCategory(event.target.value); setPage(0); }}><option value="all">All groups</option>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select>}</label>)}</div>
    {error ? <p role="alert" className="text-xs text-red-400">{error}</p> : loading ? <p role="status" className="text-[11px] leading-relaxed text-muted">Loading exercises…</p> : <><p className="my-4 text-[11px] text-muted" role="status">{filtered.length} of {exercises.length} shared exercises</p><div>{filtered.slice(currentPage * 20, currentPage * 20 + 20).map(item => <article className="flex items-start justify-between gap-4 border-t border-line py-3.5" key={item.id}><div className="min-w-0"><strong className="wrap-break-word text-[13px]">{item.name}</strong>{item.description && <p className="mt-1 text-[11px] leading-snug text-muted">{item.description}</p>}</div><span className="shrink-0 text-[11px] text-muted">{categoryLabel(item.category)}</span></article>)}{!filtered.length && <p className="text-[11px] leading-relaxed text-muted">No exercises found. Try another search or add a shared exercise.</p>}</div>{pages > 1 && <div className="mt-4 flex items-center justify-end gap-3"><Button variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button><span className="text-xs text-muted">Page {currentPage + 1} of {pages}</span><Button variant="outline" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Next</Button></div>}</>}
    <Dialog open={open} onOpenChange={value => { if (!saving) setOpen(value); }} title="Add shared exercise" description="This exercise will be searchable by all users."><form className="grid gap-5" onSubmit={event => void save(event)}><Field label="Exercise name" value={name} onChange={event => setName(event.target.value)} required maxLength={120} /><label className="grid gap-2 text-xs text-muted">Muscle group<select className="w-full min-w-0 rounded-md border border-line bg-surface p-2.5 text-ink" value={newCategory} onChange={event => setNewCategory(event.target.value)}>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></label><label className="grid gap-2 text-xs text-muted">Description (optional)<textarea className="min-h-22.5 w-full min-w-0 resize-none overflow-y-hidden [field-sizing:content] rounded-md border border-line bg-surface p-2.5 text-ink" value={description} maxLength={500} onChange={event => setDescription(event.target.value)} /></label>{formError && <p className="text-xs text-red-400" role="alert">{formError}</p>}<footer className="flex justify-end gap-2.5"><Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Adding…" : "Add exercise"}</Button></footer></form></Dialog>
  </section>;
};
