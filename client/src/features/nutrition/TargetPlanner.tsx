import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";

type Goal = "cut" | "maintain" | "bulk";
type Activity = "sedentary" | "light" | "moderate" | "active" | "very_active";
type Input = {
  weightKg: number; heightCm: number; ageYears: number; sexAtBirth: "male" | "female";
  activityLevel: Activity; goalType: Goal; unitSystem: "metric" | "imperial";
  pregnantOrBreastfeeding: boolean; clinicalReview: boolean; bodyFatPercent?: number;
  goalRateKgPerWeek?: number; targetWeightKg?: number; deadline?: string; manualCalories?: number;
};
type Result = {
  bmr: number; tdee: number; dailyCalorieTarget: number; proteinG: number; carbsG: number; fatG: number; fiberG: number;
  warnings: string[]; confidence: "estimated" | "adapted"; confidenceScore: number;
  calculation: { bmrFormula: string; adjustmentKcal: number; effectiveRateKgPerWeek: number };
};
type Snapshot = { inputs: Input; details: Result; source: string; effectiveFrom: string };
type HistoryItem = { goalType: Goal; dailyCalorieTarget: number; source: string; effectiveFrom: string };
type Draft = {
  weight: string; height: string; age: string; sex: "" | "male" | "female"; activity: Activity;
  goal: Goal; units: "metric" | "imperial"; bodyFat: string; mode: "rate" | "deadline";
  rate: string; target: string; deadline: string; manual: string; confirmed: boolean;
};
const activityMap: Record<string, Activity> = { INACTIVE: "sedentary", LOW_ACTIVE: "light", ACTIVE: "moderate", VERY_ACTIVE: "active", EXTREMELY_ACTIVE: "very_active" };
const activities: { value: Activity; label: string }[] = [
  { value: "sedentary", label: "Sedentary" }, { value: "light", label: "Light" }, { value: "moderate", label: "Moderate" },
  { value: "active", label: "Active" }, { value: "very_active", label: "Very active" },
];
const display = (n: number) => String(Number(n.toFixed(2)));
const fmt = (n: number) => Math.round(n).toLocaleString();

