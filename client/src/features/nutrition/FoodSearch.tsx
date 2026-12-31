import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, MoreVertical, Search, X } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { FoodDetailEntry } from "./FoodDetailRoute";
import { useApi } from "../../lib/api-context";
import { foodDisplayName, normalizeFoodSearch } from "./food-name";
import { RecipeFlow, type Recipe } from "./RecipeFlow";
import { SavedMealBuilder } from "./SavedMealBuilder";
import { suggestedRecipes, type RecipeDraft } from "./suggested-recipes";
import { DietPlanView } from "./DietPlanView";
import type { RecipeTemplate } from "./RecipeFlow";
import { foodGroups, FoodTierView, type FoodGroup } from "./FoodTierView";
import { useQuickRecipeRoute } from "./QuickRecipeRoute";
import { savedRecipeKey, suggestedRecipeKey } from "./quick-recipe-routes";
import { BarcodeScanner, isBarcode } from "./BarcodeScanner";

export const nutrientLabels = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbohydrates", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fibre", label: "Fibre", unit: "g" },
  { key: "sugar", label: "Total sugar", unit: "g" },
  { key: "addedSugar", label: "Added sugar", unit: "g" },
  { key: "glucose", label: "Glucose", unit: "g" },
  { key: "fructose", label: "Fructose", unit: "g" },
  { key: "sucrose", label: "Sucrose", unit: "g" },
  { key: "starch", label: "Starch", unit: "g" },
  { key: "water", label: "Water", unit: "g" },
  { key: "saturatedFat", label: "Saturated fat", unit: "g" },
  { key: "transFat", label: "Trans fat", unit: "g" },
  { key: "calcium", label: "Calcium", unit: "mg" },
  { key: "iron", label: "Iron", unit: "mg" },
  { key: "zinc", label: "Zinc", unit: "mg" },
  { key: "magnesium", label: "Magnesium", unit: "mg" },
  { key: "potassium", label: "Potassium", unit: "mg" },
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "cholesterol", label: "Cholesterol", unit: "mg" },
  { key: "vitaminA", label: "Vitamin A", unit: "µg RAE" },
  { key: "vitaminAIU", label: "Vitamin A", unit: "IU" },
  { key: "betaCarotene", label: "Beta-carotene", unit: "µg" },
  { key: "vitaminB1", label: "Vitamin B1 (thiamin)", unit: "mg" },
  { key: "vitaminB2", label: "Vitamin B2 (riboflavin)", unit: "mg" },
  { key: "vitaminB6", label: "Vitamin B6", unit: "mg" },
  { key: "vitaminB12", label: "Vitamin B12", unit: "µg" },
  { key: "vitaminC", label: "Vitamin C", unit: "mg" },
  { key: "biotin", label: "Biotin", unit: "µg" },
  { key: "folate", label: "Folate", unit: "µg" },
  { key: "niacin", label: "Niacin", unit: "mg" },
  { key: "vitaminB5", label: "Vitamin B5 (pantothenic acid)", unit: "mg" },
  { key: "vitaminD2", label: "Vitamin D2", unit: "µg" },
  { key: "vitaminD3", label: "Vitamin D3", unit: "µg" },
  { key: "vitaminD", label: "Vitamin D (D2 + D3)", unit: "µg" },
  { key: "vitaminDIU", label: "Vitamin D (D2 + D3)", unit: "IU" },
  { key: "vitaminE", label: "Vitamin E", unit: "mg" },
  { key: "copper", label: "Copper", unit: "mg" },
  { key: "molybdenum", label: "Molybdenum", unit: "µg" },
  { key: "selenium", label: "Selenium", unit: "µg" },
  { key: "iodine", label: "Iodine", unit: "µg" },
  { key: "chromium", label: "Chromium", unit: "µg" },
  { key: "manganese", label: "Manganese", unit: "mg" },
  { key: "choline", label: "Choline", unit: "mg" },
] as const;

type NutrientKey = typeof nutrientLabels[number]["key"];
export type Food = {
  id: string;
  name: string;
  aliases?: string[];
  source: string;
  sourceUrl?: string;
  basisUnit: string;
  brand?: string | null;
  barcode?: string | null;
  nutrients: Record<NutrientKey, number | null>;
  portions: { id?: string; label: string; grams?: number | null; ml?: number | null }[];
  recentLog?: { id?: string; date?: string; category?: string; serving: { id: string; label: string; quantity: number } | null; calories: number | null };
};

type Props = {
  category: string;
  categories: string[];
  onAdd: (food: Food, category: string, servingId: string, quantity: number, requestId: string) => Promise<{ calories: number | null }>;
  onQuickAdd: (food: Food, servingId: string, quantity: number, requestId: string) => Promise<{ calories: number | null }>;
  onQuickRecipe: (recipe: Recipe | RecipeDraft, requestId: string, category?: string) => Promise<{ calories: number | null }>;
  onDone: () => void;
  onBack: () => void;
  onFoodDone: () => void;
  onManual: () => void;
  saving: boolean;
  error: string | null;
  onDetailViewChange: (open: boolean) => void;
};

