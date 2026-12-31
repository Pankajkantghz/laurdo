import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "../../components/ui/dialog";
import { BarcodeScanner, isBarcode } from "./BarcodeScanner";
import { useApi } from "../../lib/api-context";
import { useReportDate } from "../../lib/date-context";
import { publishDataChange } from "../../lib/data-sync";
import { notify } from "../../lib/notifications";
import { foodSearchPath, mealFromFoodSearch } from "./food-routes";
import { foodDisplayName } from "./food-name";
import { FoodDetailEntry } from "./FoodDetailRoute";
import type { Food } from "./FoodSearch";

export type CatalogServing = { id: string; label: string; grams: number | null; ml: number | null };
export type FoodSelection = { food: Food; servingId: string; quantity: number; calories: number | null; servings: CatalogServing[] };

export const FoodSearchButton = ({ context, onClick, compact = false }: { context: string; onClick: () => void; compact?: boolean }) => <button type="button" onClick={onClick}
  aria-label={`Search foods for ${context}`} className={`flex min-h-12 w-full items-center gap-3 border border-action bg-surface px-4 text-left text-sm text-muted ${compact ? "" : "rounded-full"}`}>
  <Search size={17} className="shrink-0 text-action" /><span>Search food or dish</span>
</button>;

export const SectionFoodDetail = ({ food, context, initialServing, onBack, onSelect }: {
  food: Food; context: string; initialServing: { id: string; quantity: number };
  onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>;
}) => {
  const { api } = useApi();
  const [saving, setSaving] = useState(false);
  const save = async (selectedFood: Food, _category: string, servingId: string, quantity: number) => {
    if (saving) return;
    setSaving(true);
    try {
      const [portions, nutrition] = await Promise.all([
        api.request<{ data: { servings: CatalogServing[] } }>(`/foods/${encodeURIComponent(selectedFood.id)}/servings`),
        api.request<{ data: { nutrients: { calories: number | null } } }>(`/foods/${encodeURIComponent(selectedFood.id)}/nutrition?servingId=${encodeURIComponent(servingId)}&quantity=${quantity}`),
      ]);
      await onSelect({ food: selectedFood, servingId, quantity, calories: nutrition.data.nutrients.calories, servings: portions.data.servings });
    } catch (err) { throw err; }
    finally { setSaving(false); }
  };
  return <FoodDetailEntry food={food} category={context} categories={[context]} initialServing={initialServing}
    actionLabel="Save changes" onBack={() => { if (!saving) onBack(); }} onAdd={save} />;
};

type SearchOptions = { context: string; onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>; multiple?: boolean; maxItems?: number };
const SearchRouteContext = createContext<((options: SearchOptions) => void) | null>(null);
export const useFoodSearchRoute = () => {
  const open = useContext(SearchRouteContext);
  if (!open) throw new Error("Food search routing is unavailable.");
  return open;
};
const MealSearchRouteContext = createContext<{
  open: (category: string, onBack: () => void) => void;
  close: () => void;
  complete: () => void;
  returnFromDetail: () => void;
  category: string | null;
} | null>(null);
export const useMealSearchRoute = () => {
  const route = useContext(MealSearchRouteContext);
  if (!route) throw new Error("Meal search routing is unavailable.");
  return route;
};

