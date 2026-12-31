import { createRequestId } from "../../lib/uuid";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Flame, MoreVertical, Plus, X } from "lucide-react";
import { CalendarDatePicker, shiftDay, weekStart, dateObject } from "../../components/common/CalendarDatePicker";
import { useLanguage } from "../../lib/language";
import { useReportDate, useToday } from "../../lib/date-context";
import { useApi } from "../../lib/api-context";
import { notify } from "../../lib/notifications";
import { Feedback } from "../../components/common/Feedback";
import { Dialog, DialogTheme } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Field } from "../../components/common/Field";
import { FoodSearch, type Food } from "./FoodSearch";
import { WeightSummary } from "./WeightSummary";
import { FoodDetailEntry } from "./FoodDetailRoute";
import { useMealSearchRoute } from "./SectionFoodSearch";
import type { Recipe } from "./RecipeFlow";
import type { RecipeDraft } from "./suggested-recipes";
import { foodDisplayName } from "./food-name";
import { NutritionGoals } from "./NutritionGoals";
import { nutrientFields, type Nutrition } from "./NutritionSection";

const defaultCategories = ["Breakfast", "Lunch", "Dinner", "Snacks"];
const mealCalorieShares: Record<string, number> = { Breakfast: 0.25, Lunch: 0.35, Dinner: 0.30, Snacks: 0.10 };

function mealCalorieTargets(goal: number | null) {
  if (goal === null) return new Map<string, number>();
  const total = Math.round(goal);
  const portions = Object.entries(mealCalorieShares).map(([category, share]) => {
    const exact = total * share;
    const calories = Math.floor(exact);
    return { category, calories, fraction: exact - calories };
  }).sort((a, b) => b.fraction - a.fraction);
  // Assign the leftover calories to the largest fractions so the targets add up.
  const leftover = total - portions.reduce((sum, portion) => sum + portion.calories, 0);
  return new Map(portions.map(({ category, calories }, index) => [category, calories + (index < leftover ? 1 : 0)]));
}