export const FoodSearch = ({ category, categories, onAdd, onQuickAdd, onQuickRecipe, onDone, onBack, onFoodDone, onManual, onDetailViewChange }: Props) => {
  const { api } = useApi();
  const openQuickRecipe = useQuickRecipeRoute();
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState<Food[]>([]);
  const [recentFoods, setRecentFoods] = useState<Food[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState(false);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Food | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [tab, setTab] = useState<"all" | "recipes" | "plan" | "tier">("all");
  const [recipeTab, setRecipeTab] = useState<"suggested" | "created">("suggested");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [savedMeals, setSavedMeals] = useState<Recipe[]>([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [savedError, setSavedError] = useState("");
  const [showAllSaved, setShowAllSaved] = useState(false);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [recipeError, setRecipeError] = useState("");
  const [recipeFlow, setRecipeFlow] = useState<{ initial?: Recipe; template?: RecipeTemplate; category?: string; kind?: "recipe" | "saved_meal"; addDraft?: boolean; editing?: boolean } | null>(null);
  const [itemMenu, setItemMenu] = useState<{ kind: "recipe" | "saved" | "recent"; recipe?: Recipe; food?: Food } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [menuBusy, setMenuBusy] = useState(false);
  const [menuError, setMenuError] = useState("");
  const [editingRecent, setEditingRecent] = useState<Food | null>(null);
  const [tierGroup, setTierGroup] = useState<FoodGroup | null>(null);
  const [planDetail, setPlanDetail] = useState<string | null>(null);
  const [loadedQuery, setLoadedQuery] = useState("");
  const [committed, setCommitted] = useState(false);
  const [added, setAdded] = useState<Record<string, number | null>>({});
  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState("");
  const addingRef = useRef(false);
  const requests = useRef<Record<string, string>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    if (!query.trim() || tab !== "all") {
      setFoods([]); setTotal(0); setLoadedQuery(""); setLoading(false); setSearchError("");
      return () => { active = false; };
    }
    setLoading(true);
    setSearchError("");
    const timer = window.setTimeout(() => {
      api.request<{ data: { foods: Food[]; total: number } }>(`/foods?q=${encodeURIComponent(query.trim())}&offset=${offset}&limit=30`)
        .then(result => { if (active) { setFoods(result.data.foods); setTotal(result.data.total); setLoadedQuery(query.trim()); } })
        .catch(err => { if (active) setSearchError(err instanceof Error ? err.message : "Could not search foods."); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [api, query, offset, tab]);

  useEffect(() => {
    if (tab !== "recipes") return;
    let active = true;
    setRecipesLoading(true); setRecipeError("");
    api.request<{ data: Recipe[] }>("/recipes")
      .then(result => { if (active) setRecipes(result.data); })
      .catch(err => { if (active) setRecipeError(err instanceof Error ? err.message : "Could not load recipes."); })
      .finally(() => { if (active) setRecipesLoading(false); });
    return () => { active = false; };
  }, [api, tab]);

  useEffect(() => {
    let active = true;
    api.request<{ data: Food[] }>("/meals/recent-foods")
      .then(result => { if (active) setRecentFoods(result.data); })
      .catch(() => { if (active) setRecentError(true); })
      .finally(() => { if (active) setRecentLoading(false); });
    return () => { active = false; };
  }, [api]);

  useEffect(() => {
    let active = true;
    api.request<{ data: Recipe[] }>("/recipes?kind=saved_meal")
      .then(result => { if (active) setSavedMeals(result.data); })
      .catch(err => { if (active) setSavedError(err instanceof Error ? err.message : "Could not load saved meals."); })
      .finally(() => { if (active) setSavedLoading(false); });
    return () => { active = false; };
  }, [api]);

  if (recipeFlow?.kind === "saved_meal" && !recipeFlow.initial && !recipeFlow.editing) return <SavedMealBuilder
    onBack={() => { setRecipeFlow(null); onDetailViewChange(false); }}
    onSaved={meal => { setSavedMeals(current => [meal, ...current]); setTab("all"); setRecipeFlow(null); onDetailViewChange(false); }} />;
  if (recipeFlow) return <RecipeFlow category={recipeFlow.category ?? category} initial={recipeFlow.initial} editing={recipeFlow.editing} template={recipeFlow.template} kind={recipeFlow.kind} addDraft={recipeFlow.addDraft}
    onBack={() => { setRecipeFlow(null); onDetailViewChange(false); }}
    onSaved={recipe => { if (recipe.kind === "saved_meal") { setSavedMeals(current => [recipe, ...current.filter(item => item.id !== recipe.id)]); setTab("all"); } else { setRecipes(current => [recipe, ...current.filter(item => item.id !== recipe.id)]); setRecipeTab("created"); } setRecipeFlow(null); onDetailViewChange(false); }}
    onAdd={async recipe => { await addRecipe(recipe, recipeFlow.category); setRecipeFlow(null); onDetailViewChange(false); }} />;
  const refreshRecent = async () => {
    const result = await api.request<{ data: Food[] }>("/meals/recent-foods");
    setRecentFoods(result.data);
  };
  const saveRecent = async (food: Food, nextCategory: string, servingId: string, quantity: number) => {
    const log = editingRecent?.recentLog;
    if (!log?.id || !log.date) return;
    setMenuBusy(true); setMenuError("");
    try {
      const replacement = food.id !== editingRecent?.id ? { foodId: food.id, expectedFoodId: editingRecent?.id } : {};
      await api.request(`/meals/${encodeURIComponent(log.id)}`, { method: "PUT", body: JSON.stringify({
        kind: "food", date: log.date, category: nextCategory, servingId, quantity, ...replacement,
      }) });
      await refreshRecent(); setEditingRecent(null); onDetailViewChange(false);
    } catch (err) { setMenuError(err instanceof Error ? err.message : "Could not update this food."); throw err; }
    finally { setMenuBusy(false); }
  };
  const openMenu = (menu: NonNullable<typeof itemMenu>) => { setItemMenu(menu); setConfirmRemove(false); setMenuError(""); };
  const editItem = () => {
    if (!itemMenu) return;
    if (itemMenu.kind === "recent" && itemMenu.food?.recentLog?.id) {
      setEditingRecent(itemMenu.food); setItemMenu(null); setMenuError(""); onDetailViewChange(true); return;
    }
    if (itemMenu.recipe) {
      setRecipeFlow({ initial: itemMenu.recipe, kind: itemMenu.kind === "saved" ? "saved_meal" : "recipe", editing: true });
      setItemMenu(null); onDetailViewChange(true);
    }
  };
  const removeItem = async () => {
    if (!itemMenu || menuBusy) return;
    setMenuBusy(true); setMenuError("");
    try {
      if (itemMenu.kind === "recent") {
        const log = itemMenu.food?.recentLog;
        if (!log?.id || !log.date) throw new Error("This entry cannot be removed.");
        await api.request(`/reports/nutrition/meals/${encodeURIComponent(log.id)}?date=${encodeURIComponent(log.date)}`, { method: "DELETE" });
        await refreshRecent();
      } else {
        const id = itemMenu.recipe?.id;
        if (!id) throw new Error("This item cannot be removed.");
        await api.request(`/recipes/${encodeURIComponent(id)}`, { method: "DELETE" });
        setRecipes(current => current.filter(item => item.id !== id));
        setSavedMeals(current => current.filter(item => item.id !== id));
      }
      setItemMenu(null); setConfirmRemove(false);
    } catch (err) { setMenuError(err instanceof Error ? err.message : "Could not remove this item."); }
    finally { setMenuBusy(false); }
  };
  if (editingRecent) return <FoodDetailEntry food={editingRecent} category={editingRecent.recentLog?.category ?? category}
    categories={[...new Set([...categories, editingRecent.recentLog?.category ?? category])]}
    initialServing={editingRecent.recentLog?.serving} actionLabel="Save changes" onAdd={saveRecent}
    onBack={() => { if (!menuBusy) { setEditingRecent(null); setMenuError(""); onDetailViewChange(false); } }} />;
  if (selected) return <FoodDetailEntry food={selected} categories={categories} category={category}
    onDone={() => { setSelected(null); setTierGroup(null); onDetailViewChange(false); onFoodDone(); }}
    onBack={() => { setSelected(null); onDetailViewChange(tierGroup !== null); }}
    onAdd={async (food, selectedCategory, servingId, quantity, requestId) => {
      const result = await onAdd(food, selectedCategory, servingId, quantity, requestId);
      setAdded(current => ({ ...current, [food.id]: result.calories }));
    }} />;
  if (tierGroup) return <FoodTierView group={tierGroup} onBack={() => { setTierGroup(null); onDetailViewChange(false); }} onFood={food => setSelected(food)} />;
  if (planDetail) return <div className="h-full min-h-0 overflow-y-auto bg-canvas px-4 pt-4 pb-5"><div className="mx-auto w-full max-w-[450px]">
    <DietPlanView selected={planDetail} onSelect={id => { setPlanDetail(id); if (!id) onDetailViewChange(false); }} added={added} adding={adding}
      onAdd={(meal, recipe) => addRecipe(recipe, meal, `plan:${recipe.name}`)} onReview={() => {}} />
  </div></div>;

  const normalized = normalizeFoodSearch(query);
  const currentFoods = loadedQuery === query.trim() ? foods : [];
  const names = (food: Food) => [foodDisplayName(food.name, food.brand).name, food.name, ...(food.aliases ?? []), food.brand ?? "", food.barcode ?? ""];
  const words = normalized.split(/\s+/).filter(Boolean);
  const matchesQuery = (food: Food) => {
    const text = normalizeFoodSearch(names(food).join(" "));
    return words.every(word => text.includes(word));
  };
  const exactMatch = currentFoods.some(food => names(food).some(name => normalizeFoodSearch(name) === normalized));
  const completeFoodWord = words.length === 1 && currentFoods.some(food => {
    const first = normalizeFoodSearch(foodDisplayName(food.name, food.brand).name).match(/^[\p{L}\p{N}]+/u)?.[0];
    return first === words[0] || first === `${words[0]}s` || first === `${words[0]}es` ||
      food.name.split(/[,;]/).some(part => normalizeFoodSearch(part) === normalized);
  });
  const showResults = !!normalized && (committed || exactMatch || completeFoodWord || currentFoods.some(food => food.brand) || (words.length > 1 && normalized.length >= 5));
  const suggestionCandidates = [...new Set(currentFoods.flatMap(food => {
    const parts = food.name.split(",").map(part => part.trim());
    const shortNames = [foodDisplayName(food.name, food.brand).name, ...(food.aliases ?? []), ...parts];
    if (parts.length > 1 && /^(bread|cake|chips|pudding|flour)$/i.test(parts[0]) && /^\p{L}+[\p{L}\p{N}-]*$/u.test(parts[1])) shortNames.push(`${parts[1]} ${parts[0]}`);
    if (!shortNames.some(name => words.every(word => normalizeFoodSearch(name).includes(word)))) shortNames.push(food.name);
    if (food.barcode) shortNames.push(food.barcode);
    return shortNames;
  }).map(normalizeFoodSearch)
    .filter(name => name && name.length <= 100 && words.every(word => name.includes(word))))]
    .sort((a, b) => Number(b.startsWith(normalized)) - Number(a.startsWith(normalized)) || a.length - b.length || a.localeCompare(b));
  const suggestionRoot = suggestionCandidates[0]?.split(/\s+/)[0];
  const suggestions = suggestionCandidates
    .sort((a, b) => Number(!!suggestionRoot && b.startsWith(suggestionRoot)) - Number(!!suggestionRoot && a.startsWith(suggestionRoot)) || a.length - b.length || a.localeCompare(b))
    .filter((name, index, all) => !(name.endsWith("s") && !name.includes(" ") && all.includes(name.slice(0, -1)) && all.indexOf(name.slice(0, -1)) < index))
    .slice(0, 5);
  const matchingRecent = recentFoods.filter(matchesQuery);
  const addedValues = Object.values(added);

  async function addRecipe(recipe: Recipe | RecipeDraft, selectedCategory?: string, entryKey?: string) {
    const key = entryKey ?? ("id" in recipe && recipe.id ? `recipe:${recipe.id}` : `suggested:${recipe.name}`);
    if (addingRef.current || Object.hasOwn(added, key)) return;
    addingRef.current = true; setAdding(key); setAddError("");
    const requestId = requests.current[key] ??= createRequestId();
    try {
      const result = await onQuickRecipe(recipe, requestId, selectedCategory);
      setAdded(current => ({ ...current, [key]: result.calories })); delete requests.current[key];
    } catch (err) { const message = err instanceof Error ? err.message : "Could not add this recipe."; setAddError(message); throw err; }
    finally { addingRef.current = false; setAdding(null); }
  }
  const quickAdd = async (food: Food) => {
    if (addingRef.current || Object.hasOwn(added, food.id)) return;
    const serving = food.recentLog?.serving;
    if (food.brand && !serving) { setSelected(food); onDetailViewChange(true); return; }
    const unit = serving?.id ?? (food.basisUnit === "g" ? "g" : food.basisUnit === "ml" ? "ml" : null);
    if (!unit) { setSelected(food); onDetailViewChange(true); return; }
    const quantity = serving?.quantity ?? 100;
    addingRef.current = true; setAdding(food.id); setAddError("");
    const requestId = requests.current[food.id] ??= createRequestId();
    try {
      const result = await onQuickAdd(food, unit, quantity, requestId);
      setAdded(current => ({ ...current, [food.id]: result.calories }));
      delete requests.current[food.id];
    } catch (err) { setAddError(err instanceof Error ? err.message : "Could not add this food."); }
    finally { addingRef.current = false; setAdding(null); }
  };

  const foodRow = (food: Food, recent = false) => {
    const display = foodDisplayName(food.name, food.brand);
    const brand = food.brand && !display.description.split(", ").some(part => part.toLocaleLowerCase() === food.brand!.toLocaleLowerCase()) ? food.brand : null;
    const serving = recent ? food.recentLog?.serving : null;
    const servingLabel = serving ? (["g", "ml", "kg", "oz", "lb"].includes(serving.label) ? `${serving.quantity} ${serving.label}` : `${serving.quantity === 1 ? "" : `${serving.quantity} × `}${serving.label}`) : "";
    const description = servingLabel || [display.description, brand, food.id.includes(":") ? food.source : null, food.basisUnit === "g" ? "per 100 g" : food.basisUnit === "ml" ? "per 100 ml" : "basis unavailable"].filter(Boolean).join(" · ");
    const calories = recent && food.recentLog ? food.recentLog.calories : food.nutrients.calories;
    const isAdded = Object.hasOwn(added, food.id);
    return <div key={food.id} className="flex min-h-[60px] w-full min-w-0 items-center gap-2 bg-surface p-2 pl-3 text-ink">
    <button type="button" title={food.name} onClick={() => { setSelected(food); onDetailViewChange(true); }} className="min-w-0 flex-1 text-left">
      <span className="block truncate text-[13px] font-semibold">{display.name}</span>
      {recent ? <span className="mt-0.5 block truncate text-[11px] text-muted"><strong className="text-ink">{calories === null ? "N/A" : `${Math.round(calories).toLocaleString()} kcal`}</strong>{servingLabel && ` · ${servingLabel}`}</span>
        : <span className="mt-0.5 block truncate text-[11px] text-muted">{description}</span>}
    </button>
    {!recent && <span className="shrink-0 text-[11px] font-semibold">{calories === null ? "N/A" : `${Math.round(calories).toLocaleString()} kcal`}</span>}
    <button type="button" disabled={isAdded || adding !== null} aria-label={`${isAdded ? "Added" : "Add"} ${display.name}`} onClick={event => { event.stopPropagation(); void quickAdd(recent ? food : { ...food, recentLog: undefined }); }}
      className={`grid min-h-10 min-w-[48px] shrink-0 place-items-center px-2 text-xs font-semibold ${isAdded ? "bg-soft text-ink" : "bg-action text-on-bright"} disabled:opacity-80`}>{isAdded ? "Added" : adding === food.id ? "Adding…" : "Add"}</button>
    {recent && food.recentLog?.id && <button type="button" aria-label={`Options for ${display.name}`} onClick={event => { event.stopPropagation(); openMenu({ kind: "recent", food }); }} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={17} /></button>}
  </div>;
  };

  return <div className="flex h-full min-h-0 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
    <div className="mx-auto grid w-full min-w-0 max-w-[480px] grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-4 pb-5">
    <header className="flex min-h-11 items-center gap-3">
      <BackButton onClick={onBack} />
      <h1 className="text-xl font-bold">Add to {category}</h1>
    </header>
    <form onSubmit={event => { event.preventDefault(); if (query.trim()) { setOffset(0); setCommitted(true); } }} className="flex min-w-0 items-center gap-2 bg-surface px-3 focus-within:outline-2 focus-within:outline-accent">
      {!query && <Search size={17} className="shrink-0 text-muted" aria-hidden="true" />}
      <label className="sr-only" htmlFor="food-search-input">Search foods</label>
      <input ref={inputRef} id="food-search-input" enterKeyHint="search" className="min-h-12 w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted" placeholder="Search food or dish" value={query} maxLength={100} onChange={event => {
        const value = event.target.value;
        setTab("all"); setOffset(0); setCommitted(!!value.trim()); setQuery(value);
      }} />
      {query && <button type="button" aria-label="Clear search" className="grid size-9 shrink-0 place-items-center text-ink" onClick={() => { setQuery(""); setOffset(0); setCommitted(false); inputRef.current?.focus(); }}><X size={16} /></button>}
      <BarcodeScanner onScan={code => { setTab("all"); setOffset(0); setCommitted(true); setQuery(code); }} />
    </form>

    <div className="meal-picker-tabs grid min-w-0 grid-cols-[0.7fr_1.2fr_0.95fr_1fr] gap-1.5" aria-label="Food categories">
      <button type="button" aria-pressed={tab === "all"} onClick={() => { setTab("all"); setCommitted(false); setOffset(0); }} className={`min-h-10 min-w-0 rounded-full px-1 text-[10px] font-semibold ${tab === "all" ? "bg-action text-on-bright" : "bg-surface text-ink"}`}>All</button>
      <button type="button" aria-pressed={tab === "recipes"} onClick={() => { setTab("recipes"); setQuery(""); setOffset(0); }} className={`min-h-10 min-w-0 rounded-full px-1 text-[10px] font-semibold ${tab === "recipes" ? "bg-action text-on-bright" : "bg-surface text-ink"}`}>Quick recipes</button>
      <button type="button" aria-pressed={tab === "plan"} onClick={() => { setTab("plan"); setQuery(""); setOffset(0); }} className={`min-h-10 min-w-0 rounded-full px-1 text-[10px] font-semibold ${tab === "plan" ? "bg-action text-on-bright" : "bg-surface text-ink"}`}>Diet plan</button>
      <button type="button" aria-pressed={tab === "tier"} onClick={() => { setTab("tier"); setQuery(""); setOffset(0); }} className={`min-h-10 min-w-0 rounded-full px-1 text-[10px] font-semibold ${tab === "tier" ? "bg-action text-on-bright" : "bg-surface text-ink"}`}>S-tier food</button>
    </div>

    {tab === "plan" && <DietPlanView selected={null} onSelect={id => { setPlanDetail(id); if (id) onDetailViewChange(true); }} added={added} adding={adding} onAdd={(meal: string, recipe: RecipeDraft) => addRecipe(recipe, meal, `plan:${recipe.name}`)}
      onReview={(meal, text) => { setRecipeFlow({ category: meal, addDraft: true, template: { name: `${meal} plan`, ingredients: text.split(/[,;\n]+/).map(item => item.trim()).filter(Boolean).slice(0, 30), instructions: [] } }); onDetailViewChange(true); }} />}

    {tab === "tier" && <section aria-label="Food categories" className="grid grid-cols-2 gap-2">{foodGroups.filter(group => `${group.name} ${group.examples}`.toLocaleLowerCase().includes(normalized)).map(group => <button key={group.name} type="button" onClick={() => { setTierGroup(group); onDetailViewChange(true); }} className="flex min-h-[90px] min-w-0 flex-col justify-center bg-surface p-3 text-left text-ink hover:bg-soft"><strong className="block text-sm">{group.name}</strong><span className="mt-1 block text-xs text-muted">{group.examples}</span></button>)}</section>}

    {tab === "recipes" && <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5" aria-label="Quick recipes">
      <div className="grid grid-cols-2 gap-1 bg-surface p-1 text-center text-sm font-semibold">
        <button type="button" aria-pressed={recipeTab === "suggested"} onClick={() => setRecipeTab("suggested")} className={`min-h-11 ${recipeTab === "suggested" ? "bg-action text-on-bright" : "text-ink"}`}>Suggested</button>
        <button type="button" aria-pressed={recipeTab === "created"} onClick={() => setRecipeTab("created")} className={`min-h-11 ${recipeTab === "created" ? "bg-action text-on-bright" : "text-ink"}`}>Create recipe</button>
      </div>
      {recipeError && <p role="alert" className="text-sm text-red-400">{recipeError}</p>}
      {recipesLoading && <p role="status" className="text-xs text-muted">Loading recipes…</p>}
      {recipeTab === "suggested" && <>
        <p className="text-xs text-muted">Nutrition is calculated from the listed ingredient amounts. Open a recipe to review them.</p>
        <div className="grid gap-2">{suggestedRecipes.filter(recipe => recipe.name.toLocaleLowerCase().includes(normalized) || recipe.ingredients.some(item => item.original.toLocaleLowerCase().includes(normalized))).map(recipe => {
          const key = `suggested:${recipe.name}`, isAdded = Object.hasOwn(added, key);
          return <div key={key} className="flex min-h-[60px] min-w-0 items-center gap-2 bg-surface p-2 pl-3 text-ink">
            <button type="button" onClick={() => openQuickRecipe(suggestedRecipeKey(recipe.name), category, async detail => { await addRecipe(detail); })} className="min-w-0 flex-1 text-left"><strong className="block truncate text-sm">{recipe.name}</strong><span className="block truncate text-[11px] text-muted">{recipe.ingredients.map(item => item.original).join(", ")}</span></button>
            <button type="button" aria-label={`${isAdded ? "Added" : "Add"} ${recipe.name}`} disabled={isAdded || adding !== null} onClick={() => void addRecipe(recipe).catch(() => {})} className={`min-h-10 min-w-12 shrink-0 px-2 text-xs font-semibold ${isAdded ? "bg-soft text-ink" : "bg-action text-on-bright"}`}>{isAdded ? "Added ✓" : adding === key ? "Adding…" : "Add"}</button>
          </div>;
        })}</div>
      </>}
      {recipeTab === "created" && <>
        {!recipesLoading && !recipeError && !recipes.length && <div className="grid min-h-52 place-content-center text-center"><h2 className="text-lg font-bold">No recipes yet</h2><p className="mt-1 text-xs text-muted">Recipes you create will show here.</p></div>}
        <div className="grid min-w-0 gap-2">{recipes.filter(recipe => recipe.name.toLocaleLowerCase().includes(normalized)).map(recipe => {
          const key = `recipe:${recipe.id}`, isAdded = Object.hasOwn(added, key);
          return <div key={recipe.id} className="grid min-h-[60px] min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 bg-surface p-2 pl-3 text-ink">
            <button type="button" onClick={() => recipe.id && openQuickRecipe(savedRecipeKey(recipe.id), category, async detail => { await addRecipe(detail); })} className="min-w-0 text-left"><strong className="block truncate text-sm">{recipe.name}</strong><span className="block truncate text-[11px] text-muted">{recipe.servings} {recipe.servings === 1 ? "serving" : "servings"} · {recipe.ingredients.map(item => item.original).join(", ")}</span><span className="block text-[11px] font-semibold">{recipe.perServing.calories == null ? "N/A" : `${Math.round(recipe.perServing.calories).toLocaleString()} kcal`}</span></button>
            <button type="button" aria-label={`${isAdded ? "Added" : "Add"} ${recipe.name}`} disabled={isAdded || adding !== null} onClick={() => void addRecipe(recipe).catch(() => {})} className={`min-h-10 min-w-12 px-2 text-xs font-semibold ${isAdded ? "bg-soft text-ink" : "bg-action text-on-bright"}`}>{isAdded ? "Added ✓" : adding === key ? "Adding…" : "Add"}</button>
            <button type="button" aria-label={`Options for ${recipe.name}`} onClick={() => openMenu({ kind: "recipe", recipe })} className="grid size-9 place-items-center text-ink hover:bg-soft"><MoreVertical size={17} /></button>
          </div>;
        })}</div>
        <button type="button" onClick={() => { setRecipeFlow({}); onDetailViewChange(true); }} className="min-h-12 w-full bg-action px-5 text-sm font-bold text-on-bright">+ Create recipe</button>
      </>}
    </section>}

    {tab === "all" && !query.trim() && <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="saved-meals-title">
      <div className="flex items-center justify-between gap-2"><h2 id="saved-meals-title" className="text-[15px] font-bold">Saved meals</h2><button type="button" onClick={() => { setRecipeFlow({ kind: "saved_meal" }); onDetailViewChange(true); }} className="min-h-10 px-2 text-xs font-semibold text-accent">+ New meal</button></div>
      {savedLoading ? <p role="status" className="text-xs text-muted">Loading saved meals…</p> : savedError ? <p role="alert" className="text-xs text-red-400">{savedError}</p> : !savedMeals.length ? <p className="text-xs text-muted">Meals you save will appear here.</p> : <div className="grid min-w-0 gap-2">{savedMeals.slice(0, showAllSaved ? undefined : 3).map(meal => {
        const key = `recipe:${meal.id}`, isAdded = Object.hasOwn(added, key);
        return <div key={meal.id} className="grid min-h-[60px] w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 bg-surface p-2 pl-3 text-ink">
          <button type="button" onClick={() => { setRecipeFlow({ initial: meal, kind: "saved_meal" }); onDetailViewChange(true); }} className="min-w-0 overflow-hidden text-left">
            <strong className="block truncate text-sm">{meal.name}</strong>
            <span className="block truncate text-[11px] text-muted"><strong className="text-ink">{meal.perServing.calories == null ? "N/A" : `${Math.round(meal.perServing.calories).toLocaleString()} kcal`}</strong> · {meal.ingredients.map(item => item.original).join(", ")}</span>
          </button>
          <button type="button" aria-label={`${isAdded ? "Added" : "Add"} ${meal.name}`} disabled={isAdded || adding !== null} onClick={() => void addRecipe(meal).catch(() => {})} className={`min-h-10 min-w-[48px] shrink-0 px-2 text-xs font-semibold ${isAdded ? "bg-soft text-ink" : "bg-action text-on-bright"}`}>{isAdded ? "Added" : adding === key ? "Adding…" : "Add"}</button>
          <button type="button" aria-label={`Options for ${meal.name}`} onClick={() => openMenu({ kind: "saved", recipe: meal })} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={17} /></button>
        </div>;
      })}</div>}
      {savedMeals.length > 3 && <button type="button" onClick={() => setShowAllSaved(value => !value)} className="min-h-10 text-center text-xs font-semibold text-accent">{showAllSaved ? "Show less" : "View all"}</button>}
    </section>}

    {tab === "all" && !query.trim() && <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="recent-foods-title">
      <h2 id="recent-foods-title" className="text-[15px] font-bold">Recently logged</h2>
      {recentLoading ? <p role="status" className="text-xs text-muted">Loading recent foods…</p>
        : recentError ? <p className="text-xs text-muted">Recent foods are unavailable.</p>
        : recentFoods.length ? <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">{recentFoods.map(food => foodRow(food, true))}</div>
        : <p className="text-xs text-muted">Foods you log will appear here.</p>}
    </section>}

    {tab === "all" && !!normalized && !showResults && <>
      <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1" aria-labelledby="suggested-searches-title">
        <h2 id="suggested-searches-title" className="mb-2 text-[15px] font-bold">Suggested searches</h2>
        {loading && <p role="status" className="text-xs text-muted">Finding suggestions…</p>}
        {searchError && <p role="alert" className="text-sm text-red-400">{searchError}</p>}
        {!loading && !searchError && !suggestions.length && <p className="text-xs text-muted">No suggestions found. Press Enter to search.</p>}
        {!loading && suggestions.map(suggestion => <button key={suggestion} type="button" className="flex min-h-12 min-w-0 items-center gap-3 border-b border-line py-2 text-left text-[13px] font-semibold text-ink" onClick={() => { setQuery(suggestion); setOffset(0); setCommitted(true); }}>
          <Search size={15} className="shrink-0 text-action" aria-hidden="true" /><span className="truncate">{suggestion}</span>
        </button>)}
        {!loading && !!suggestions.length && <button type="button" onClick={() => { setOffset(0); setCommitted(true); }} className="min-h-10 text-left text-xs font-semibold text-action">See all results</button>}
      </section>
      {matchingRecent.length > 0 && <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="matching-recent-title">
        <h2 id="matching-recent-title" className="text-[15px] font-bold">From your recent logs</h2>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">{matchingRecent.map(food => foodRow(food, true))}</div>
      </section>}
    </>}

    {tab === "all" && showResults && <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="food-results-title">
      <h2 id="food-results-title" className="text-[15px] font-bold">Search results</h2>
      {loading && <p role="status" className="text-xs text-muted">Searching foods…</p>}
      {searchError && <p role="alert" className="text-sm text-red-400">{searchError}</p>}
      {!loading && !searchError && foods.length === 0 && <div className="grid gap-2">
        <p className="text-sm text-muted">{isBarcode(query.trim()) ? "This barcode was not found in the local catalog. Try searching by product name." : "No foods found. Try another name."}</p>
        {isBarcode(query.trim()) && <button type="button" onClick={onManual} className="min-h-10 bg-surface px-3 text-left text-sm font-semibold text-accent">Enter food manually</button>}
      </div>}
      {!loading && <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">{currentFoods.slice(0, 30).map(food => foodRow(food))}</div>}
      {!loading && total > 30 && <nav aria-label="Food search pages" className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button type="button" disabled={offset === 0} onClick={() => setOffset(current => Math.max(0, current - 30))}
          className="min-h-10 w-full max-w-28 justify-self-start border border-line bg-transparent px-2 text-xs font-semibold text-ink hover:bg-soft disabled:cursor-not-allowed disabled:text-muted disabled:opacity-60">‹ Previous</button>
        <span className="text-center text-xs whitespace-nowrap text-muted">{offset + 1}–{Math.min(offset + 30, total)} of {total.toLocaleString()}</span>
        <button type="button" disabled={offset + 30 >= total} onClick={() => setOffset(current => current + 30)}
          className="min-h-10 w-full max-w-28 justify-self-end bg-action px-2 text-xs font-semibold text-on-bright hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-soft disabled:text-muted">Next ›</button>
      </nav>}
    </section>}
    <Dialog open={itemMenu !== null} onOpenChange={open => { if (!open && !menuBusy) setItemMenu(null); }} title="Item options" popup squarePopup hideHeader contentClassName="!mt-0" className="meal-picker-page meal-options-sheet !rounded-none !border-0 !bg-surface !text-ink">
      {itemMenu && <div className="grid gap-2">
        <strong className="break-words pb-1 text-base">{itemMenu.recipe?.name ?? itemMenu.food?.name}</strong>
        {confirmRemove ? <>
          <p className="text-sm text-muted">{itemMenu.kind === "recent" ? "Remove this entry from your diary?" : "Remove this saved item?"}</p>
          <button type="button" disabled={menuBusy} onClick={() => void removeItem()} className="min-h-12 bg-action text-sm font-bold text-on-bright">{menuBusy ? "Removing…" : "Confirm remove"}</button>
        </> : <>
          <button type="button" onClick={editItem} disabled={itemMenu.kind === "recent" && !itemMenu.food?.recentLog?.id} className="min-h-12 bg-soft text-sm font-semibold text-ink disabled:opacity-50">Edit</button>
          <button type="button" onClick={() => setConfirmRemove(true)} className="min-h-12 bg-soft text-sm font-semibold text-ink">Remove</button>
        </>}
        {menuError && <p role="alert" className="text-sm text-red-400">{menuError}</p>}
        <button type="button" disabled={menuBusy} onClick={() => setItemMenu(null)} className="min-h-12 bg-transparent text-sm font-semibold text-accent">Cancel</button>
      </div>}
    </Dialog>
    {addError && <p role="alert" className="text-sm text-red-400">{addError}</p>}
    {tab === "all" && (!normalized || showResults) && <button type="button" onClick={onManual} className="flex min-h-12 items-center justify-between bg-accent-soft px-4 text-left text-sm font-semibold text-ink">{showResults ? "Can’t find your food?" : "Enter a meal manually"}<ArrowRight size={17} aria-hidden="true" /></button>}
    </div>
    </div>
    {addedValues.length > 0 && <div className="shrink-0 bg-action px-4 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] text-on-bright">
      <div className="mx-auto flex min-h-11 w-full max-w-[448px] items-center justify-between gap-3">
        <span className="text-sm font-semibold">{addedValues.length} {addedValues.length === 1 ? "item" : "items"} · {addedValues.some(value => value === null) ? "Calories incomplete" : `${Math.round(addedValues.reduce<number>((sum, value) => sum + (value ?? 0), 0)).toLocaleString()} kcal`}</span>
        <button type="button" onClick={onDone} disabled={adding !== null} className="min-h-10 min-w-20 bg-white px-4 text-sm font-semibold text-[#171b2d] disabled:opacity-60">Done</button>
      </div>
    </div>}
  </div>;
};