// All dedicated food searches share one URL and retain the originating screen.
export function FoodSearchRouteProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { api, user } = useApi();
  const [date] = useReportDate();
  const options = useRef<SearchOptions | null>(null);
  const mealOptions = useRef<{ onBack: () => void } | null>(null);
  const open = (next: SearchOptions) => {
    options.current = next;
    navigate(foodSearchPath(next.context), { state: { searchBackground: location } });
  };
  const foodBackground = (location.state as { foodBackground?: typeof location } | null)?.foodBackground;
  const recipeBackground = /^\/nutrition\/quick-recipes\/[^/]+\/?$/.test(location.pathname)
    ? (location.state as { recipeBackground?: typeof location } | null)?.recipeBackground : undefined;
  const searchLocation = location.pathname === "/nutrition/foods" ? location :
    foodBackground?.pathname === "/nutrition/foods" ? foodBackground : recipeBackground?.pathname === "/nutrition/foods" ? recipeBackground : null;
  const searchOpen = !!searchLocation;
  const mealSearch = !!searchLocation && new URLSearchParams(searchLocation.search).has("meal");
  const wasOpen = useRef(false);
  const wasDedicated = useRef(false);
  useEffect(() => {
    if (searchOpen) {
      if (wasDedicated.current && mealSearch) {
        const previous = options.current; options.current = null; previous?.onBack();
      }
      wasOpen.current = true; wasDedicated.current = !mealSearch; return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      wasDedicated.current = false;
      const previous = options.current;
      const previousMeal = mealOptions.current;
      options.current = null;
      mealOptions.current = null;
      previous?.onBack();
      previousMeal?.onBack();
    }
  }, [searchOpen, mealSearch]);
  const background = (searchLocation?.state as { searchBackground?: typeof location } | null)?.searchBackground;
  const requestedContext = searchLocation ? new URLSearchParams(searchLocation.search).get("context") : null;
  const context = options.current && background ? options.current.context : requestedContext?.slice(0, 80) || "Breakfast";
  const close = () => {
    options.current?.onBack();
    options.current = null;
    if (background) navigate(-1); else navigate("/nutrition", { replace: true });
  };
  const complete = () => {
    options.current = null;
    if (mealSearch) mealOptions.current = null;
    // The food detail page was opened from the search page.
    if (background) navigate(-2); else navigate("/nutrition", { replace: true });
  };
  const mealCategory = mealFromFoodSearch(searchLocation ?? undefined);
  const mealRoute = {
    category: mealCategory?.slice(0, 80) || null,
    open: (category: string, onBack: () => void) => {
      mealOptions.current = { onBack };
      navigate(foodSearchPath(category, "meal"), { state: { searchBackground: location } });
    },
    close: () => {
      mealOptions.current = null;
      if (background) navigate(-1); else navigate("/nutrition", { replace: true });
    },
    complete,
    returnFromDetail: () => navigate(-1),
  };
  const select = async (selection: FoodSelection) => {
    if (options.current && background) { await options.current.onSelect(selection); return; }
    if (context.startsWith("Diet plan · ") || context === "Recipe" || context === "Saved meal") {
      throw new Error("Return to the editor and reopen food search to add this food.");
    }
    await api.request("/meals/add-food", { method: "POST", body: JSON.stringify({
      foodId: selection.food.id, category: context, date, servingId: selection.servingId,
      quantity: selection.quantity, requestId: createRequestId(),
    }) });
    publishDataChange(); notify.success("Food added to your meal.");
  };
  return <SearchRouteContext.Provider value={open}><MealSearchRouteContext.Provider value={mealRoute}>
    {children}
    {user && searchLocation && !mealSearch && <SectionFoodSearchView key={searchLocation.key} context={context} onBack={close} onSelect={select} onComplete={complete}
      multiple={options.current?.multiple ?? !["Recipe", "Saved meal"].includes(context)} maxItems={options.current?.maxItems} onDone={close} onDetailBack={() => navigate(-1)} />}
  </MealSearchRouteContext.Provider></SearchRouteContext.Provider>;
}

function SearchRouteEntry(options: SearchOptions) {
  const open = useContext(SearchRouteContext);
  const opened = useRef(false);
  const initial = useRef(options);
  useEffect(() => {
    if (!open || opened.current) return;
    opened.current = true; open(initial.current);
  }, [open]);
  return null;
}

export const SectionFoodSearch = ({ context, onBack, onSelect, inline = false, addedFoodIds = [] }: {
  context: string; onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>; inline?: boolean; addedFoodIds?: string[];
}) => inline ? <SectionFoodSearchView context={context} onBack={onBack} onSelect={onSelect} inline addedFoodIds={addedFoodIds} /> :
  <SearchRouteEntry context={context} onBack={onBack} onSelect={onSelect} />;

