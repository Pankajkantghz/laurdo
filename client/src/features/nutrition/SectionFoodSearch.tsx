import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { foodDisplayName } from "./food-name";
import { FoodDetail } from "./FoodDetail";
import type { Food } from "./FoodSearch";

export type CatalogServing = { id: string; label: string; grams: number | null; ml: number | null };
export type FoodSelection = { food: Food; servingId: string; quantity: number; calories: number | null; servings: CatalogServing[] };

export const FoodSearchButton = ({ context, onClick }: { context: string; onClick: () => void }) => <button type="button" onClick={onClick}
  aria-label={`Search foods for ${context}`} className="flex min-h-12 w-full items-center gap-3 rounded-full border border-action bg-surface px-4 text-left text-sm text-muted">
  <Search size={17} className="shrink-0 text-action" /><span>Search food or dish</span>
</button>;

export const SectionFoodDetail = ({ food, context, initialServing, onBack, onSelect }: {
  food: Food; context: string; initialServing: { id: string; quantity: number };
  onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>;
}) => {
  const { api } = useApi();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (selectedFood: Food, _category: string, servingId: string, quantity: number) => {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const [portions, nutrition] = await Promise.all([
        api.request<{ data: { servings: CatalogServing[] } }>(`/foods/${encodeURIComponent(selectedFood.id)}/servings`),
        api.request<{ data: { nutrients: { calories: number | null } } }>(`/foods/${encodeURIComponent(selectedFood.id)}/nutrition?servingId=${encodeURIComponent(servingId)}&quantity=${quantity}`),
      ]);
      await onSelect({ food: selectedFood, servingId, quantity, calories: nutrition.data.nutrients.calories, servings: portions.data.servings });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update this food."); }
    finally { setSaving(false); }
  };
  return <Dialog open onOpenChange={open => { if (!open && !saving) onBack(); }} title={foodDisplayName(food.name, food.brand).name} page hideHeader
    className="!overflow-hidden !p-0 max-md:!p-0" contentClassName="!mt-0 h-full min-h-0">
    <FoodDetail food={food} category={context} categories={[context]} initialServing={initialServing}
      actionLabel="Save changes" saving={saving} error={error} onBack={() => { if (!saving) onBack(); }} onAdd={save} />
  </Dialog>;
};

export const SectionFoodSearch = ({ context, onBack, onSelect }: {
  context: string; onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>;
}) => {
  const { api } = useApi();
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState<Food[]>([]);
  const [selected, setSelected] = useState<Food | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setFoods([]);
    if (!query.trim()) { setLoading(false); return () => { active = false; }; }
    setLoading(true); setError("");
    const timer = window.setTimeout(() => {
      api.request<{ data: { foods: Food[] } }>(`/foods?q=${encodeURIComponent(query.trim())}&limit=30`)
        .then(result => { if (active) setFoods(result.data.foods); })
        .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not search foods."); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [api, query]);

  const add = async (food: Food, _category: string, servingId: string, quantity: number) => {
    setSaving(true); setError("");
    try {
      const [portions, nutrition] = await Promise.all([
        api.request<{ data: { servings: CatalogServing[] } }>(`/foods/${encodeURIComponent(food.id)}/servings`),
        api.request<{ data: { nutrients: { calories: number | null } } }>(`/foods/${encodeURIComponent(food.id)}/nutrition?servingId=${encodeURIComponent(servingId)}&quantity=${quantity}`),
      ]);
      await onSelect({ food, servingId, quantity, calories: nutrition.data.nutrients.calories, servings: portions.data.servings });
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add this food."); }
    finally { setSaving(false); }
  };
  const meal = context.startsWith("Diet plan · ") ? context.slice("Diet plan · ".length) : context;
  return <Dialog open onOpenChange={open => { if (!open && !saving) onBack(); }} title={selected ? foodDisplayName(selected.name, selected.brand).name : "Search foods"} page
    hideHeader={!!selected} className={selected ? "!overflow-hidden !p-0 max-md:!p-0" : ""}
    contentClassName={selected ? "!mt-0 h-full min-h-0" : ""}>
    {selected ? <FoodDetail key={selected.id} food={selected} category={meal} categories={[meal]} saving={saving} error={error}
      actionLabel={`Add to ${context}`} onBack={() => { setSelected(null); setError(""); }} onAdd={add} /> :
      <div className="mx-auto grid w-full max-w-[450px] gap-4 pb-6">
        <p className="rounded-xl bg-surface px-4 py-3 text-sm"><span className="text-muted">Adding to </span><strong>{context}</strong></p>
        <label className="flex items-center gap-2 rounded-full border border-action bg-surface px-4"><Search size={17} className="shrink-0 text-muted" /><span className="sr-only">Search foods</span><input autoFocus value={query} maxLength={100} onChange={event => setQuery(event.target.value)} placeholder="Search food or dish" className="min-h-12 min-w-0 flex-1 bg-transparent text-sm outline-none" /></label>
        {loading && <p role="status" className="text-xs text-muted">Searching foods…</p>}
        {!loading && query.trim() && !foods.length && !error && <p className="text-sm text-muted">No foods found. Try another name.</p>}
        {!!foods.length && <h2 className="text-[15px] font-bold">Search results</h2>}
        <div className="grid gap-2">{foods.map(food => <div key={food.id} className="flex min-h-[60px] min-w-0 items-center gap-2 rounded-[20px] bg-list-row py-2 pr-2 pl-4 text-on-bright">
          <button type="button" disabled={loading} onClick={() => { setSelected(food); setError(""); }} className="min-w-0 flex-1 text-left">
            <strong className="block truncate text-[13px]">{foodDisplayName(food.name, food.brand).name}</strong>
            <span className="mt-0.5 block truncate text-[11px] text-[#55555d]">{[foodDisplayName(food.name, food.brand).description, food.brand, `per 100 ${food.basisUnit}`].filter(Boolean).join(" · ")}</span>
          </button>
          <span className="shrink-0 text-[11px] font-semibold">{food.nutrients.calories == null ? "N/A" : `${Math.round(food.nutrients.calories).toLocaleString()} kcal`}</span>
          <button type="button" aria-label={`Add ${foodDisplayName(food.name, food.brand).name}`} disabled={loading} onClick={() => { setSelected(food); setError(""); }} className="grid min-h-10 min-w-[64px] shrink-0 place-items-center rounded-full bg-canvas px-4 text-xs font-semibold text-white">Add</button>
        </div>)}</div>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div>}
  </Dialog>;
};
