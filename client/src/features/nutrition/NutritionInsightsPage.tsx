import { NutritionHabitTracker } from "./NutritionHabitTracker";
import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState } from "react";
import { returnFrom } from "../../lib/routes";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useReportDate } from "../../lib/date-context";
import { todayKey } from "../../lib/api";
import { DailyNutritionHistory, type NutritionHistorySelection } from "./DailyNutritionHistory";
import { nutritionStatementLink } from "./nutrition-statement-range";
import type { NutritionStatement } from "./nutrition-statement-data";
import { WeightInsightsChart } from "./WeightInsightsChart";
import { nutrientLabels, type Food } from "./FoodSearch";
import type { Nutrition } from "./NutritionSection";
import type { NutritionSuggestion } from "./nutrition-estimates";
import { Dialog } from "../../components/ui/dialog";
import { FoodDetailEntry } from "./FoodDetailRoute";
import { notify } from "../../lib/notifications";
import { formatProgressPercent, macroProgressColor, progressRange, progressRanges } from "./progress-colors";
import { additionalAdultTargets, adultMicroTargets, micronutrientKeys, priorityMicronutrientKeys, type MicroKey, type MicroTarget } from "./micronutrient-targets";

const emptyEntries: Nutrition[] = [];
const macros = [
  { key: "protein", label: "Protein", color: "bg-lavender" },
  { key: "fat", label: "Fat", color: "bg-blush" },
  { key: "carbs", label: "Carbs", color: "bg-butter" },
  { key: "fibre", label: "Fibre", color: "bg-mint" },
] as const;
type Macro = typeof macros[number]["key"];
type Nutrient = Macro | "calories";
type Meal = { id: string; name: string; category: string; calories: number; protein: number; carbs: number; fat: number; fibre: number;
  serving: { label: string; quantity: number } | null; missingNutrients: string[] | null; micronutrients: Record<string, number | null> | null };