type Category = string;
type Meal = Omit<Nutrition, "date" | "waterMl"> & {
  id: string; name: string; category: Category; foodId?: string | null; grams: number | null; volumeMl: number | null;
  serving: { id?: string; label: string; quantity: number } | null;
  nutritionSnapshot?: { source?: string } | null;
  micronutrients: Record<string, number | null> | null; missingNutrients: string[] | null;
};
type Report = { dailyNutrition: Nutrition; nutritionHistory: { entries: Nutrition[] } };
const mealFields = nutrientFields.filter(field => field.key !== "waterMl");
const servingText = (serving: { label: string; quantity: number }) => {
  if (["g", "ml", "kg", "oz", "lb"].includes(serving.label)) return `${serving.quantity} ${serving.label}`;
  const size = serving.label.match(/^(\d+(?:\.\d+)?\s+)?(extra small|extra large|small|medium|large)\s*\(/i);
  if (size) return `${Number(((Number(size[1] ?? 1) * serving.quantity)).toFixed(2))} ${size[2]}`;
  const label = serving.label;
  return `${serving.quantity === 1 ? "" : `${serving.quantity} × `}${label}`;
};

export const NutritionPage = () => {
  const { t, locale } = useLanguage();
  const { api } = useApi();
  const mealSearchRoute = useMealSearchRoute();
  const [date, setDate] = useReportDate();
  const today = useToday();
  const [report, setReport] = useState<Report | null>(null);
  const [calorieGoal, setCalorieGoal] = useState<number | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [weeklyStreak, setWeeklyStreak] = useState<{ weeks: number; loggedDates: string[] } | null>(null);
  const [previousMeals, setPreviousMeals] = useState<Meal[]>([]);
  const [previousError, setPreviousError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mealCategory, setMealCategory] = useState<Category | null>(null);
  useEffect(() => {
    if (mealSearchRoute.category) setMealCategory(mealSearchRoute.category);
  }, [mealSearchRoute.category]);
  const [categories, setCategories] = useState<string[]>(defaultCategories);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<string | null>(null);
  const [deleteCategoryError, setDeleteCategoryError] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState(false);
  const [foodDetailOpen, setFoodDetailOpen] = useState(false);
  const [manualMeal, setManualMeal] = useState(false);
  const [mealDraft, setMealDraft] = useState<Record<string, string>>({});
  const [mealError, setMealError] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [remove, setRemove] = useState<Meal | null>(null);
  const [mealActions, setMealActions] = useState<Meal | null>(null);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [editFood, setEditFood] = useState<Food | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editDraft, setEditDraft] = useState<Record<string, string>>({});
  const [saveMealItems, setSaveMealItems] = useState<Meal[] | null>(null);
  const [savedMealName, setSavedMealName] = useState("");
  const [savedMealError, setSavedMealError] = useState<string | null>(null);
  const [repeatError, setRepeatError] = useState<string | null>(null);
  const [repeating, setRepeating] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ id: string; name: string; category: string; date: string } | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const requestId = useRef(0);
  const previousRequestId = useRef(0);
  const categoryRequestId = useRef(0);
  const categorySubmitting = useRef(false);
  const savedMealRequest = useRef<string | null>(null);
  const savingMealSnapshot = useRef(false);
  const editRequestId = useRef(0);
  const deletingCategoryRef = useRef(false);
  const repeatingRef = useRef(false);
  const repeatRequests = useRef<Record<string, string>>({});
  const currentDateRef = useRef(date);
  currentDateRef.current = date;
  const load = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true); setError(null);
    try {
      const query = `?date=${encodeURIComponent(date)}`;
      const [progress, entries] = await Promise.all([
        api.request<{ data: Report }>(`/reports/progress${query}`),
        api.request<{ data: Meal[] }>(`/reports/nutrition/meals${query}`),
      ]);
      if (request !== requestId.current) return;
      setReport(progress.data); setMeals(entries.data);
    } catch (err) {
      if (request === requestId.current) setError(err instanceof Error ? err.message : "Could not load nutrition");
    } finally { if (request === requestId.current) setLoading(false); }
  }, [api, date]);
  useEffect(() => {
    setReport(null); setMeals([]); setUndo(null); setRepeatError(null); repeatRequests.current = {};
    void load();
    return () => { requestId.current++; };
  }, [load]);
  useEffect(() => {
    let active = true;
    setWeeklyStreak(null);
    api.request<{ data: { weeks: number; loggedDates: string[] } }>(`/reports/nutrition/streak?date=${date}`)
      .then(result => { if (active) setWeeklyStreak(result.data); })
      .catch(() => { if (active) setWeeklyStreak(null); });
    return () => { active = false; };
  }, [api, date, today, report]);

  const loadPrevious = useCallback(async () => {
    const request = ++previousRequestId.current;
    setPreviousError(null);
    try {
      const result = await api.request<{ data: Meal[] }>(`/reports/nutrition/meals?date=${encodeURIComponent(shiftDay(date, -1))}`);
      if (currentDateRef.current === date && request === previousRequestId.current) setPreviousMeals(result.data);
    } catch (err) {
      if (currentDateRef.current === date && request === previousRequestId.current) { setPreviousMeals([]); setPreviousError(err instanceof Error ? err.message : "Could not load yesterday's meals."); }
    }
  }, [api, date]);
  useEffect(() => { setPreviousMeals([]); void loadPrevious(); return () => { previousRequestId.current++; }; }, [loadPrevious]);
  useEffect(() => {
    if (!undo || mealCategory !== null || undoBusy) return;
    const timer = window.setTimeout(() => setUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undo, mealCategory, undoBusy]);

  const loadCategories = useCallback(async () => {
    const request = ++categoryRequestId.current;
    setCategoriesError(null);
    try {
      const result = await api.request<{ data: string[] }>("/meals/categories");
      if (request === categoryRequestId.current) setCategories(result.data);
    } catch (err) { if (request === categoryRequestId.current) setCategoriesError(err instanceof Error ? err.message : "Could not load meal categories."); }
  }, [api]);
  useEffect(() => { void loadCategories(); }, [loadCategories]);

  const createCategory = async (event: FormEvent) => {
    event.preventDefault();
    if (categorySubmitting.current) return;
    const name = categoryName.trim().replace(/\s+/g, " ");
    if (!name) { setCategoryError("Enter a category name."); return; }
    categorySubmitting.current = true;
    setCategorySaving(true); setCategoryError(null);
    try {
      const result = await api.request<{ data: { name: string } }>("/meals/categories", {
        method: "POST", body: JSON.stringify({ name }),
      });
      categoryRequestId.current++;
      setCategories(current => [...current, result.data.name]);
      setCategoryOpen(false); setCategoryName("");
      notify.success("Meal category added.");
    } catch (err) { setCategoryError(err instanceof Error ? err.message : "Could not add the category."); }
    finally { categorySubmitting.current = false; setCategorySaving(false); }
  };
  const removeCategory = async () => {
    if (!deleteCategory || deletingCategoryRef.current) return;
    deletingCategoryRef.current = true; setDeletingCategory(true); setDeleteCategoryError(null);
    try {
      const result = await api.request<{ data: { name: string; movedEntries: number } }>(`/meals/categories/${encodeURIComponent(deleteCategory)}`, { method: "DELETE" });
      categoryRequestId.current++;
      setCategories(current => current.filter(name => name !== result.data.name));
      if (undo?.category === result.data.name) setUndo(null);
      setDeleteCategory(null);
      await Promise.all([load(), loadPrevious()]);
      notify.success(result.data.movedEntries ? "Category deleted; its entries were moved to Snacks." : "Meal category deleted.");
    } catch (err) { setDeleteCategoryError(err instanceof Error ? err.message : "Could not delete the category."); }
    finally { deletingCategoryRef.current = false; setDeletingCategory(false); }
  };

  const openMeal = (category: Category) => {
    setMealDraft({ category, name: "", calories: "", protein: "", carbs: "", fat: "", fibre: "" });
    setMealError(null); setManualMeal(false); setFoodDetailOpen(false); setMealCategory(category);
    mealSearchRoute.open(category, () => { setMealCategory(null); setFoodDetailOpen(false); setManualMeal(false); });
  };
  const rememberAdded = (meal: Meal) => setUndo({ id: meal.id, name: meal.name, category: meal.category, date });
  const repeatMeal = async (category: Category) => {
    if (repeatingRef.current) return;
    repeatingRef.current = true; setRepeating(category); setRepeatError(null);
    const requestId = repeatRequests.current[category] ??= createRequestId();
    try {
      await api.request("/meals/repeat-yesterday", { method: "POST", body: JSON.stringify({ category, date, requestId }) });
      delete repeatRequests.current[category];
      if (currentDateRef.current === date) { setUndo(null); notify.success("Yesterday's meal added."); await load(); }
    } catch (err) { if (currentDateRef.current === date) setRepeatError(err instanceof Error ? err.message : "Could not repeat yesterday's meal."); }
    finally { repeatingRef.current = false; setRepeating(null); }
  };
  const undoLastAddition = async () => {
    if (!undo || undoBusy) return;
    setUndoBusy(true);
    try {
      await api.request(`/reports/nutrition/meals/${encodeURIComponent(undo.id)}?date=${encodeURIComponent(undo.date)}`, { method: "DELETE" });
      setUndo(null); await load();
    } catch (err) { notify.error(err instanceof Error ? err.message : "Could not undo the addition."); }
    finally { setUndoBusy(false); }
  };
  const saveMeal = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setMealError(null);
    try {
      const result = await api.request<{ data: Meal }>(`/reports/nutrition/meals?date=${date}`, { method: "POST", body: JSON.stringify({
        category: mealDraft.category, name: mealDraft.name.trim(),
        ...Object.fromEntries(mealFields.map(({ key }) => [key, Number(mealDraft[key] || 0)])),
      }) });
      rememberAdded(result.data); setMealCategory(null); mealSearchRoute.close(); await load();
    } catch (err) { setMealError(err instanceof Error ? err.message : t("Could not save nutrition")); }
    finally { setSaving(false); }
  };
  const addFood = async (food: Food, category: Category, servingId: string, quantity: number, requestId: string) => {
    setSaving(true); setMealError(null);
    try {
      const result = await api.request<{ data: Meal }>("/meals/add-food", {
        method: "POST", body: JSON.stringify({ category, foodId: food.id, date, servingId, quantity, requestId }),
      });
      rememberAdded(result.data); void load();
      return { calories: result.data.missingNutrients?.includes("calories") ? null : result.data.calories };
    } catch (err) { setMealError(err instanceof Error ? err.message : t("Could not save nutrition")); throw err; }
    finally { setSaving(false); }
  };
  const quickAddFood = async (food: Food, servingId: string, quantity: number, requestId: string) => {
    const result = await api.request<{ data: Meal }>("/meals/add-food", {
      method: "POST", body: JSON.stringify({ category: mealCategory, foodId: food.id, date, servingId, quantity, requestId }),
    });
    rememberAdded(result.data);
    void load();
    return { calories: result.data.missingNutrients?.includes("calories") ? null : result.data.calories };
  };
  const quickAddRecipe = async (recipe: Recipe | RecipeDraft, requestId: string, selectedCategory?: string) => {
    const savedId = "id" in recipe ? recipe.id : undefined;
    const path = savedId ? `/recipes/${encodeURIComponent(savedId)}/add-to-meal` : "/recipes/log";
    const details = savedId ? {} : { name: recipe.name, servings: recipe.servings, instructions: recipe.instructions,
      ingredients: recipe.ingredients.map(({ original, foodId, servingId, quantity }) => ({ original, foodId, servingId, quantity })) };
    const result = await api.request<{ data: Meal }>(path, { method: "POST", body: JSON.stringify({ ...details, category: selectedCategory ?? mealCategory, date, requestId }) });
    rememberAdded(result.data);
    void load();
    return { calories: result.data.missingNutrients?.includes("calories") ? null : result.data.calories };
  };
  const deleteMeal = async () => {
    if (!remove) return;
    setSaving(true); setMealError(null);
    try {
      await api.request(`/reports/nutrition/meals/${encodeURIComponent(remove.id)}?date=${date}`, { method: "DELETE" });
      if (undo?.id === remove.id) setUndo(null);
      setRemove(null); notify.success(t("Meal removed")); await load();
    } catch (err) { setMealError(err instanceof Error ? err.message : t("Could not save nutrition")); }
    finally { setSaving(false); }
  };
  const closeEdit = () => {
    editRequestId.current++; setEditingMeal(null); setEditFood(null); setEditLoading(false); setMealError(null);
  };
  const openEdit = async (meal: Meal) => {
    setMealActions(null); setEditingMeal(meal); setEditFood(null); setMealError(null);
    setEditDraft({ category: meal.category, name: meal.name, quantity: String(meal.serving?.quantity ?? 1),
      ...Object.fromEntries(mealFields.map(field => [field.key, String(meal[field.key])])) });
    if (!meal.foodId) return;
    const request = ++editRequestId.current; setEditLoading(true);
    try {
      const result = await api.request<{ data: Food }>(`/foods/${encodeURIComponent(meal.foodId)}`);
      if (request === editRequestId.current) setEditFood(result.data);
    } catch (err) { if (request === editRequestId.current) setMealError(err instanceof Error ? err.message : "Could not load this food."); }
    finally { if (request === editRequestId.current) setEditLoading(false); }
  };
  const saveFoodEdit = async (food: Food, category: string, servingId: string, quantity: number) => {
    if (!editingMeal || saving) return;
    setSaving(true); setMealError(null);
    try {
      const replacement = food.id !== editingMeal.foodId ? { foodId: food.id, expectedFoodId: editingMeal.foodId } : {};
      await api.request(`/meals/${encodeURIComponent(editingMeal.id)}`, { method: "PUT", body: JSON.stringify({ kind: "food", date, category, servingId, quantity, ...replacement }) });
      if (undo?.id === editingMeal.id) setUndo(null);
      closeEdit(); await load(); notify.success("Meal updated.");
    } catch (err) { setMealError(err instanceof Error ? err.message : "Could not update this food."); throw err; }
    finally { setSaving(false); }
  };
  const saveOtherEdit = async (event: FormEvent) => {
    event.preventDefault(); if (!editingMeal || saving) return;
    const isRecipe = editingMeal.nutritionSnapshot?.source === "recipe";
    const payload = isRecipe ? { kind: "recipe", date, category: editDraft.category, quantity: Number(editDraft.quantity) }
      : { kind: "manual", date, category: editDraft.category, name: editDraft.name.trim(), ...Object.fromEntries(mealFields.map(field => [field.key, Number(editDraft[field.key])])) };
    setSaving(true); setMealError(null);
    try {
      await api.request(`/meals/${encodeURIComponent(editingMeal.id)}`, { method: "PUT", body: JSON.stringify(payload) });
      if (undo?.id === editingMeal.id) setUndo(null);
      closeEdit(); await load(); notify.success("Meal updated.");
    } catch (err) { setMealError(err instanceof Error ? err.message : "Could not update this meal."); }
    finally { setSaving(false); }
  };
  const saveCurrentMeal = async (event: FormEvent) => {
    event.preventDefault();
    if (!saveMealItems?.length || !savedMealName.trim() || savingMealSnapshot.current) return;
    savingMealSnapshot.current = true; setSaving(true); setSavedMealError(null);
    savedMealRequest.current ??= createRequestId();
    try {
      await api.request("/recipes/from-meals", { method: "POST", body: JSON.stringify({ name: savedMealName.trim(), mealIds: saveMealItems.map(item => item.id), requestId: savedMealRequest.current }) });
      setSaveMealItems(null); savedMealRequest.current = null; notify.success("Meal saved.");
    } catch (err) { setSavedMealError(err instanceof Error ? err.message : "Could not save the meal."); }
    finally { savingMealSnapshot.current = false; setSaving(false); }
  };
  const start = weekStart(date);
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const formatWeekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const formatFull = new Intl.DateTimeFormat(locale, { dateStyle: "full" });

  const loggedDays = new Set(weeklyStreak?.loggedDates ?? []);
  const visibleCategories = [...new Set([...categories, ...meals.map(meal => meal.category)])];
  const targets = mealCalorieTargets(calorieGoal);
  return <DialogTheme.Provider value="nutrition-unchanged"><div className="nutrition-page mx-auto grid w-full min-w-0 max-w-[760px] gap-3 pb-5">
    <section className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-end gap-2" aria-label={t("Weekly streak")}>
      <div className="flex min-h-10 flex-col items-center justify-center gap-1 px-0.5 text-accent">
        <Flame size={20} aria-hidden="true" />
        <span className="whitespace-nowrap text-[10px] font-semibold">{weeklyStreak ? `${weeklyStreak.weeks.toLocaleString(locale)} ${t(weeklyStreak.weeks === 1 ? "week" : "weeks")}` : "—"}</span>
      </div>
      <div className="grid min-w-0 grid-cols-7 gap-1">
        {days.map(day => {
          const selected = day === date;
          const logged = loggedDays.has(day);
          return <button key={day} type="button" aria-label={`${formatFull.format(dateObject(day))}${logged ? ", food logged" : ""}${selected ? ", tap again to choose another date" : ""}`}
            aria-pressed={selected} aria-current={day === today ? "date" : undefined}
            onClick={() => { if (selected) setDateOpen(true); else setDate(day); }} className="flex min-h-11 min-w-0 flex-col items-center justify-end gap-1 text-[10px]">
            <span className={selected ? "font-bold text-ink" : "text-muted"}>{formatWeekday.format(dateObject(day))}</span>
            <span aria-hidden="true" className={`grid aspect-square w-full max-w-10 place-items-center text-xs font-semibold ${selected ? "bg-action text-on-bright" : logged ? "bg-accent-soft text-accent" : "bg-surface text-muted"}`}>{dateObject(day).toLocaleDateString(locale, { day: "numeric" })}</span>
          </button>;
        })}
      </div>
    </section>
    {error && <><Feedback error={error} /><Button variant="outline" onClick={() => void load()}>{t("Try again")}</Button></>}
    {loading && !report && <Feedback loading />}
    {report && <>
      <NutritionGoals intake={report.dailyNutrition} onCalorieGoal={setCalorieGoal} compact />
      <Link to="/insights/nutrition" className="flex min-h-12 items-center justify-between gap-2 bg-surface px-3 text-sm font-bold text-ink no-underline hover:bg-soft">
        {t("Insights")}<ArrowRight size={16} className="text-accent" aria-hidden="true" />
      </Link>
      <section className="grid gap-2" aria-label={t("Meals")}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">{t("Meals")}</h2>
          <button type="button" onClick={() => { setCategoryName(""); setCategoryError(null); setCategoryOpen(true); }} aria-label="Add meal category" className="grid size-11 place-items-center hover:bg-surface"><Plus size={19} aria-hidden="true" /></button>
        </div>
        {categoriesError && <p role="alert" className="text-xs text-muted">{categoriesError} <button type="button" onClick={() => void loadCategories()} className="underline">Try again</button></p>}
        {previousError && <p role="alert" className="text-xs text-muted">Yesterday's meals are unavailable. <button type="button" onClick={() => void loadPrevious()} className="underline">Try again</button></p>}
        {repeatError && <p role="alert" className="text-xs text-red-400">{repeatError}</p>}
        <div className="grid gap-1.5">{visibleCategories.map(category => {
          const items = meals.filter(meal => meal.category === category);
          const previous = previousMeals.filter(meal => meal.category === category);
          const mealCalories = items.reduce((sum, item) => sum + item.calories, 0);
          const recommended = targets.get(category) ?? null;
          return <div key={category} className="min-w-0 bg-surface text-ink">
            <div className="px-3 py-2">
              <div className="flex min-h-11 items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="wrap-anywhere text-sm leading-tight font-bold">{defaultCategories.includes(category) ? t(category) : <button type="button" title={`Manage ${category} category`} onClick={() => { setDeleteCategoryError(null); setDeleteCategory(category); }} className="inline-flex items-center gap-1 text-left">{category}<MoreVertical size={14} aria-hidden="true" /></button>}</h3>
                  <p className={`text-xs ${recommended !== null && mealCalories > recommended ? "font-semibold text-accent" : "text-muted"}`}>{Math.round(mealCalories).toLocaleString(locale)}{recommended !== null ? ` of ${recommended.toLocaleString(locale)}` : ""} Cal{items.some(item => item.missingNutrients?.includes("calories")) ? " · partial" : ""}</p>
                </div>
                <button type="button" onClick={() => openMeal(category)} className="grid size-11 shrink-0 place-items-center bg-action text-on-bright hover:bg-action-hover" aria-label={`${t("Add")} ${defaultCategories.includes(category) ? t(category) : category}`}><Plus size={18} strokeWidth={2.5} aria-hidden="true" /></button>
              </div>
                {items.length ? <div className="mt-2 flex flex-wrap gap-1 text-[11px] font-semibold">
                  {([{ key: "protein", label: "Protein" }, { key: "carbs", label: "Carbs" }, { key: "fat", label: "Fat" }] as const).map(({ key, label }) => <span key={key} className={`nutrition-macro-chip nutrition-macro-${key} px-2 py-0.5`}>{t(label)} {items.reduce((sum, item) => sum + item[key], 0).toLocaleString(locale, { maximumFractionDigits: 2 })} g{items.some(item => item.missingNutrients?.includes(key)) ? " · partial" : ""}</span>)}
                </div> : null}
            </div>
            {items.map(meal => <div key={meal.id} className="grid min-h-[66px] min-w-0 grid-cols-[minmax(0,1fr)_auto_40px] items-center gap-2 border-t border-line px-4 py-2">
              <div className="min-w-0"><p className="truncate text-[13px] font-semibold" title={meal.name}>{meal.foodId ? foodDisplayName(meal.name).name : meal.name}</p><p title={meal.serving?.label} className="truncate text-[11px] text-muted">{meal.serving ? servingText(meal.serving) : meal.grams !== null ? `${meal.grams.toLocaleString(locale, { maximumFractionDigits: 2 })} g` : meal.volumeMl !== null ? `${meal.volumeMl.toLocaleString(locale, { maximumFractionDigits: 2 })} ml` : ""}</p></div>
              <span className="shrink-0 text-[11px] font-medium text-muted">{Math.round(meal.calories).toLocaleString(locale)} Cal{meal.missingNutrients?.includes("calories") ? "*" : ""}</span>
              <button type="button" onClick={() => { setMealError(null); setMealActions(meal); }} aria-label={`Options for ${meal.name}`} className="grid size-10 shrink-0 place-items-center hover:bg-soft"><MoreVertical size={17} /></button>
            </div>)}
            {items.length > 0 && <button type="button" onClick={() => { savedMealRequest.current = null; setSavedMealName(category); setSavedMealError(null); setSaveMealItems(items); }} className="flex min-h-11 w-full items-center justify-between border-t border-line px-5 text-left text-xs font-semibold">Save as meal <span aria-hidden="true">›</span></button>}
            {previous.length > 0 && <button type="button" disabled={repeating !== null} aria-label={`Repeat yesterday's ${category}`} onClick={() => void repeatMeal(category)} className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-line px-5 py-2 text-left disabled:opacity-50"><span className="min-w-0"><strong className="block text-xs">{repeating === category ? "Adding…" : `Log yesterday's ${category.toLocaleLowerCase()} again`}</strong><span className="block truncate text-[11px] text-muted">{previous.map(item => item.foodId ? foodDisplayName(item.name).name : item.name).join(", ")}</span></span><Plus size={18} className="shrink-0" aria-hidden="true" /></button>}
          </div>;
        })}</div>
      </section>
      <WeightSummary />
    </>}
    <Dialog open={categoryOpen} onOpenChange={open => { if (!categorySaving) setCategoryOpen(open); }} title="New meal category" popup squarePopup hideHeader
      className="meal-category-sheet !border-0 !bg-surface md:!w-[min(450px,calc(100vw-40px))]" contentClassName="!mt-0">
      <form className="grid gap-3" onSubmit={createCategory}>
        <h2 className="text-[18px] font-bold tracking-[-.03em]">New meal category</h2>
        <label className="sr-only" htmlFor="new-meal-category">Category name</label>
        <input id="new-meal-category" required maxLength={40} placeholder="e.g. Pre-workout"
          value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(null); }}
          className="min-h-12 w-full bg-soft px-3 text-base text-ink placeholder:text-muted focus:outline-2 focus:outline-accent" />
        {categoryError && <p role="alert" className="text-sm text-red-400">{categoryError}</p>}
        <button type="submit" disabled={categorySaving} className="min-h-12 w-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{categorySaving ? "Adding…" : "Add category"}</button>
        <button type="button" disabled={categorySaving} onClick={() => setCategoryOpen(false)} className="min-h-12 w-full px-5 text-sm font-semibold text-accent hover:bg-soft">Cancel</button>
      </form>
    </Dialog>
    <Dialog open={deleteCategory !== null} onOpenChange={open => { if (!open && !deletingCategory) setDeleteCategory(null); }} title="Delete meal category?" popup squarePopup hideHeader
      className="meal-category-sheet !border-0 !bg-surface md:!w-[min(450px,calc(100vw-40px))]" contentClassName="!mt-0">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Delete meal category?</h2>
          <button type="button" aria-label="Close" disabled={deletingCategory} onClick={() => setDeleteCategory(null)} className="grid size-10 shrink-0 place-items-center text-muted hover:bg-soft"><X size={18} /></button>
        </div>
        <p className="text-sm leading-relaxed text-muted">Foods in “{deleteCategory}” will move to Snacks. Your nutrition totals stay the same.</p>
        {deleteCategoryError && <p role="alert" className="text-sm text-red-400">{deleteCategoryError}</p>}
        <button type="button" disabled={deletingCategory} onClick={() => void removeCategory()} className="min-h-12 w-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{deletingCategory ? "Deleting…" : "Delete category"}</button>
        <button type="button" disabled={deletingCategory} onClick={() => setDeleteCategory(null)} className="min-h-12 w-full px-5 text-sm font-semibold text-accent hover:bg-soft">Cancel</button>
      </div>
    </Dialog>
    <Dialog open={saveMealItems !== null} onOpenChange={open => { if (!open && !saving) setSaveMealItems(null); }} title="Save as meal" popup contentClassName="!mt-3">
      <form className="grid gap-3" onSubmit={saveCurrentMeal}>
        <label className="grid gap-1 text-sm">Meal name<input autoFocus required maxLength={100} value={savedMealName} onChange={event => { setSavedMealName(event.target.value); savedMealRequest.current = null; }} className="min-h-12 rounded-full border border-action bg-canvas px-4 text-ink" /></label>
        <p className="text-xs text-muted">Saves {saveMealItems?.length ?? 0} {(saveMealItems?.length ?? 0) === 1 ? "entry" : "entries"} with their recorded nutrition.</p>
        {savedMealError && <p role="alert" className="text-sm text-red-400">{savedMealError}</p>}
        <button type="submit" disabled={saving || !savedMealName.trim()} className="min-h-12 w-full rounded-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save meal"}</button>
        <button type="button" disabled={saving} onClick={() => setSaveMealItems(null)} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold">Cancel</button>
      </form>
    </Dialog>
    <Dialog open={dateOpen} onOpenChange={setDateOpen} title={t("Choose date")} popup>
      <CalendarDatePicker selected={date} today={today} locale={locale} onSelect={value => { setDate(value); setDateOpen(false); }} />
    </Dialog>
    <Dialog open={mealCategory !== null} onOpenChange={open => { if (!open && !saving) { setMealCategory(null); setFoodDetailOpen(false); mealSearchRoute.close(); void load(); } }} title={manualMeal ? t("Add meal") : `Add to ${mealCategory ?? ""}`}
      page={!manualMeal} hideHeader={!manualMeal || foodDetailOpen}
      className={!manualMeal ? "meal-picker-page !overflow-hidden !bg-canvas !p-0 max-md:!p-0" : ""}
      contentClassName={!manualMeal ? "!mt-0 h-full min-h-0 !max-w-none" : ""}>
      {!manualMeal ? <FoodSearch categories={visibleCategories} onDetailViewChange={setFoodDetailOpen} category={mealCategory ?? "Breakfast"} onAdd={addFood} onQuickAdd={quickAddFood} onQuickRecipe={quickAddRecipe} onBack={() => { setMealCategory(null); setFoodDetailOpen(false); mealSearchRoute.close(); void load(); }} onDone={() => { setMealCategory(null); mealSearchRoute.close(); void load(); }} onFoodDone={mealSearchRoute.returnFromDetail} onManual={() => setManualMeal(true)} saving={saving} error={mealError} /> : <form className="grid gap-4" onSubmit={saveMeal}>
        <label className="grid gap-1.5 text-sm font-medium">{t("Meal")}
          <select className="min-h-11 rounded-lg border border-line bg-surface px-3 text-ink" value={mealDraft.category ?? "Breakfast"} onChange={event => setMealDraft(d => ({ ...d, category: event.target.value }))}>
            {categories.map(category => <option key={category} value={category}>{t(category)}</option>)}
          </select>
        </label>
        <Field label={t("Food or meal name")} required maxLength={120} value={mealDraft.name ?? ""} onChange={event => setMealDraft(d => ({ ...d, name: event.target.value }))} />
        <div className="grid grid-cols-2 gap-3">
          {mealFields.map(field => <Field key={field.key} label={`${t(field.label)} (${field.unit})`} type="number" min="0" max={field.key === "calories" ? 100000 : 9999.99} step={field.step} value={mealDraft[field.key] ?? ""} placeholder="0" onChange={event => setMealDraft(d => ({ ...d, [field.key]: event.target.value }))} />)}
        </div>
        {mealError && <p role="alert" className="text-sm text-red-500">{mealError}</p>}
        <Button type="submit" disabled={saving}>{t("Add meal")}</Button>
        <Button type="button" variant="outline" onClick={() => { setMealError(null); setManualMeal(false); }}>Search foods</Button>
      </form>}
    </Dialog>
    <Dialog open={mealActions !== null} onOpenChange={open => { if (!open) setMealActions(null); }} title="Meal options" description={mealActions?.name} popup squarePopup contentClassName="!mt-3" className="meal-options-sheet !rounded-none !border-0 [&_button]:rounded-none">
      <div className="grid gap-2"><button type="button" onClick={() => { if (mealActions) void openEdit(mealActions); }} className="min-h-12 w-full rounded-none bg-canvas px-5 text-sm font-semibold text-ink">Edit</button>
        <button type="button" onClick={() => { if (mealActions) { setRemove(mealActions); setMealActions(null); } }} className="min-h-12 w-full rounded-none bg-canvas px-5 text-sm font-semibold text-ink">Remove</button>
        <button type="button" onClick={() => setMealActions(null)} className="min-h-12 w-full rounded-none bg-canvas px-5 text-sm font-semibold">Cancel</button></div>
    </Dialog>
    {editingMeal && editFood && <FoodDetailEntry food={editFood} category={editingMeal.category} categories={visibleCategories} actionLabel="Save changes"
        initialServing={editingMeal.serving?.id ? { id: editingMeal.serving.id, quantity: editingMeal.serving.quantity } : editingMeal.grams !== null ? { id: "g", quantity: editingMeal.grams } : editingMeal.volumeMl !== null ? { id: "ml", quantity: editingMeal.volumeMl } : null}
        onBack={closeEdit} onAdd={saveFoodEdit} />}
    <Dialog open={editingMeal !== null && !!editingMeal.foodId && !editFood} onOpenChange={open => { if (!open && !saving) closeEdit(); }} title="Edit food">
      <div className="grid gap-3">{editLoading && <p role="status" className="text-sm text-muted">Loading food…</p>}{mealError && <p role="alert" className="text-sm text-red-400">{mealError}</p>}{editingMeal && !editLoading && <Button type="button" onClick={() => void openEdit(editingMeal)}>Try again</Button>}</div>
    </Dialog>
    <Dialog open={editingMeal !== null && !editingMeal.foodId} onOpenChange={open => { if (!open && !saving) closeEdit(); }} title="Edit meal" popup contentClassName="!mt-3">
      {editingMeal && <form className="grid gap-3" onSubmit={saveOtherEdit}>
        <label className="grid gap-1 text-sm">Meal<select value={editDraft.category ?? editingMeal.category} onChange={event => setEditDraft(current => ({ ...current, category: event.target.value }))} className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-ink">{visibleCategories.map(category => <option key={category} value={category}>{defaultCategories.includes(category) ? t(category) : category}</option>)}</select></label>
        {editingMeal.nutritionSnapshot?.source === "recipe" ? <Field label="Servings" type="number" min="0.000001" max="5000" step="any" required value={editDraft.quantity ?? ""} onChange={event => setEditDraft(current => ({ ...current, quantity: event.target.value }))} /> : <>
          <Field label="Food or meal name" required maxLength={120} value={editDraft.name ?? ""} onChange={event => setEditDraft(current => ({ ...current, name: event.target.value }))} />
          <div className="grid grid-cols-2 gap-3">{mealFields.map(field => <Field key={field.key} label={`${t(field.label)} (${field.unit})`} type="number" min="0" max={field.key === "calories" ? 100000 : 9999.99} step="any" required value={editDraft[field.key] ?? ""} onChange={event => setEditDraft(current => ({ ...current, [field.key]: event.target.value }))} />)}</div>
        </>}
        {mealError && <p role="alert" className="text-sm text-red-400">{mealError}</p>}
        <button type="submit" disabled={saving} className="min-h-12 w-full rounded-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
        <button type="button" disabled={saving} onClick={closeEdit} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold">Cancel</button>
      </form>}
    </Dialog>
    <Dialog open={remove !== null} onOpenChange={open => { if (!open && !saving) setRemove(null); }} title={t("Remove meal")} description={remove?.name} popup squarePopup className="!rounded-none !border-0 [&_button]:rounded-none">
      {mealError && <p role="alert" className="mb-3 text-sm text-red-500">{mealError}</p>}
      <div className="grid grid-cols-2 gap-3"><Button variant="outline" className="min-h-12 w-full rounded-none" onClick={() => setRemove(null)} disabled={saving}>{t("Cancel")}</Button><Button className="min-h-12 w-full rounded-none" onClick={() => void deleteMeal()} disabled={saving}>{t("Remove")}</Button></div>
    </Dialog>
    {undo && mealCategory === null && <div role="status" className="fixed bottom-5 left-1/2 z-[205] flex w-[min(440px,calc(100vw-32px))] -translate-x-1/2 items-center justify-between gap-3 bg-accent-soft px-5 py-2 text-ink shadow-lg max-md:bottom-[calc(80px+env(safe-area-inset-bottom))]"><span className="min-w-0 break-words text-xs font-semibold">{undo.name} added to {undo.category}</span><button type="button" disabled={undoBusy} onClick={() => void undoLastAddition()} className="min-h-10 shrink-0 px-2 text-xs font-bold underline disabled:opacity-50">{undoBusy ? "Undoing…" : "Undo"}</button></div>}
  </div></DialogTheme.Provider>;
};