export const TargetPlanner = ({ open, onClose, onSaved, onCustom, page = false }: { open: boolean; onClose: () => void; onSaved: () => void; onCustom: () => void; page?: boolean }) => {
  const { api, user } = useApi();
  const initial = (): Draft => ({
    weight: user?.weightKg == null ? "" : display(user.weightKg * (user.onboardingPreferences?.units.weight === "lb" ? 2.2046226218 : 1)),
    height: user?.heightCm == null ? "" : display(user.heightCm / (user.onboardingPreferences?.units.weight === "lb" ? 2.54 : 1)), age: user?.age?.toString() ?? "",
    sex: user?.nutritionSex === "MALE" ? "male" : user?.nutritionSex === "FEMALE" ? "female" : "",
    activity: activityMap[user?.activityLevel ?? ""] ?? "moderate",
    goal: user?.nutritionGoal === "LOSE" ? "cut" : user?.nutritionGoal === "GAIN" ? "bulk" : "maintain",
    units: user?.onboardingPreferences?.units.weight === "lb" ? "imperial" : "metric", bodyFat: "", mode: "rate", rate: "", target: "", deadline: "", manual: "", confirmed: false,
  });
  const [draft, setDraft] = useState<Draft>(initial);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [preview, setPreview] = useState<{ input: Input; result: Result } | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmLogs, setConfirmLogs] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true); setError(""); setPreview(null); setConfirmLogs(false); setSnapshot(null); setHistory([]); setHistoryError(false); setDraft(initial());
    api.request<{ data: HistoryItem[] }>("/targets/history").then(({ data }) => { if (active) setHistory(data); })
      .catch(() => { if (active) setHistoryError(true); });
    api.request<{ data: Snapshot | null }>("/targets/current").then(({ data }) => {
      if (!active || !data) return;
      setSnapshot(data);
      const i = data.inputs, imperial = i.unitSystem === "imperial";
      setDraft({ weight: display(i.weightKg * (imperial ? 2.2046226218 : 1)), height: display(i.heightCm / (imperial ? 2.54 : 1)),
        age: String(i.ageYears), sex: i.sexAtBirth, activity: i.activityLevel, goal: i.goalType, units: i.unitSystem,
        bodyFat: i.bodyFatPercent?.toString() ?? "", mode: i.deadline ? "deadline" : "rate",
        rate: i.goalRateKgPerWeek === undefined ? "" : display(Math.abs(i.goalRateKgPerWeek) * (imperial ? 2.2046226218 : 1)),
        target: i.targetWeightKg === undefined ? "" : display(i.targetWeightKg * (imperial ? 2.2046226218 : 1)),
        deadline: i.deadline ?? "", manual: i.manualCalories?.toString() ?? "", confirmed: false });
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load saved targets."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // The form is initialized each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, api, user?.id]);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft(current => ({ ...current, [key]: value })); setPreview(null); setError("");
  };
  const changeUnits = (units: Draft["units"]) => {
    if (units === draft.units) return;
    const toImperial = units === "imperial", mass = toImperial ? 2.2046226218 : 1 / 2.2046226218;
    const height = toImperial ? 1 / 2.54 : 2.54;
    const convert = (value: string, factor: number) => value ? display(Number(value) * factor) : "";
    setDraft(current => ({ ...current, units, weight: convert(current.weight, mass), target: convert(current.target, mass),
      rate: convert(current.rate, mass), height: convert(current.height, height) }));
    setPreview(null); setError("");
  };
  const buildInput = (): Input => {
    if (!draft.sex || !draft.confirmed) throw new Error("Confirm the adult safety information before calculating.");
    const imperial = draft.units === "imperial", mass = imperial ? 1 / 2.2046226218 : 1;
    const input: Input = {
      weightKg: Number(draft.weight) * mass, heightCm: Number(draft.height) * (imperial ? 2.54 : 1),
      ageYears: Number(draft.age), sexAtBirth: draft.sex, activityLevel: draft.activity, goalType: draft.goal,
      unitSystem: draft.units, pregnantOrBreastfeeding: false, clinicalReview: false,
    };
    if (draft.bodyFat) input.bodyFatPercent = Number(draft.bodyFat);
    if (draft.manual) input.manualCalories = Number(draft.manual);
    if (draft.goal !== "maintain") {
      if (draft.mode === "deadline") {
        if (!draft.target || !draft.deadline) throw new Error("Enter a target weight and deadline.");
        input.targetWeightKg = Number(draft.target) * mass; input.deadline = draft.deadline;
      } else if (draft.rate) input.goalRateKgPerWeek = Number(draft.rate) * mass * (draft.goal === "cut" ? -1 : 1);
    }
    return input;
  };
  const calculate = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(""); setPreview(null);
    try {
      const input = buildInput();
      const { data } = await api.request<{ data: Result }>("/targets/calculate", { method: "POST", body: JSON.stringify(input) });
      setPreview({ input, result: data });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not calculate targets."); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!preview) return;
    setBusy(true); setError("");
    try {
      await api.request("/targets", { method: "POST", body: JSON.stringify(preview.input) });
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save targets."); }
    finally { setBusy(false); }
  };
  const recalibrate = async () => {
    if (!confirmLogs) return;
    setBusy(true); setError("");
    try {
      const { data } = await api.request<{ data: Snapshot }>("/targets/recalibrate", { method: "POST", body: JSON.stringify({ days: 14, confirmComplete: true }) });
      setSnapshot(data); setPreview(null); setConfirmLogs(false); onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not recalibrate targets."); }
    finally { setBusy(false); }
  };
  const numberField = (label: string, key: "weight" | "height" | "age" | "bodyFat" | "rate" | "target" | "manual", required = false) =>
    <label className="grid gap-1 text-xs font-semibold">{label}
      <input type="number" step="any" min="0" required={required} value={draft[key]} onChange={e => update(key, e.target.value)}
        placeholder={key === "bodyFat" ? "e.g. 20" : key === "manual" ? "e.g. 2400" : undefined}
        className="planner-number-input min-h-11 min-w-0 rounded-xl border border-line bg-soft px-3 text-sm text-ink" />
    </label>;
  const content = loading ? <p role="status">Loading targets…</p> : <div className="grid gap-4">
      <button type="button" onClick={onCustom}
        className="flex min-h-11 items-center justify-between rounded-xl bg-soft px-3 text-left text-sm font-semibold">
        Custom targets <span aria-hidden="true">›</span>
      </button>
      <form onSubmit={calculate} className="grid gap-4">
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
        <label className="grid gap-1 text-xs font-semibold">Units
          <select value={draft.units} onChange={e => changeUnits(e.target.value as Draft["units"])} className="min-h-11 rounded-xl border border-line bg-soft px-3 text-sm">
            <option value="metric">Metric · kg / cm</option><option value="imperial">Imperial · lb / in</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          {numberField(`Weight (${draft.units === "metric" ? "kg" : "lb"})`, "weight", true)}
          {numberField(`Height (${draft.units === "metric" ? "cm" : "in"})`, "height", true)}
          {numberField("Age (years)", "age", true)}
          <label className="grid gap-1 text-xs font-semibold">Sex at birth
            <select required value={draft.sex} onChange={e => update("sex", e.target.value as Draft["sex"])} className="min-h-11 min-w-0 rounded-xl border border-line bg-soft px-2 text-sm">
              <option value="">Select</option><option value="female">Female</option><option value="male">Male</option>
            </select>
          </label>
        </div>
        <label className="grid gap-1 text-xs font-semibold">Activity level
          <select value={draft.activity} onChange={e => update("activity", e.target.value as Activity)} className="min-h-11 rounded-xl border border-line bg-soft px-3 text-sm">
            {activities.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <fieldset className="grid gap-2"><legend className="mb-2 text-xs font-semibold">Goal</legend>
          <div className="flex gap-2">{(["cut", "maintain", "bulk"] as const).map(goal => <button key={goal} type="button" aria-pressed={draft.goal === goal}
            onClick={() => update("goal", goal)} className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${draft.goal === goal ? "bg-action text-on-bright" : "bg-soft"}`}>
            {goal === "cut" ? "Lose" : goal === "bulk" ? "Gain" : "Maintain"}</button>)}</div>
        </fieldset>
        {draft.goal !== "maintain" && <>
          <label className="grid gap-1 text-xs font-semibold">Goal timing
            <select value={draft.mode} onChange={e => update("mode", e.target.value as Draft["mode"])} className="min-h-11 rounded-xl border border-line bg-soft px-3 text-sm">
              <option value="rate">Weekly pace</option><option value="deadline">Target and deadline</option>
            </select>
          </label>
          {draft.mode === "rate" ? numberField(`Weekly change (${draft.units === "metric" ? "kg" : "lb"}) · optional`, "rate") :
            <div className="grid grid-cols-2 gap-3">{numberField(`Target (${draft.units === "metric" ? "kg" : "lb"})`, "target", true)}
              <label className="grid gap-1 text-xs font-semibold">Deadline<input required type="date" min={todayKey()} value={draft.deadline}
                onChange={e => update("deadline", e.target.value)} className="min-h-11 min-w-0 rounded-xl border border-line bg-soft px-2 text-sm" /></label></div>}
        </>}
        <details className="rounded-xl bg-soft p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Optional settings</summary>
          <div className="mt-3 grid gap-3">{numberField("Body fat (%) · reliable measurement only", "bodyFat")}
            {numberField("Manual calories (kcal/day)", "manual")}</div>
        </details>
        <label className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <input required type="checkbox" checked={draft.confirmed} onChange={e => update("confirmed", e.target.checked)} className="mt-0.5 size-4 shrink-0" />
          I am at least 19, am not pregnant or breastfeeding, and do not need clinical guidance for nutrition targets.
        </label>
        <button disabled={busy} type="submit" className="min-h-12 rounded-full bg-action font-bold text-on-bright disabled:opacity-50">{busy ? "Working…" : "Preview targets"}</button>
        </fieldset>
      </form>
      {preview && <section className="grid gap-3 rounded-2xl bg-surface p-4">
        <h3 className="font-bold">Target preview</h3>
        <strong className="text-2xl text-action">{fmt(preview.result.dailyCalorieTarget)} kcal/day</strong>
        <div className="grid grid-cols-2 gap-2">
          {([["Protein", preview.result.proteinG, "bg-lavender"], ["Carbs", preview.result.carbsG, "bg-butter"],
            ["Fat", preview.result.fatG, "bg-blush"], ["Fibre", preview.result.fiberG, "bg-mint"]] as const).map(([label, value, color]) =>
            <div key={label} className={`rounded-xl p-3 text-sm text-on-bright ${color}`}>{label}<strong className="block text-lg">{fmt(value)} g</strong></div>)}
        </div>
        <p className="text-xs text-muted">{preview.result.calculation.bmrFormula} · Resting {fmt(preview.result.bmr)} kcal · Maintenance {fmt(preview.result.tdee)} kcal</p>
        <p className="text-xs text-muted">{preview.result.confidence === "adapted" ? "Adapted" : "Estimated"} · Data confidence {preview.result.confidenceScore}/100 (heuristic)</p>
        {preview.result.warnings.map(warning => <p key={warning} className="text-xs text-action">{warning}</p>)}
        <button type="button" disabled={busy} onClick={() => void save()} className="min-h-12 rounded-full bg-action font-bold text-on-bright">Save target</button>
      </section>}
      {snapshot && <details open={page || undefined} className="rounded-xl bg-soft p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Adaptive recalibration</summary>
        <div className="mt-3 grid gap-3">
          <p className="text-xs text-muted">Uses the last 14 complete days, with at least four weigh-ins in each week. Updates are limited to 150 kcal per week.</p>
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmLogs} onChange={e => setConfirmLogs(e.target.checked)} />
            I confirm all food was logged for the last 14 completed days.</label>
          <button type="button" disabled={!confirmLogs || busy} onClick={() => void recalibrate()}
            className="min-h-11 rounded-full bg-action text-sm font-bold text-on-bright disabled:opacity-40">Recalibrate and save</button>
        </div>
      </details>}
      {snapshot && <details open={page || undefined} className="rounded-xl bg-soft p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Target history</summary>
        {historyError ? <p className="mt-2 text-xs text-muted">Could not load target history.</p> :
          <div className="mt-2 grid gap-1">{history.map((item, index) => <div key={`${item.effectiveFrom}-${index}`}
            className="flex items-center justify-between gap-2 border-t border-line py-2 text-xs">
            <span>{new Date(item.effectiveFrom).toLocaleDateString()} · {item.goalType}</span>
            <strong>{fmt(item.dailyCalorieTarget)} kcal</strong>
          </div>)}</div>}
      </details>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>;
  if (page) return <section className="target-planner-page mx-auto grid w-full max-w-xl gap-4">
    <header className="flex items-center gap-3">
      <BackButton onClick={() => { if (!busy) onClose(); }} label="Back to Nutrition" />
      <h1 className="text-lg font-bold">Calorie &amp; macro planner</h1>
    </header>
    <p className="text-sm text-muted">Preview an adult estimate, then save a new target snapshot.</p>
    {content}
  </section>;
  return <Dialog open={open} onOpenChange={value => { if (!value && !busy) onClose(); }} title="Calorie & macro planner"
    description="Preview an adult estimate, then save a new target snapshot.">{content}</Dialog>;
};