type Summary = { date: string; totals: Record<Nutrient, number>; meals: Meal[]; missingNutrients: string[]; nutrients: Record<string, { value: number | null; partial: boolean; unit: string }> };
type Goals = Partial<Record<Nutrient, number>>;
const defaultChartOrder = ["weight", "calories", "protein", "carbs", "fat"] as const;
type ChartKey = typeof defaultChartOrder[number];
const chartLabels: Record<ChartKey, string> = { calories: "Calories", carbs: "Carbs", fat: "Fat", protein: "Protein", weight: "Weight" };
const readChartOrder = (key: string): ChartKey[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(stored)) {
      const valid = stored.filter((item): item is ChartKey => defaultChartOrder.includes(item as ChartKey));
      return [...new Set([...valid, ...defaultChartOrder])];
    }
  } catch { /* Use the default order when storage is unavailable. */ }
  return [...defaultChartOrder];
};
const micros = micronutrientKeys;
const shares: Record<string, number> = { Breakfast: 0.25, Lunch: 0.35, Dinner: 0.3, Snacks: 0.1 };
const recommendations: Record<Macro, string[]> = {
  protein: ["Chicken breast", "Eggs", "Paneer", "Tofu"], fat: ["Almonds", "Walnuts", "Olive oil"],
  carbs: ["Oats", "Rice", "Sweet potato"], fibre: ["Kidney beans", "Guava", "Oats"],
};
const dateShift = (date: string, days: number) => { const value = new Date(`${date}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };
const formatted = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const lookup = (key: string) => nutrientLabels.find(item => item.key === key);

function SuggestedFoodRow({ name, nutrient, date, categories, preferredCategory, onAdded }: {
  name: string; nutrient: Macro; date: string; categories: string[]; preferredCategory: string; onAdded: () => void;
}) {
  const { api } = useApi();
  const [open, setOpen] = useState(false);
  const [food, setFood] = useState<Food | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [attempt, setAttempt] = useState(0);
  const [logOpen, setLogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setStatus("loading");
    api.request<{ data: { foods: Food[] } }>(`/foods?q=${encodeURIComponent(name)}&limit=10`)
      .then(({ data }) => { if (active) {
        const match = data.foods[0] ?? null;
        setFood(match); setStatus("ready");
      } })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [api, name, open, attempt]);
  const value = food?.nutrients[nutrient];
  return <div className="bg-surface px-3.5">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm text-ink">
      {name}<span className="grid size-8 shrink-0 place-items-center text-ink" aria-hidden="true">{open ? <Minus size={18} /> : <Plus size={18} />}</span>
    </button>
    {open && <div className="border-t border-line py-1.5 text-xs text-muted" aria-live="polite">
      {status === "loading" || status === "idle" ? "Loading food data…" : status === "error" ?
        <button type="button" className="text-accent underline" onClick={() => setAttempt(n => n + 1)}>Retry food lookup</button> :
        !food ? "No matching food data available." : <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <strong className="block break-words text-ink">{food.name}</strong>
            {value == null ? "Nutrient data unavailable" : `${formatted(value)} g ${nutrient} · ${food.basisUnit === "g" ? "per 100 g" : food.basisUnit === "ml" ? "per 100 ml" : "reference amount"}`}
          </div>
          <button type="button" aria-label={`Add ${name} to meal`} onClick={() => { setLogOpen(true); }} className="min-h-9 shrink-0 bg-action px-3 text-xs font-semibold text-on-bright">Add</button>
        </div>}
    </div>}
    {food && <>
      {logOpen && <FoodDetailEntry food={food} category={preferredCategory !== "All" ? preferredCategory : categories[0] ?? "Breakfast"} categories={categories.length ? categories : ["Breakfast", "Lunch", "Dinner", "Snacks"]}
          onBack={() => { if (!saving) setLogOpen(false); }}
          onAdd={async (selected, category, servingId, quantity, requestId) => {
            setSaving(true);
            try {
              await api.request("/meals/add-food", { method: "POST", body: JSON.stringify({ foodId: selected.id, category, date, servingId, quantity, requestId }) });
              setLogOpen(false); notify.success("Food added to your meal."); onAdded();
            } catch (err) { throw err; }
            finally { setSaving(false); }
          }} />}
    </>}
  </div>;
}

type ChartDay = { date: string; value: number; partial: boolean };
const SevenDayChart = ({ label, unit, days, goal, filter, onOpenDay }: {
  label: string; unit: string; days: ChartDay[]; goal: number | null; filter: string; onOpenDay: (date: string) => void;
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const max = Math.max(1, goal ?? 0, ...days.map(day => day.value)) * 1.15;
  const selectedDay = days.find(day => day.date === selected);
  return <section className="grid gap-3 rounded-[22px] bg-surface p-4">
    <h2 className="font-bold">{label === "Calories" ? "Last 7 days" : `${label} · Last 7 days`}</h2>
    <p className="text-xs text-muted">{formatted(days.reduce((sum, day) => sum + day.value, 0))} {unit} total{days.some(day => day.partial) ? " · partial" : ""}</p>
    <div className="relative" role="group" aria-label={`${label} over the last seven days for ${filter}`}>
      <div className="grid h-36 grid-cols-7 gap-1">
        {days.map(day => <button key={day.date} type="button" aria-pressed={selected === day.date}
          aria-label={`${day.date}: ${formatted(day.value)} ${unit}${day.partial ? ", partial" : ""}`}
          onClick={() => setSelected(day.date)} className="flex min-w-0 flex-col items-center gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-action">
          <span className="flex w-full flex-1 items-end justify-center">
            <span className={`relative w-full max-w-6 rounded-t-full ${selected === day.date ? "bg-action" : "bg-action/85"}`}
              style={{ height: day.value ? `${day.value / max * 100}%` : "2px" }}>
              {day.value > 0 && <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] text-muted">{Math.round(day.value).toLocaleString()}</span>}
            </span>
          </span>
          <span className="h-5 text-[10px] leading-5">{new Date(`${day.date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" })}</span>
        </button>)}
      </div>
      {goal !== null && <div className="pointer-events-none absolute right-0 left-0 border-t-2 border-dashed border-mint" style={{ bottom: `calc(24px + (100% - 24px) * ${goal / max})` }}>
        <span className="absolute top-0 left-0 rounded-sm bg-surface pr-1 text-[10px] font-semibold text-mint">Goal {Math.round(goal).toLocaleString()}{unit === "g" ? " g" : ""}</span>
      </div>}
    </div>
    {selectedDay && <div className="grid gap-2 rounded-xl bg-canvas p-3" aria-live="polite">
      <div className="flex justify-between gap-2 text-sm"><strong>{selectedDay.date}</strong>
        <strong className="text-action">{formatted(selectedDay.value)} {unit}{selectedDay.partial ? " · partial" : ""}</strong></div>
      <button type="button" onClick={() => onOpenDay(selectedDay.date)} className="min-h-10 text-left text-xs font-semibold text-action underline">Open daily log</button>
    </div>}
  </section>;
};

