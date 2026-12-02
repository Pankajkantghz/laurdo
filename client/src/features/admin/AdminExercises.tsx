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
  return <section className="admin-card admin-exercise-library"><header className="admin-heading"><div><h2>Exercise catalogue</h2><p>Shared exercises appear in the exercise picker for all users.</p></div><div className="admin-exercise-actions"><Button type="button" variant="outline" disabled={loading} onClick={() => void load()}><RefreshCw size={15} />Refresh</Button><Button type="button" onClick={() => { setFormError(""); setOpen(true); }}><Plus size={15} />Add exercise</Button></div></header>
    <div className="admin-exercise-filters"><label>Search<input type="search" placeholder="Search exercises" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} /></label><label>Muscle group<select value={category} onChange={event => { setCategory(event.target.value); setPage(0); }}><option value="all">All groups</option>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></label></div>
    {error ? <p role="alert" className="admin-error">{error}</p> : loading ? <p role="status" className="admin-definition">Loading exercises…</p> : <><p className="admin-results" role="status">{filtered.length} of {exercises.length} shared exercises</p><div className="admin-exercise-list">{filtered.slice(currentPage * 20, currentPage * 20 + 20).map(item => <article key={item.id}><div><strong>{item.name}</strong>{item.description && <p>{item.description}</p>}</div><span>{categoryLabel(item.category)}</span></article>)}{!filtered.length && <p className="admin-definition">No exercises found. Try another search or add a shared exercise.</p>}</div>{pages > 1 && <div className="admin-exercise-pagination"><Button variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button><span>Page {currentPage + 1} of {pages}</span><Button variant="outline" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Next</Button></div>}</>}
    <Dialog open={open} onOpenChange={value => { if (!saving) setOpen(value); }} title="Add shared exercise" description="This exercise will be searchable by all users."><form className="admin-program-form" onSubmit={event => void save(event)}><Field label="Exercise name" value={name} onChange={event => setName(event.target.value)} required maxLength={120} /><label>Muscle group<select value={newCategory} onChange={event => setNewCategory(event.target.value)}>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></label><label>Description (optional)<textarea value={description} maxLength={500} onChange={event => setDescription(event.target.value)} /></label>{formError && <p className="admin-error" role="alert">{formError}</p>}<footer><Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Adding…" : "Add exercise"}</Button></footer></form></Dialog>
  </section>;
};