const SectionFoodSearchView = ({ context, onBack, onSelect, inline = false, addedFoodIds = [], onComplete, multiple = false, maxItems = 30, onDone, onDetailBack }: {
  context: string; onBack: () => void; onSelect: (selection: FoodSelection) => void | Promise<void>;
  inline?: boolean; addedFoodIds?: string[]; onComplete?: () => void; multiple?: boolean; maxItems?: number; onDone?: () => void; onDetailBack?: () => void;
}) => {
  const { api } = useApi();
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState<Food[]>([]);
  const [selected, setSelected] = useState<Food | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [added, setAdded] = useState<Record<string, number | null>>({});
  const addedValues = Object.values(added);
  const addingRef = useRef(false);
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
      if (multiple) setAdded(current => ({ ...current, [food.id]: nutrition.data.nutrients.calories }));
      if (inline) setSelected(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add this food."); throw err; }
    finally { setSaving(false); }
  };
  const quickAdd = async (food: Food) => {
    if (addingRef.current || addedFoodIds.includes(food.id) || (multiple && (Object.hasOwn(added, food.id) || addedValues.length >= maxItems))) return;
    if (food.basisUnit !== "g" && food.basisUnit !== "ml") { setSelected(food); setError(""); return; }
    addingRef.current = true; setAddingId(food.id);
    try { await add(food, context, food.basisUnit, 100); }
    catch { /* The search displays the error from add. */ }
    finally { addingRef.current = false; setAddingId(null); }
  };
  const meal = context.startsWith("Diet plan · ") ? context.slice("Diet plan · ".length) : context;
  if (inline && selected) return <FoodDetailEntry key={selected.id} food={selected} category={meal} categories={[meal]}
    actionLabel="Add food" onBack={() => { setSelected(null); setError(""); }} onAdd={add} />;
  if (inline) return <div className="grid min-w-0 gap-2">
    <div className="flex min-w-0 items-center gap-2 bg-surface px-3 focus-within:outline-2 focus-within:outline-accent">
      <Search size={16} className="shrink-0 text-muted" /><span className="sr-only">Search foods</span>
      <input aria-label="Search foods" value={query} maxLength={100} onChange={event => setQuery(event.target.value)} placeholder="Search food or dish" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
      <BarcodeScanner onScan={setQuery} />
    </div>
    {loading && <p role="status" className="text-xs text-muted">Searching foods…</p>}
    {!loading && query.trim() && !foods.length && !error && <p className="text-xs text-muted">{isBarcode(query.trim()) ? "Barcode not found. Try the product name." : "No foods found. Try another name."}</p>}
    {!loading && foods.map(food => {
      const display = foodDisplayName(food.name, food.brand).name;
      const added = addedFoodIds.includes(food.id);
      return <div key={food.id} className="flex min-h-12 min-w-0 items-center gap-2 bg-surface py-1.5 pr-1.5 pl-3 text-sm">
        <button type="button" onClick={() => { setSelected(food); setError(""); }} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-semibold">{display}</span>
          <span className="block text-xs text-muted">{food.nutrients.calories == null ? "N/A" : `${Math.round(food.nutrients.calories)} kcal`}{food.basisUnit === "g" || food.basisUnit === "ml" ? ` · per 100 ${food.basisUnit}` : ""}</span>
        </button>
        <button type="button" aria-label={added ? `${display} added` : `Add ${display}`} disabled={added || saving} onClick={() => void quickAdd(food)}
          className={`min-h-10 min-w-12 px-2 text-xs font-semibold ${added ? "bg-accent-soft text-accent" : "bg-action text-on-bright"}`}>
          {added ? "Added ✓" : addingId === food.id ? "Adding…" : "Add"}
        </button>
      </div>;
    })}
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
  </div>;
  return <Dialog open onOpenChange={open => { if (!open && !saving) onBack(); }} title={selected ? foodDisplayName(selected.name, selected.brand).name : "Search foods"} page elevated
    hideHeader className="meal-picker-page !overflow-hidden !p-0 max-md:!p-0"
    contentClassName="!mt-0 h-full min-h-0 !max-w-none">
    {selected ? <FoodDetailEntry key={selected.id} food={selected} category={meal} categories={[meal]}
      actionLabel={multiple ? "Add food" : `Add to ${context}`} onDone={multiple ? () => { setSelected(null); onDetailBack?.(); } : onComplete} onBack={() => { setSelected(null); setError(""); }} onAdd={add} /> :
      <div className="flex h-full min-h-0 flex-col"><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid w-full max-w-[480px] gap-3 px-4 pt-4 pb-6 text-ink">
        <header className="flex min-h-11 items-center gap-3">
          <BackButton onClick={onBack} />
          <h2 className="text-xl font-bold">Search foods</h2>
        </header>
        <p className="bg-surface px-3 py-2.5 text-xs"><span className="text-muted">Adding to </span><strong>{context}</strong></p>
        <div className="flex min-w-0 items-center gap-2 bg-surface px-3 focus-within:outline-2 focus-within:outline-accent"><Search size={17} className="shrink-0 text-muted" /><input aria-label="Search foods" value={query} maxLength={100} onChange={event => setQuery(event.target.value)} placeholder="Search food or dish" className="min-h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" /><BarcodeScanner onScan={setQuery} /></div>
        {loading && <p role="status" className="text-xs text-muted">Searching foods…</p>}
        {!loading && query.trim() && !foods.length && !error && <p className="text-sm text-muted">{isBarcode(query.trim()) ? "Barcode not found. Try the product name." : "No foods found. Try another name."}</p>}
        {!!foods.length && <h2 className="text-[15px] font-bold">Search results</h2>}
        <div className="grid gap-2">{foods.map(food => <div key={food.id} className="flex min-h-[60px] min-w-0 items-center gap-2 bg-surface py-2 pr-2 pl-3 text-ink">
          <button type="button" disabled={loading || (multiple && (saving || Object.hasOwn(added, food.id) || addedValues.length >= maxItems))} onClick={() => { setSelected(food); setError(""); }} className="min-w-0 flex-1 text-left">
            <strong className="block truncate text-[13px]">{foodDisplayName(food.name, food.brand).name}</strong>
            <span className="mt-0.5 block truncate text-[11px] text-muted">{[foodDisplayName(food.name, food.brand).description, food.brand, food.id.includes(":") ? food.source : null, food.basisUnit === "g" || food.basisUnit === "ml" ? `per 100 ${food.basisUnit}` : ""].filter(Boolean).join(" · ")}</span>
          </button>
          <span className="shrink-0 text-[11px] font-semibold">{food.nutrients.calories == null ? "N/A" : `${Math.round(food.nutrients.calories).toLocaleString()} kcal`}</span>
          {multiple ? <button type="button" aria-label={`${Object.hasOwn(added, food.id) ? "Added" : "Add"} ${foodDisplayName(food.name, food.brand).name}`} disabled={loading || saving || Object.hasOwn(added, food.id) || addedValues.length >= maxItems} onClick={() => void quickAdd(food)} className={`grid min-h-10 min-w-[48px] shrink-0 place-items-center px-2 text-xs font-semibold ${Object.hasOwn(added, food.id) ? "bg-soft text-ink" : "bg-action text-on-bright"}`}>{Object.hasOwn(added, food.id) ? "Added ✓" : addingId === food.id ? "Adding…" : "Add"}</button> :
            <button type="button" aria-label={`Add ${foodDisplayName(food.name, food.brand).name}`} disabled={loading} onClick={() => { setSelected(food); setError(""); }} className="grid min-h-10 min-w-[48px] shrink-0 place-items-center bg-action px-2 text-xs font-semibold text-on-bright">Add</button>}
        </div>)}</div>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div></div>
      {multiple && addedValues.length > 0 && <footer className="shrink-0 bg-action px-4 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] text-on-bright">
        <div className="mx-auto flex min-h-11 w-full max-w-[448px] items-center justify-between gap-3">
          <span role="status" className="text-sm font-semibold">{addedValues.length} {addedValues.length === 1 ? "item" : "items"} · {addedValues.some(value => value === null) ? "Calories incomplete" : `${Math.round(addedValues.reduce<number>((sum, value) => sum + (value ?? 0), 0)).toLocaleString()} kcal`}</span>
          <button type="button" onClick={onDone} disabled={saving} className="min-h-10 min-w-20 bg-white px-4 text-sm font-semibold text-[#171b2d] disabled:opacity-60">Done</button>
        </div>
      </footer>}</div>}
  </Dialog>;
};