export const NutritionInsightsPage = () => {
  const { api, user } = useApi();
  const [date, setDate] = useReportDate();
  const navigate = useNavigate();
  const [data, setData] = useState<Summary[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [goals, setGoals] = useState<Goals>({});
  const [categories, setCategories] = useState<string[]>(["Breakfast", "Lunch", "Dinner", "Snacks"]);
  const [mealFilter, setMealFilter] = useState("All");
  const { view = "insights" } = useParams();
  const location = useLocation();
  const setView = (next: "insights" | "macros" | "micros") => {
    const base = "/insights/nutrition";
    if (next === "insights") returnFrom(navigate, location.state?.returnTo, base);
    else navigate(`${base}/${next}`, { state: { returnTo: base } });
  };
  const [macro, setMacro] = useState<Macro>("protein");
  const [micro, setMicro] = useState<string>("calcium");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyVisited, setHistoryVisited] = useState(false);
  const [exportSelection, setExportSelection] = useState<NutritionHistorySelection>({ range: "1M", endDate: date });
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMonth, setReportMonth] = useState(date.slice(0, 7));
  const [monthStatement, setMonthStatement] = useState<NutritionStatement | null>(null);
  const [monthError, setMonthError] = useState("");
  const monthEnd = (() => {
    const [year, month] = reportMonth.split("-").map(Number);
    if (!year || !month || month > 12) return "";
    return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  })();
  const reportEnd = monthEnd > todayKey() ? todayKey() : monthEnd;
  useEffect(() => {
    if (!reportOpen || !reportEnd) return;
    const controller = new AbortController();
    setMonthStatement(null); setMonthError("");
    api.request<{ data: NutritionStatement }>(`/reports/nutrition/statement?from=${reportMonth}-01&to=${reportEnd}`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setMonthStatement(data); })
      .catch(err => { if (!controller.signal.aborted) setMonthError(err instanceof Error ? err.message : "Could not load monthly report."); });
    return () => controller.abort();
  }, [api, reportOpen, reportMonth, reportEnd]);
  useEffect(() => { setExportSelection(current => ({ ...current, endDate: date })); }, [date]);
  const [moreNutrientsOpen, setMoreNutrientsOpen] = useState(false);
  const [microsOpen, setMicrosOpen] = useState(false);
  const [allMicrosOpen, setAllMicrosOpen] = useState(false);
  const [detailMicro, setDetailMicro] = useState<MicroKey | null>(null);
  const orderStorageKey = `laurdo.insight-chart-order.${user?.id ?? "guest"}`;
  const [chartOrder, setChartOrder] = useState<ChartKey[]>(() => readChartOrder(orderStorageKey));
  const [orderDraft, setOrderDraft] = useState<ChartKey[]>(chartOrder);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderError, setOrderError] = useState("");
  useEffect(() => { setChartOrder(readChartOrder(orderStorageKey)); }, [orderStorageKey]);

  useEffect(() => {
    let active = true; setLoading(true); setError("");
    const days = Array.from({ length: 7 }, (_, index) => dateShift(date, index - 6));
    const custom = (() => { try { const value = localStorage.getItem(`laurdo.nutrition-goals.${user?.id ?? "guest"}`); return value === null ? null : JSON.parse(value) as Goals; } catch { return null; } })();
    Promise.all([
      Promise.all(days.map(day => api.request<{ data: Summary }>(`/meals/daily-summary?date=${day}`).then(result => result.data))),
      api.request<{ data: string[] }>("/meals/categories").then(result => result.data).catch(() => ["Breakfast", "Lunch", "Dinner", "Snacks"]),
      custom ? Promise.resolve(custom) : api.request<{ data: NutritionSuggestion }>("/auth/me/nutrition-suggestion").then(result => result.data.suggested ?? {}).catch(() => ({})),
    ]).then(([summaries, names, targets]) => { if (active) { setData(summaries); setCategories(names); setGoals(targets); } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load nutrition insights."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, date, user?.id, refresh]);

  const references: Partial<Record<MicroKey, MicroTarget>> = {
    ...additionalAdultTargets(user?.age, user?.nutritionSex),
    ...adultMicroTargets(user?.age, user?.nutritionSex),
  };
  const microTarget = (key: MicroKey) => references[key];

  const today = data.at(-1);
  const meals = today?.meals.filter(item => mealFilter === "All" || item.category === mealFilter) ?? [];
  const amountFor = (item: Meal, key: string): number | null => {
    if (["calories", "protein", "carbs", "fat", "fibre"].includes(key)) return item[key as Nutrient];
    return item.micronutrients?.[key] ?? null;
  };
  const aggregate = (key: string) => {
    if (mealFilter === "All" && today && ["calories", "protein", "carbs", "fat", "fibre"].includes(key)) {
      return { value: today.totals[key as Nutrient], partial: today.missingNutrients.includes(key) };
    }
    if (mealFilter === "All" && today?.nutrients[key]) return today.nutrients[key];
    if (!meals.length && ["calories", "protein", "carbs", "fat", "fibre"].includes(key)) return { value: 0, partial: false };
    const known = meals.map(item => amountFor(item, key)).filter((value): value is number => value !== null);
    return { value: known.length ? known.reduce((sum, value) => sum + value, 0) : null, partial: known.length < meals.length || meals.some(item => item.missingNutrients?.includes(key)) };
  };
  const target = (key: Nutrient) => {
    const goal = goals[key];
    if (typeof goal !== "number" || !Number.isFinite(goal) || goal <= 0) return null;
    return mealFilter === "All" ? goal : shares[mealFilter] ? goal * shares[mealFilter] : null;
  };
  const filters = ["All", ...categories];
  const calorie = aggregate("calories");
  const calorieGoal = target("calories");
  const caloriePercent = calorie.value !== null && calorieGoal ? calorie.value / calorieGoal * 100 : null;
  const chartDays = (key: Nutrient): ChartDay[] => data.map(day => {
    const filtered = day.meals.filter(item => item.category === mealFilter);
    const value = mealFilter === "All" ? day.totals[key] : filtered.reduce((sum, item) => sum + item[key], 0);
    const partial = mealFilter === "All" ? day.missingNutrients.includes(key) : filtered.some(item => item.missingNutrients?.includes(key));
    return { date: day.date, value, partial };
  });
  const macroItem = macros.find(item => item.key === macro)!;
  const selectedKey = view === "micros" ? micro : macro;
  const selectedLabel = view === "micros" ? lookup(micro)?.label ?? micro : macroItem.label;
  const selectedUnit = view === "micros" ? lookup(micro)?.unit ?? "" : "g";
  const selectedValue = aggregate(selectedKey);
  const selectedMicroTarget = microTarget(micro as MicroKey);
  const selectedTarget = view === "macros" ? target(macro) : selectedMicroTarget?.value ?? null;
  const contributors = meals.map(item => ({ item, value: amountFor(item, selectedKey) })).filter(row => row.value !== null).sort((a, b) => b.value! - a.value!);
  const renderMicro = (key: MicroKey) => {
    const field = lookup(key)!, total = aggregate(key), reference = microTarget(key);
    const percent = total.value !== null && reference ? total.value / reference.value * 100 : null;
    const label = key === "vitaminD" ? "Vitamin D (total)" : field.label;
    const open = detailMicro === key;
    return <div key={key} className="border-t border-line">
      <button type="button" aria-expanded={open} aria-label={`${label} details`} onClick={() => setDetailMicro(open ? null : key)}
        className="flex min-h-9 w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 text-left text-[12px] leading-4 hover:text-action">
        <span>{label}</span>
        <span className="text-right text-muted"><strong className="text-ink">{total.value === null ? "N/A" : `${formatted(total.value)} ${field.unit}`}
          {total.partial && <span aria-label="Partial data">*</span>}</strong>
          {reference && ` / ${formatted(reference.value)} ${field.unit}`}</span>
      </button>
      {open && <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-muted">
        <span>{reference ? reference.label : key === "cholesterol" ? "No RDA" : "No target"}{percent !== null && ` · ${formatProgressPercent(percent)}%`}</span>
        <button type="button" onClick={() => { setMicro(key); setView("micros"); }} className="min-h-8 font-semibold text-action">View contributors</button>
      </div>}
    </div>;
  };
  const targetsMet = (keys: readonly MicroKey[]) => {
    const tracked = keys.filter(key => { const ref = microTarget(key); return ref && ref.label !== "Limit"; });
    const met = tracked.filter(key => { const total = aggregate(key), ref = microTarget(key)!; return total.value !== null && !total.partial && total.value >= ref.value; }).length;
    return tracked.length ? `${met} of ${tracked.length} targets met` : "No reference targets";
  };
  const title = view === "insights" ? "Insights" : "Contributors";
  return <div className="nutrition-insights-page mx-auto grid w-full max-w-[650px] grid-cols-[minmax(0,1fr)] content-start gap-3 text-ink">
    <header className="flex items-center gap-3">{view === "insights" ? <BackButton to="/nutrition" /> : <BackButton onClick={() => setView("insights")} label="Back to insights" />}<h1 className="text-xl font-bold">{title}</h1></header>
    <div className="nutrition-insights-filters flex gap-1 overflow-x-auto" role="group" aria-label="Meal filter">{filters.map(name => <button key={name} type="button" aria-pressed={mealFilter === name} onClick={() => setMealFilter(name)} className={`min-h-11 flex-1 px-2 text-xs font-semibold ${mealFilter === name ? "bg-action text-on-bright" : "bg-surface text-ink"}`}>{name}</button>)}</div>
    {loading && <p role="status" className="text-sm text-muted">Loading insights…</p>}{error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    {!loading && !error && today && (view === "insights" ? <>
      <section className="grid gap-2 bg-action p-3.5 text-on-bright">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Calorie budget</h2>
          {caloriePercent !== null && <strong className="text-sm">{Math.round(caloriePercent)}%</strong>}
        </div>
        <div>
          <strong className="text-[clamp(30px,9vw,44px)] leading-none font-bold tracking-tight tabular-nums">{calorie.value === null ? "N/A" : Math.round(calorie.value).toLocaleString()}</strong>
          <span className="ml-1 text-sm font-semibold">kcal eaten{calorie.partial ? " · partial" : ""}</span>
        </div>
        {calorieGoal && <div className="grid gap-1.5">
          <div className="h-1.5 overflow-hidden bg-black/25" role="progressbar" aria-label="Calorie budget"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={caloriePercent === null ? undefined : Math.min(100, Math.max(0, Math.round(caloriePercent)))}>
            <div className="h-full bg-white" style={{ width: `${Math.min(100, Math.max(0, caloriePercent ?? 0))}%` }} />
          </div>
          <p className="text-xs font-medium">of {Math.round(calorieGoal).toLocaleString()} kcal target</p>
        </div>}
        {mealFilter !== "All" && calorieGoal && <p className="text-[11px]">Estimated {Math.round(shares[mealFilter] * 100)}% share of your daily target</p>}
      </section>
      <section className="grid gap-3 bg-surface p-3.5">
        <h2 className="font-bold">Macros</h2>
        <div className="grid gap-3.5">
          {macros.map(item => {
            const total = aggregate(item.key), goal = target(item.key);
            const percent = total.value !== null && goal ? total.value / goal * 100 : null;
            const range = percent === null ? null : progressRange(percent);
            const rangeLabel = progressRanges.find(option => option.key === range)?.label;
            return <div key={item.key} className="grid gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[12px]">
                <strong className="text-[13px]">{item.label}</strong>
                <span className="text-muted">
                  <strong className="text-ink">{total.value === null ? "N/A" : `${formatted(total.value)} g`}{total.partial && <span aria-label="Partial data">*</span>}</strong>
                  {goal && ` / ${formatted(goal)} g`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden bg-black/25" role={percent === null ? undefined : "progressbar"}
                aria-label={`${item.label} progress`} aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={percent === null ? undefined : Math.min(100, Math.max(0, Math.round(percent)))}
                aria-valuetext={percent === null ? "No target available" : `${formatProgressPercent(percent)}% of target${total.partial ? ", partial data" : `, ${rangeLabel}`}`}
                data-progress-range={total.partial ? "partial" : range ?? undefined}>
                {percent !== null && <div className="h-full" style={{
                  width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: macroProgressColor(percent),
                }} />}
              </div>
            </div>;
          })}
        </div>
        {macros.some(item => aggregate(item.key).partial) &&
          <p className="text-[11px] text-muted">* Partial data</p>}
        <button type="button" onClick={() => setView("macros")} className="flex min-h-11 items-center justify-center gap-2 bg-soft px-4 text-xs font-semibold">View contributors <ArrowRight size={15} /></button>
      </section>
      <section className="grid gap-2 rounded-[22px] bg-surface p-4">
        <h2>
          <button type="button" aria-expanded={moreNutrientsOpen} onClick={() => setMoreNutrientsOpen(open => !open)}
            className="flex min-h-9 w-full items-center justify-between gap-3 text-left font-bold">
            Added sugar &amp; saturated fat
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-on-bright" aria-hidden="true">
              {moreNutrientsOpen ? <Minus size={17} /> : <Plus size={17} />}
            </span>
          </button>
        </h2>
        {moreNutrientsOpen && <div className="grid gap-2">
          {(["addedSugar", "saturatedFat"] as const).map(key => {
            const total = aggregate(key), field = lookup(key)!;
            return <div key={key} className="flex min-h-9 items-center justify-between gap-3 border-t border-line text-[12px]">
              <span>{field.label}</span>
              <strong>{total.value === null ? "N/A" : `${formatted(total.value)} g`}{total.partial && <span aria-label="Partial data">*</span>}</strong>
            </div>;
          })}
          {["addedSugar", "saturatedFat"].some(key => aggregate(key).partial) && <p className="text-[11px] text-muted">* Partial data</p>}
        </div>}
      </section>
      {([
        { title: "Key vitamins & minerals", open: microsOpen, toggle: () => setMicrosOpen(open => !open), keys: priorityMicronutrientKeys },
        { title: "Full micronutrient breakdown", open: allMicrosOpen, toggle: () => setAllMicrosOpen(open => !open), keys: micros },
      ] as const).map(group => <section key={group.title} className="grid gap-2 rounded-[22px] bg-surface p-4">
        <h2><button type="button" aria-expanded={group.open} onClick={group.toggle}
          className="flex min-h-9 w-full items-center justify-between gap-3 text-left font-bold">
          <span><span className="block">{group.title}</span>
            <span className="mt-0.5 block text-[11px] font-normal text-muted">{targetsMet(group.keys)}</span>
          </span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-on-bright" aria-hidden="true">
            {group.open ? <Minus size={17} /> : <Plus size={17} />}
          </span>
        </button></h2>
        {group.open && <div className="grid gap-2">
          {group.keys.map(renderMicro)}
          <p className="text-[11px] text-muted">* Partial data · N/A unavailable</p>
          {Object.keys(references).length ? <details className="text-[11px] text-muted">
            <summary className="cursor-pointer underline">Reference sources</summary>
            <p className="mt-1 leading-relaxed">Adult references vary by age and sex and exclude pregnancy and lactation. Folate is total µg, which may differ from DFE.</p>
            <p className="mt-1"><a href="https://www.fssai.gov.in/upload/advisories/2021/08/6109077a384adDirection_RDA_02_08_2021.pdf" target="_blank" rel="noreferrer" className="underline">ICMR/FSSAI</a> · <a href="https://ods.od.nih.gov/factsheets/VitaminA-HealthProfessional/" target="_blank" rel="noreferrer" className="underline">NIH vitamin A</a> · <a href="https://www.nationalacademies.org/read/13050/chapter/24" target="_blank" rel="noreferrer" className="underline">US tables</a></p>
          </details> : <p className="text-[11px] text-muted">Add age and nutrition sex in <Link to="/profile" className="underline">Profile</Link> for reference values.</p>}
          <button type="button" onClick={() => setView("micros")} className="flex min-h-11 items-center justify-between rounded-full bg-list-row px-4 text-xs font-semibold text-on-bright">View contributors <ArrowRight size={15} /></button>
        </div>}
      </section>)}
      <div className="mt-2 flex items-center justify-between gap-2">
        <h2 className="font-bold">History graphs</h2>
        <button type="button" onClick={() => { setOrderDraft([...chartOrder]); setOrderError(""); setOrderOpen(true); }}
          className="flex min-h-10 items-center gap-2 rounded-full border border-line px-3 text-xs font-semibold text-muted hover:bg-surface">
          <SlidersHorizontal size={15} /> Arrange graphs
        </button>
      </div>
      {chartOrder.map(key => key === "weight" ? <WeightInsightsChart key={key} endDate={date} /> : <SevenDayChart
        key={`${key}-${date}-${mealFilter}`}
        label={chartLabels[key]}
        unit={key === "calories" ? "kcal" : "g"} days={chartDays(key)} goal={target(key)} filter={mealFilter}
        onOpenDay={day => { setDate(day); navigate("/nutrition"); }} />)}
      <details className="nutrition-history-disclosure" onToggle={event => {
        setHistoryOpen(event.currentTarget.open);
        if (event.currentTarget.open) setHistoryVisited(true);
      }}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          Explore nutrition history
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-on-bright" aria-hidden="true">
            {historyOpen ? <Minus size={18} strokeWidth={2.5} /> : <Plus size={18} strokeWidth={2.5} />}
          </span>
        </summary>
        {historyVisited && <div className="mt-3"><DailyNutritionHistory embedded chartHeight={160} entries={emptyEntries} goals={goals} selectedDate={date} onRangeChange={setExportSelection} onSelect={day => { setDate(day); navigate("/nutrition"); }} /></div>}
      </details>
    </> : <>
      <div className="grid gap-1.5">
        <label htmlFor="contributor-nutrient" className="sr-only">Nutrient</label>
        <div className="relative">
          <select id="contributor-nutrient" value={selectedKey} onChange={event => view === "macros" ? setMacro(event.target.value as Macro) : setMicro(event.target.value)}
            className="min-h-11 w-full appearance-none rounded-xl border border-line bg-surface px-3 pr-9 text-sm font-semibold text-ink focus:border-action focus:outline-none">
            {(view === "macros" ? macros.map(item => ({ key: item.key, label: item.label })) : micros.map(key => ({ key, label: lookup(key)?.label ?? key }))).map(item =>
              <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden="true" />
        </div>
      </div>
      <div className="grid gap-2 bg-surface p-4">
        <p className="text-xs text-muted">{selectedLabel} · {mealFilter === "All" ? "All meals" : mealFilter}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <strong className="text-2xl font-bold">{selectedValue.value === null ? "N/A" : `${formatted(selectedValue.value)} ${selectedUnit}`}</strong>
          {selectedTarget && selectedValue.value !== null && <strong className="text-sm text-accent">{formatProgressPercent(selectedValue.value / selectedTarget * 100)}%</strong>}
        </div>
        {selectedTarget && <>
          <div className="h-1.5 overflow-hidden bg-black/25" role="progressbar" aria-label={`${selectedLabel} target`}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={selectedValue.value === null ? undefined : Math.min(100, Math.max(0, Math.round(selectedValue.value / selectedTarget * 100)))}>
            <div className="h-full bg-action" style={{ width: `${Math.min(100, Math.max(0, (selectedValue.value ?? 0) / selectedTarget * 100))}%` }} />
          </div>
          <p className="text-xs text-muted">of {formatted(selectedTarget)} {selectedUnit} {view === "micros" ? selectedMicroTarget?.label : mealFilter === "All" ? "daily target" : "meal target"}</p>
        </>}
        {selectedValue.partial && <p className="text-xs text-muted">Some food data is missing.</p>}
        {view === "macros" && mealFilter !== "All" && selectedTarget && <p className="text-[11px] text-muted">Meal target is an estimated share of your daily goal.</p>}
      </div>
      <section className="grid gap-2">
        <h2 className="text-sm font-bold">Food sources</h2>
        {contributors.length ? contributors.map(({ item, value }) => <article key={item.id} className="flex min-h-16 items-center justify-between gap-3 bg-surface px-3.5 py-3">
          <div className="min-w-0">
            <strong className="block break-words text-sm">{item.name}</strong>
            <span className="text-xs text-muted">{[item.category, item.serving ? `${item.serving.quantity} × ${item.serving.label}` : null].filter(Boolean).join(" · ")}</span>
          </div>
          <strong className="shrink-0 text-sm">{formatted(value!)} {selectedUnit}{item.missingNutrients?.includes(selectedKey) && <span aria-label="Partial data">*</span>}</strong>
        </article>) : <p className="rounded-xl bg-surface p-4 text-sm text-muted">No food sources with {selectedLabel.toLowerCase()} data in this selection.</p>}
      </section>
      {mealFilter === "All" && selectedValue.value !== null && selectedValue.value > contributors.reduce((sum, row) => sum + (row.value ?? 0), 0) + 0.01 &&
        <p className="text-xs text-muted">The total includes manually entered amounts.</p>}
      {view === "macros" && <section className="grid gap-1.5"><h2 className="text-sm font-bold">Explore {macroItem.label.toLowerCase()} foods</h2>{recommendations[macro].map(item => <SuggestedFoodRow key={`${macro}-${item}`} name={item} nutrient={macro} date={date} categories={categories} preferredCategory={mealFilter} onAdded={() => setRefresh(n => n + 1)} />)}</section>}
    </>)}
    {view === "insights" && !loading && !error && <NutritionHabitTracker until={date} />}
    {view === "insights" && !loading && !error && <div className="grid grid-cols-2 gap-2">
      <Link to={nutritionStatementLink(exportSelection)} className="inline-flex min-h-11 items-center justify-center bg-soft px-2 text-sm font-semibold">Export statement</Link>
      <button type="button" onClick={() => { setReportMonth([date.slice(0, 7), todayKey().slice(0, 7)].sort()[0]); setReportOpen(true); }}
        className="inline-flex min-h-11 items-center justify-center bg-action px-2 text-sm font-semibold text-on-bright">
        {new Date(date + "T12:00:00Z").toLocaleDateString(undefined, { month: "long", timeZone: "UTC" })} report
      </button>
    </div>}
    <Dialog popup squarePopup open={reportOpen} onOpenChange={setReportOpen} title="Monthly nutrition report">
      <div className="grid gap-3">
        <label className="grid gap-1 text-xs text-muted">Month
          <input type="month" value={reportMonth} max={todayKey().slice(0, 7)} onChange={event => {
            if (event.target.value) setReportMonth(event.target.value);
          }} className="min-h-11 bg-soft px-3 text-sm text-ink" />
        </label>
        {monthError ? <p role="alert" className="text-xs text-muted">{monthError}</p> : !monthStatement ? <p role="status" className="text-xs text-muted">Loading report…</p> :
          <dl className="grid grid-cols-2 gap-2">
            {[["Logged days", monthStatement.days.length], ["Calories (kcal)", monthStatement.summary.calories],
              ["Protein (g)", monthStatement.summary.protein], ["Water (ml)", monthStatement.summary.waterMl]].map(([label, value]) =>
              <div key={label} className="bg-soft p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-semibold">{formatted(Number(value))}</dd></div>)}
          </dl>}
        {monthStatement && <Link to={`/insights/nutrition/statement?from=${reportMonth}-01&to=${reportEnd}`}
          onClick={() => setReportOpen(false)} className="grid min-h-11 place-items-center bg-action text-sm font-semibold text-on-bright">Export monthly statement</Link>}
      </div>
    </Dialog>
    <Dialog open={orderOpen} onOpenChange={setOrderOpen} title="Arrange graphs" popup contentClassName="!mt-3">
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        try { localStorage.setItem(orderStorageKey, JSON.stringify(orderDraft)); setChartOrder(orderDraft); setOrderOpen(false); }
        catch { setOrderError("Could not save graph order on this device."); }
      }}>
        <p className="text-xs text-muted">Move graphs up or down to choose your preferred order. This is saved on this device.</p>
        {orderDraft.map((key, index) => {
          const move = (offset: number) => setOrderDraft(current => {
            const next = [...current]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; return next;
          });
          return <div key={key} className="flex min-h-12 items-center gap-2 rounded-xl bg-canvas px-3">
            <span className="w-5 text-xs text-muted">{index + 1}</span><strong className="flex-1 text-sm">{chartLabels[key]}</strong>
            <button type="button" aria-label={`Move ${chartLabels[key]} up`} disabled={index === 0} onClick={() => move(-1)}
              className="grid size-10 place-items-center rounded-full hover:bg-soft disabled:opacity-30"><ArrowUp size={17} /></button>
            <button type="button" aria-label={`Move ${chartLabels[key]} down`} disabled={index === orderDraft.length - 1} onClick={() => move(1)}
              className="grid size-10 place-items-center rounded-full hover:bg-soft disabled:opacity-30"><ArrowDown size={17} /></button>
          </div>;
        })}
        {orderError && <p role="alert" className="text-xs text-red-400">{orderError}</p>}
        <button type="submit" className="min-h-12 rounded-full bg-action text-sm font-bold text-on-bright">Save order</button>
        <button type="button" onClick={() => setOrderDraft([...defaultChartOrder])} className="min-h-11 rounded-full bg-canvas text-sm font-semibold">Reset order</button>
      </form>
    </Dialog>
  </div>;
};
