import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Trash2, Pencil, RefreshCw, ShieldCheck, Copy } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { notify } from "../../lib/notifications";
import { Button } from "../../components/ui/button";
import { Field } from "../../components/common/Field";
import { BarChart } from "../../components/common/BarChart";
import { Dialog } from "../../components/ui/dialog";
import type { WorkoutProgram, ProgramDay } from "../workouts/workout-programs";
import "./admin.css";
import { AdminExercises } from "./AdminExercises";

type ProgramContent = Omit<WorkoutProgram, "id"> & { activityType: ActivityType };
type Row = { id: string; content: ProgramContent; published: boolean };
type Analytics = { totalUsers: number; totalVisits: number; dau: number; wau: number; mau: number; activeUsers: number; inactiveUsers: number; trackingSince: string | null; daily: { date: string; activeUsers: number; registrations: number }[] };
const exercise = () => ({ name: "", sets: "3", reps: "10", rest: 90 });
const day = (number = 1): ProgramDay => ({ day: number, title: "", exercises: [exercise()] });
const blank = (): ProgramContent => ({ title: "", activityType: "GYM", level: "Beginner", goal: "", description: "", schedule: "", rules: [], days: [day()] });
export default function AdminPage() {
  const { api } = useApi();
  const [access, setAccess] = useState<"loading" | "allowed" | "denied" | "error">("loading");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [programSearch, setProgramSearch] = useState("");
  const [programStatus, setProgramStatus] = useState("all");
  const [programActivity, setProgramActivity] = useState("all");
  const [programSort, setProgramSort] = useState("name");
  const visiblePrograms = useMemo(() => rows.filter(row => {
    const query = programSearch.trim().toLowerCase();
    return (!query || `${row.content.title} ${row.content.goal} ${row.content.description}`.toLowerCase().includes(query)) &&
      (programStatus === "all" || row.published === (programStatus === "published")) &&
      (programActivity === "all" || row.content.activityType === programActivity);
  }).sort((a, b) => programSort === "status" ? Number(b.published) - Number(a.published) || a.content.title.localeCompare(b.content.title) : a.content.title.localeCompare(b.content.title)), [rows, programSearch, programStatus, programActivity, programSort]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProgramContent>(blank);
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [chart, setChart] = useState("active");
  const [activityRange, setActivityRange] = useState("month");
  const [activityHistory, setActivityHistory] = useState<{ points: { date: string; activeUsers: number }[]; monthly: boolean } | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  useEffect(() => {
    if (access !== "allowed") return;
    let active = true; setHistoryLoading(true); setHistoryError("");
    api.request<{ data: { points: { date: string; activeUsers: number }[]; monthly: boolean } }>(`/admin/analytics/activity?range=${activityRange}`)
      .then(result => { if (active) setActivityHistory(result.data); })
      .catch(err => { if (active) setHistoryError(err instanceof Error ? err.message : "Could not load activity history"); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [api, access, activityRange, analytics]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const permission = await api.request<{ data: { isAdmin: boolean } }>("/admin/access");
      if (!permission.data.isAdmin) { setAccess("denied"); return; }
      setAccess("allowed");
      const [stats, programs] = await Promise.all([api.request<{ data: Analytics }>("/admin/analytics"), api.request<{ data: Row[] }>("/admin/programs")]);
      setAnalytics(stats.data); setRows(programs.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load admin panel"); setAccess(current => current === "loading" ? "error" : current); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  const updateDay = (index: number, value: Partial<ProgramDay>) => setDraft(current => ({ ...current, days: current.days.map((item, i) => i === index ? { ...item, ...value } : item) }));
  const openEditor = (row?: Row) => { setEditing(row?.id ?? null); setDraft(row ? structuredClone(row.content) : blank()); setPublished(row?.published ?? false); setFormError(""); setEditor(true); };
  const duplicateProgram = (row: Row) => { setEditing(null); setDraft({ ...structuredClone(row.content), title: `${row.content.title} (copy)`.slice(0, 200) }); setPublished(false); setFormError(""); setEditor(true); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError("");
    try {
      if (new Set(draft.days.map(item => item.day)).size !== draft.days.length) throw new Error("Choose a different weekday for each training day.");
      const content = { ...draft, rules: draft.rules.map(rule => rule.trim()).filter(Boolean), days: [...draft.days].sort((a, b) => a.day - b.day), schedule: Array.from({ length: 7 }, (_, index) => draft.days.find(item => item.day === index + 1)?.title || "Rest").join(" · ") };
      await api.request(editing ? `/admin/programs/${editing}` : "/admin/programs", { method: editing ? "PUT" : "POST", body: JSON.stringify({ content, published }) });
      setEditor(false); notify.success(published ? "Program published to the library." : "Program saved as a draft."); await load();
    } catch (err) { setFormError(err instanceof Error ? err.message : "Could not save program"); }
    finally { setSaving(false); }
  };
  if (access === "loading") return <p role="status">Loading admin panel…</p>;
  if (access === "denied") return <section className="admin-empty"><ShieldCheck /><h1>Administrator access required</h1><p>This account does not have access to the admin panel.</p></section>;
  if (access === "error") return <section className="admin-empty"><p role="alert">{error}</p><Button onClick={() => void load()}>Retry</Button></section>;
  return <div className="admin-page">
    <header className="admin-heading"><div><p className="eyebrow">ADMINISTRATION</p><h1>App overview</h1><p>Usage, registrations, and your program library.</p></div><Button variant="outline" disabled={loading} onClick={() => void load()}><RefreshCw size={16} />{loading ? "Refreshing…" : "Refresh"}</Button></header>
    {error && <p role="alert" className="admin-error">{error}</p>}
    <dl className="admin-metrics">{[{ label: "Daily active users", value: analytics?.dau, detail: "Today" }, { label: "Weekly active users", value: analytics?.wau, detail: "Last 7 days" }, { label: "Monthly active users", value: analytics?.mau, detail: "Last 30 days" }, { label: "Registered users", value: analytics?.totalUsers, detail: "All time" }, { label: "Total visits", value: analytics?.totalVisits, detail: "Browser sessions" }, { label: "Active users", value: analytics?.activeUsers, detail: "Active in the last 30 days" }, { label: "Inactive users", value: analytics?.inactiveUsers, detail: "No activity in the last 30 days" }].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value?.toLocaleString() ?? "—"}</dd><small>{item.detail}</small></div>)}</dl>
    <p className="admin-definition">Active users are unique signed-in users with a visible app session. A visit starts after 30 minutes of inactivity or in a new tab. All reporting dates use UTC. {analytics?.trackingSince ? `Visit and usage tracking began ${new Date(analytics.trackingSince).toLocaleDateString()}.` : "Usage tracking starts when the app receives its first visit."} Earlier usage cannot be reconstructed.</p>
    <section className="admin-card"><header className="admin-heading"><h2>{chart === "active" ? "Active users" : "Registrations · Last 30 days"}</h2><div className="admin-chart-tabs">{["active", "registrations"].map(value => <button key={value} type="button" aria-pressed={chart === value} onClick={() => setChart(value)}>{value === "active" ? "Active users" : "Registrations"}</button>)}</div></header>
      {chart === "active" ? <><div className="admin-chart-tabs admin-history-ranges" role="group" aria-label="Active users date range">{["week", "month", "year", "all"].map(value => <button key={value} type="button" aria-pressed={activityRange === value} onClick={() => setActivityRange(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div><p className="admin-definition">{activityHistory?.monthly ? "Unique active users per month" : "Unique active users per day"} · UTC</p>{historyLoading ? <p role="status" className="admin-definition">Loading activity…</p> : historyError ? <p role="alert" className="admin-error">{historyError}</p> : activityHistory && <BarChart key={activityRange} points={activityHistory.points.map(item => ({ date: activityHistory.monthly ? undefined : item.date, label: new Date(`${item.date}T12:00:00Z`).toLocaleDateString(undefined, activityHistory.monthly ? { month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" }), value: item.activeUsers }))} label="Active users by date" unit="users" />}</> : analytics && <BarChart points={analytics.daily.map(item => ({ date: item.date, label: new Date(`${item.date}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }), value: item.registrations }))} label="Daily registrations" unit="users" />}
    </section>
    <AdminExercises />
    <section className="admin-card admin-library"><header className="admin-heading"><div><h2>Programs</h2><p>Manage existing and custom plans. Published programs appear in their matching activity sections.</p></div><Button onClick={() => openEditor()}><Plus size={16} />Add program</Button></header>
      <div className="admin-program-filters"><label>Search<input type="search" placeholder="Search title, goal, or description" value={programSearch} onChange={event => setProgramSearch(event.target.value)} /></label><label>Status<select value={programStatus} onChange={event => setProgramStatus(event.target.value)}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option></select></label><label>Activity<select value={programActivity} onChange={event => setProgramActivity(event.target.value)}><option value="all">All activities</option>{activityTypes.map(activity => <option key={activity.id} value={activity.id}>{activity.label}</option>)}</select></label><label>Sort<select value={programSort} onChange={event => setProgramSort(event.target.value)}><option value="name">Name A–Z</option><option value="status">Published first</option></select></label></div>
      <p className="admin-results" role="status">{visiblePrograms.length} of {rows.length} {rows.length === 1 ? "program" : "programs"}</p>
      {!rows.length ? <p className="admin-definition">No custom programs yet. Add a program, prepare its training days, then publish it.</p> : !visiblePrograms.length ? <p className="admin-definition">No programs match these filters. Try a different search or filter.</p> : <div className="admin-programs">{visiblePrograms.map(row => <article key={row.id}><div><h3>{row.content.title}</h3><p>{activityLabel(row.content.activityType)} · {row.content.level} · {row.content.days.length} training days</p></div><span className="admin-status" data-published={row.published}>{row.published ? "Published" : "Draft"}</span><Button variant="outline" onClick={() => openEditor(row)}><Pencil size={15} />Edit</Button><button type="button" className="admin-duplicate" aria-label={`Duplicate ${row.content.title}`} title="Duplicate as draft" onClick={() => duplicateProgram(row)}><Copy size={17} /></button><button type="button" className="admin-delete" aria-label={`Delete ${row.content.title}`} onClick={() => setDeleting(row)}><Trash2 size={17} /></button></article>)}</div>}</section>
    <Dialog open={editor} onOpenChange={value => { if (!saving) setEditor(value); }} title={editing ? "Edit program" : "Add program"} description="Build a reusable training week. Save a draft or publish it to the program library.">
      <form className="admin-program-form" onSubmit={event => void save(event)}><Field label="Program title" value={draft.title} maxLength={200} required onChange={event => setDraft({ ...draft, title: event.target.value })} /><div className="admin-form-grid"><label>Activity<select value={draft.activityType} onChange={event => setDraft({ ...draft, activityType: event.target.value as ActivityType })}>{activityTypes.map(activity => <option key={activity.id} value={activity.id}>{activity.label}</option>)}</select></label><label>Level<select value={draft.level} onChange={event => setDraft({ ...draft, level: event.target.value })}>{["Beginner", "Intermediate", "Advanced"].map(value => <option key={value}>{value}</option>)}</select></label></div><Field label="Training goal" required maxLength={200} value={draft.goal} onChange={event => setDraft({ ...draft, goal: event.target.value })} /><label>Description<textarea required maxLength={1000} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label><label>Guidance (one point per line)<textarea maxLength={20000} value={draft.rules.join("\n")} onChange={event => setDraft({ ...draft, rules: event.target.value.split("\n") })} /></label>
      {draft.days.map((item, index) => <fieldset key={index}><legend>Training day {index + 1}</legend><div className="admin-day-heading"><label>Weekday<select value={item.day} onChange={event => updateDay(index, { day: Number(event.target.value) })}>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((label, i) => <option key={label} value={i + 1}>{label}</option>)}</select></label><Field label="Session title" required maxLength={200} value={item.title} onChange={event => updateDay(index, { title: event.target.value })} />{draft.days.length > 1 && <button type="button" className="admin-delete" aria-label={`Remove training day ${index + 1}`} onClick={() => setDraft({ ...draft, days: draft.days.filter((_, i) => i !== index) })}><Trash2 size={16} /></button>}</div><Field label="Session notes (optional)" maxLength={1000} value={item.note ?? ""} onChange={event => updateDay(index, { note: event.target.value })} />{item.exercises.map((movement, movementIndex) => <div className="admin-exercise" key={movementIndex}><Field label={draft.activityType === "GYM" ? "Exercise" : "Training block"} value={movement.name} required maxLength={200} onChange={event => updateDay(index, { exercises: item.exercises.map((value, i) => i === movementIndex ? { ...value, name: event.target.value } : value) })} /><div className="admin-exercise-values">{(["sets", "reps", "rest"] as const).map(key => <Field key={key} label={key === "rest" ? "Rest (sec)" : key === "reps" ? "Reps / amount" : "Sets"} value={movement[key]} required type={key === "rest" ? "number" : "text"} min={key === "rest" ? 0 : undefined} max={key === "rest" ? 3600 : undefined} pattern={key === "sets" ? "[1-9][0-9]*([–-][1-9][0-9]*)?" : undefined} onChange={event => updateDay(index, { exercises: item.exercises.map((value, i) => i === movementIndex ? { ...value, [key]: key === "rest" ? Number(event.target.value) : event.target.value } : value) })} />)}<label>Unit<select value={movement.unit ?? "reps"} onChange={event => updateDay(index, { exercises: item.exercises.map((value, i) => i === movementIndex ? { ...value, unit: event.target.value === "reps" ? undefined : event.target.value as "sec" | "m" | "rounds" } : value) })}><option value="reps">Reps</option><option value="sec">Seconds</option><option value="m">Metres</option><option value="rounds">Rounds</option></select></label>{item.exercises.length > 1 && <button type="button" className="admin-delete" aria-label={`Remove ${movement.name || "exercise"}`} onClick={() => updateDay(index, { exercises: item.exercises.filter((_, i) => i !== movementIndex) })}><Trash2 size={16} /></button>}</div><Field label="Exercise notes (optional)" value={movement.note ?? ""} maxLength={1000} onChange={event => updateDay(index, { exercises: item.exercises.map((value, i) => i === movementIndex ? { ...value, note: event.target.value } : value) })} /></div>)}<Button type="button" variant="outline" disabled={item.exercises.length >= 30} onClick={() => updateDay(index, { exercises: [...item.exercises, exercise()] })}><Plus size={15} />Add exercise / block</Button></fieldset>)}
      <Button type="button" variant="outline" disabled={draft.days.length >= 7} onClick={() => setDraft({ ...draft, days: [...draft.days, day([1, 2, 3, 4, 5, 6, 7].find(number => !draft.days.some(value => value.day === number)) ?? 1)] })}><Plus size={15} />Add training day</Button><label className="admin-publish"><input type="checkbox" checked={published} onChange={event => setPublished(event.target.checked)} />Publish to program library</label>{formError && <p role="alert" className="admin-error">{formError}</p>}<footer><Button type="button" variant="outline" disabled={saving} onClick={() => setEditor(false)}>Cancel</Button><Button disabled={saving} type="submit">{saving ? "Saving…" : published ? "Save and publish" : "Save draft"}</Button></footer></form>
    </Dialog>
    <Dialog open={Boolean(deleting)} onOpenChange={value => { if (!saving && !value) setDeleting(null); }} title="Delete program" description={`Remove ${deleting?.content.title ?? "this program"} from the library? Saved workouts are kept.`}><div className="admin-confirm"><Button variant="outline" disabled={saving} onClick={() => setDeleting(null)}>Cancel</Button><Button disabled={saving} onClick={() => { if (!deleting) return; setSaving(true); api.request(`/admin/programs/${deleting.id}`, { method: "DELETE" }).then(async () => { setDeleting(null); notify.success("Program deleted."); await load(); }).catch(err => setError(err.message)).finally(() => setSaving(false)); }}>Delete program</Button></div></Dialog>
  </div>;
}
