import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Flame, MoreVertical, Plus } from "lucide-react";
import { useLanguage } from "../../lib/language";
import { useReportDate, useToday } from "../../lib/date-context";
import { useApi } from "../../lib/api-context";
import { notify } from "../../lib/notifications";
import { Feedback } from "../../components/common/Feedback";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Field } from "../../components/common/Field";
import { FoodSearch, type Food } from "./FoodSearch";
import { DailyNutrientDetails } from "./DailyNutrientDetails";
import { WeightSummary } from "./WeightSummary";
import { FoodDetail } from "./FoodDetail";
import type { Recipe } from "./RecipeFlow";
import type { RecipeDraft } from "./suggested-recipes";
import { foodDisplayName } from "./food-name";
import { NutritionGoals } from "./NutritionGoals";
import { nutrientFields, type Nutrition } from "./NutritionSection";

const defaultCategories = ["Breakfast", "Lunch", "Dinner", "Snacks"];
const mealCalorieShares: Record<string, number> = { Breakfast: 0.25, Lunch: 0.35, Dinner: 0.30, Snacks: 0.10 };
type Category = string;
type Meal = Omit<Nutrition, "date" | "waterMl"> & {
  id: string; name: string; category: Category; foodId?: string | null; grams: number | null; volumeMl: number | null;
  serving: { id?: string; label: string; quantity: number } | null;
  nutritionSnapshot?: { source?: string } | null;
  micronutrients: Record<string, number | null> | null; missingNutrients: string[] | null;
};
type Report = { dailyNutrition: Nutrition; nutritionHistory: { entries: Nutrition[] } };
const mealFields = nutrientFields.filter(field => field.key !== "waterMl");
const shiftDay = (key: string, amount: number) => {
  const day = new Date(`${key}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
};
const weekStart = (key: string) => shiftDay(key, -((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7));
const dateObject = (key: string) => new Date(`${key}T12:00:00`);
const monthStart = (key: string) => `${key.slice(0, 7)}-01`;
const shiftMonth = (key: string, amount: number) => {
  const value = new Date(`${monthStart(key)}T12:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + amount);
  return value.toISOString().slice(0, 10);
};

const NutritionDatePicker = ({ selected, today, locale, onSelect }: {
  selected: string; today: string; locale: string; onSelect: (date: string) => void;
}) => {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(selected);
  const [month, setMonth] = useState(() => monthStart(selected));
  const start = weekStart(month);
  const nextMonth = shiftMonth(month, 1);
  const days = Array.from({ length: 42 }, (_, index) => shiftDay(start, index));
  while (days.length > 35 && days[days.length - 7] >= nextMonth) days.splice(-7);
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  return <form className="grid gap-4" onSubmit={event => { event.preventDefault(); onSelect(draft); }}>
    <div className="rounded-[20px] border border-line bg-canvas p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-base font-bold" aria-live="polite">{monthLabel.format(dateObject(month))}</p>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))} className="grid size-10 place-items-center rounded-full border border-line hover:bg-soft"><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(value => shiftMonth(value, 1))} className="grid size-10 place-items-center rounded-full border border-line hover:bg-soft"><ChevronRight size={19} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.slice(0, 7).map(day => <span key={day} className="py-1 text-center text-[11px] font-semibold text-muted">{weekday.format(dateObject(day))}</span>)}
        {days.map(day => <button key={day} type="button" aria-label={fullDate.format(dateObject(day))} aria-pressed={day === draft}
          aria-current={day === today ? "date" : undefined}
          onClick={() => { setDraft(day); setMonth(monthStart(day)); }}
          className={`mx-auto grid size-9 place-items-center rounded-full text-sm font-semibold sm:size-10 ${day === draft ? "bg-action text-on-bright" : day.slice(0, 7) !== month.slice(0, 7) ? "text-muted opacity-50 hover:bg-soft" : day === today ? "border border-action text-action hover:bg-soft" : "text-ink hover:bg-soft"}`}>
          {dateObject(day).getDate()}
        </button>)}
      </div>
    </div>
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-sm font-semibold text-muted">{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(dateObject(draft))}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => { setDraft(today); setMonth(monthStart(today)); }}>{t("Today")}</Button>
    </div>
    <Button type="submit" className="min-h-12 w-full">{t("Select date")}</Button>
  </form>;
};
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
  };
  const rememberAdded = (meal: Meal) => setUndo({ id: meal.id, name: meal.name, category: meal.category, date });
  const repeatMeal = async (category: Category) => {
    if (repeatingRef.current) return;
    repeatingRef.current = true; setRepeating(category); setRepeatError(null);
    const requestId = repeatRequests.current[category] ??= crypto.randomUUID();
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
      rememberAdded(result.data); setMealCategory(null); await load();
    } catch (err) { setMealError(err instanceof Error ? err.message : t("Could not save nutrition")); }
    finally { setSaving(false); }
  };
  const addFood = async (food: Food, category: Category, servingId: string, quantity: number, requestId: string) => {
    setSaving(true); setMealError(null);
    try {
      const result = await api.request<{ data: Meal }>("/meals/add-food", {
        method: "POST", body: JSON.stringify({ category, foodId: food.id, date, servingId, quantity, requestId }),
      });
      rememberAdded(result.data); setMealCategory(null); await load();
    } catch (err) { setMealError(err instanceof Error ? err.message : t("Could not save nutrition")); }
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
    } catch (err) { setMealError(err instanceof Error ? err.message : "Could not update this food."); }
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
    savedMealRequest.current ??= crypto.randomUUID();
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
  return <div className="nutrition-page mx-auto grid w-full min-w-0 max-w-[760px] gap-3 pb-5">
    <section className="grid min-w-0 gap-2 pt-1 pb-2" aria-label="Weekly streak">
      <div className="flex items-center justify-between gap-2 text-sm font-bold">
        <span className="flex items-center gap-2"><Flame size={16} className="text-action" aria-hidden="true" />{t("Weekly streak")}</span>
        <span className="text-xs text-action">{weeklyStreak ? `${weeklyStreak.weeks} ${weeklyStreak.weeks === 1 ? "week" : "weeks"}` : "—"}</span>
      </div>
      <div className="grid min-w-0 grid-cols-7 gap-0.5">
        {days.map(day => {
          const selected = day === date;
          const logged = loggedDays.has(day);
          return <button key={day} type="button" aria-label={`${formatFull.format(dateObject(day))}${logged ? ", food logged" : ""}${selected ? ", tap again to choose another date" : ""}`}
            aria-pressed={selected} aria-current={day === today ? "date" : undefined}
            onClick={() => { if (selected) setDateOpen(true); else setDate(day); }} className="flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] hover:bg-soft">
            <span className={selected ? "font-bold text-ink" : "text-muted"}>{formatWeekday.format(dateObject(day))}</span>
            <span aria-hidden="true" className={`grid size-[29px] place-items-center rounded-full text-[12px] font-semibold ${selected ? "bg-action text-on-bright" : logged ? "bg-accent-soft text-action" : "bg-soft text-muted"}`}>{selected && logged ? "✓" : dateObject(day).toLocaleDateString(locale, { day: "numeric" })}</span>
          </button>;
        })}
      </div>
    </section>
    {error && <><Feedback error={error} /><Button variant="outline" onClick={() => void load()}>{t("Try again")}</Button></>}
    {loading && !report && <Feedback loading />}
    {report && <>
      <NutritionGoals intake={report.dailyNutrition} onCalorieGoal={setCalorieGoal} />
      <Link to="/insights/nutrition" className="flex min-h-14 items-center gap-3 rounded-[20px] bg-butter px-3 py-2 text-sm font-bold text-on-bright no-underline">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-canvas text-white"><ChartNoAxesColumnIncreasing size={18} aria-hidden="true" /></span>
        <span className="flex-1">{t("Insights")}</span><ArrowRight size={17} aria-hidden="true" />
      </Link>
      <section className="mt-2 grid gap-2" aria-label={t("Meals")}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[20px] font-bold tracking-[-.03em]">{t("Meals")}</h2>
          <button type="button" onClick={() => { setCategoryName(""); setCategoryError(null); setCategoryOpen(true); }} aria-label="Add meal category" className="grid size-10 place-items-center rounded-full hover:bg-soft"><Plus size={23} /></button>
        </div>
        {categoriesError && <p role="alert" className="text-xs text-muted">{categoriesError} <button type="button" onClick={() => void loadCategories()} className="underline">Try again</button></p>}
        {previousError && <p role="alert" className="text-xs text-muted">Yesterday's meals are unavailable. <button type="button" onClick={() => void loadPrevious()} className="underline">Try again</button></p>}
        {repeatError && <p role="alert" className="text-xs text-red-400">{repeatError}</p>}
        {visibleCategories.map(category => {
          const items = meals.filter(meal => meal.category === category);
          const previous = previousMeals.filter(meal => meal.category === category);
          const mealCalories = items.reduce((sum, item) => sum + item.calories, 0);
          const recommended = calorieGoal !== null && mealCalorieShares[category] !== undefined ? Math.round(calorieGoal * mealCalorieShares[category]) : null;
          return <div key={category} className="overflow-hidden rounded-[22px] bg-list-row text-on-bright">
            <div className="px-4 pt-3 pb-2.5">
              <div className="flex min-h-10 items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-[15px] leading-tight font-bold">{defaultCategories.includes(category) ? t(category) : <button type="button" title={`Manage ${category} category`} onClick={() => { setDeleteCategoryError(null); setDeleteCategory(category); }} className="inline-flex items-center gap-1 text-left">{category}<MoreVertical size={14} aria-hidden="true" /></button>}</h3>
                  <p className={`mt-1 text-[11px] ${recommended !== null && mealCalories > recommended ? "font-semibold text-[#c45b30]" : "text-[#55555d]"}`}>{Math.round(mealCalories).toLocaleString(locale)}{recommended !== null ? ` of ${recommended.toLocaleString(locale)}` : ""} Cal{items.some(item => item.missingNutrients?.includes("calories")) ? " · partial" : ""}</p>
                </div>
                <button type="button" onClick={() => openMeal(category)} className="grid size-10 shrink-0 place-items-center rounded-full bg-action text-on-bright" aria-label={`${t("Add")} ${defaultCategories.includes(category) ? t(category) : category}`}><Plus size={18} strokeWidth={2.5} /></button>
              </div>
                {items.length ? <div className="mt-2 flex flex-wrap gap-1 text-[11px] font-semibold">
                  {([{ key: "protein", label: "Protein", color: "bg-lavender" }, { key: "carbs", label: "Carbs", color: "bg-butter" }, { key: "fat", label: "Fat", color: "bg-blush" }] as const).map(({ key, label, color }) => <span key={key} className={`rounded-full px-2 py-0.5 ${color}`}>{label} {items.reduce((sum, item) => sum + item[key], 0).toLocaleString(locale, { maximumFractionDigits: 2 })} g{items.some(item => item.missingNutrients?.includes(key)) ? " · partial" : ""}</span>)}
                </div> : null}
            </div>
            {items.map(meal => <div key={meal.id} className="grid min-h-[66px] min-w-0 grid-cols-[minmax(0,1fr)_auto_40px] items-center gap-2 border-t border-black/10 px-4 py-2">
              <div className="min-w-0"><p className="truncate text-[13px] font-semibold" title={meal.name}>{meal.foodId ? foodDisplayName(meal.name).name : meal.name}</p><p title={meal.serving?.label} className="truncate text-[11px] text-[#55555d]">{meal.serving ? servingText(meal.serving) : meal.grams !== null ? `${meal.grams.toLocaleString(locale, { maximumFractionDigits: 2 })} g` : meal.volumeMl !== null ? `${meal.volumeMl.toLocaleString(locale, { maximumFractionDigits: 2 })} ml` : ""}</p></div>
              <span className="shrink-0 text-[11px] font-medium text-[#55555d]">{Math.round(meal.calories).toLocaleString(locale)} Cal{meal.missingNutrients?.includes("calories") ? "*" : ""}</span>
              <button type="button" onClick={() => { setMealError(null); setMealActions(meal); }} aria-label={`Options for ${meal.name}`} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={17} /></button>
            </div>)}
            {items.length > 0 && <button type="button" onClick={() => { savedMealRequest.current = null; setSavedMealName(category); setSavedMealError(null); setSaveMealItems(items); }} className="flex min-h-11 w-full items-center justify-between border-t border-black/10 px-5 text-left text-xs font-semibold">Save as meal <span aria-hidden="true">›</span></button>}
            {previous.length > 0 && <button type="button" disabled={repeating !== null} aria-label={`Repeat yesterday's ${category}`} onClick={() => void repeatMeal(category)} className="flex min-h-12 w-full items-center justify-between gap-3 border-t border-black/10 px-5 py-2 text-left disabled:opacity-50"><span className="min-w-0"><strong className="block text-xs">{repeating === category ? "Adding…" : `Log yesterday's ${category.toLocaleLowerCase()} again`}</strong><span className="block truncate text-[11px] text-[#55555d]">{previous.map(item => item.foodId ? foodDisplayName(item.name).name : item.name).join(", ")}</span></span><Plus size={18} className="shrink-0" aria-hidden="true" /></button>}
          </div>;
        })}
      </section>
      <WeightSummary calorieGoal={calorieGoal} />
      <DailyNutrientDetails intake={report.dailyNutrition} meals={meals} locale={locale} />
    </>}
    <Dialog open={categoryOpen} onOpenChange={open => { if (!categorySaving) setCategoryOpen(open); }} title="New meal category" popup hideHeader
      className="!border-0 !bg-surface md:!w-[min(450px,calc(100vw-40px))]" contentClassName="!mt-0">
      <form className="grid gap-3" onSubmit={createCategory}>
        <h2 className="text-[18px] font-bold tracking-[-.03em]">New meal category</h2>
        <label className="sr-only" htmlFor="new-meal-category">Category name</label>
        <input id="new-meal-category" autoFocus required maxLength={40} placeholder="e.g. Pre-workout"
          value={categoryName} onChange={event => { setCategoryName(event.target.value); setCategoryError(null); }}
          className="min-h-12 w-full rounded-full border border-action bg-canvas px-4 text-base text-ink placeholder:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-accent" />
        {categoryError && <p role="alert" className="text-sm text-red-400">{categoryError}</p>}
        <button type="submit" disabled={categorySaving || !categoryName.trim()} className="min-h-12 w-full rounded-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{categorySaving ? "Adding…" : "Add category"}</button>
        <button type="button" disabled={categorySaving} onClick={() => setCategoryOpen(false)} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold text-ink hover:bg-soft">Cancel</button>
      </form>
    </Dialog>
    <Dialog open={deleteCategory !== null} onOpenChange={open => { if (!open && !deletingCategory) setDeleteCategory(null); }} title="Delete meal category?" popup contentClassName="!mt-3">
      <div className="grid gap-4"><p className="text-sm text-muted">Delete “{deleteCategory}”? Its logged foods will move to Snacks, and your nutrition totals will stay the same.</p>
        {deleteCategoryError && <p role="alert" className="text-sm text-red-400">{deleteCategoryError}</p>}
        <button type="button" disabled={deletingCategory} onClick={() => void removeCategory()} className="min-h-12 w-full rounded-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{deletingCategory ? "Deleting…" : "Delete category"}</button>
        <button type="button" disabled={deletingCategory} onClick={() => setDeleteCategory(null)} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold">Cancel</button>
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
      <NutritionDatePicker selected={date} today={today} locale={locale} onSelect={value => { setDate(value); setDateOpen(false); }} />
    </Dialog>
    <Dialog open={mealCategory !== null} onOpenChange={open => { if (!open && !saving) { setMealCategory(null); setFoodDetailOpen(false); void load(); } }} title={manualMeal ? t("Add meal") : `Add to ${mealCategory ?? ""}`}
      hideHeader={foodDetailOpen}
      className={foodDetailOpen ? "!h-[min(900px,calc(100dvh-48px))] !overflow-hidden !bg-canvas !p-0 ![scrollbar-gutter:auto] md:!w-[min(480px,calc(100vw-40px))] max-md:!h-dvh max-md:!p-0" : !manualMeal ? "!bg-canvas" : ""}
      headerBackClassName={!manualMeal ? "!rounded-full border border-line" : ""}
      contentClassName={foodDetailOpen ? "!mt-0 h-full min-h-0" : ""}>
      {!manualMeal ? <FoodSearch categories={visibleCategories} onDetailViewChange={setFoodDetailOpen} category={mealCategory ?? "Breakfast"} onAdd={addFood} onQuickAdd={quickAddFood} onQuickRecipe={quickAddRecipe} onDone={() => { setMealCategory(null); void load(); }} onManual={() => setManualMeal(true)} saving={saving} error={mealError} /> : <form className="grid gap-4" onSubmit={saveMeal}>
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
    <Dialog open={mealActions !== null} onOpenChange={open => { if (!open) setMealActions(null); }} title="Meal options" description={mealActions?.name} popup contentClassName="!mt-3">
      <div className="grid gap-2"><button type="button" onClick={() => { if (mealActions) void openEdit(mealActions); }} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold text-ink">Edit</button>
        <button type="button" onClick={() => { if (mealActions) { setRemove(mealActions); setMealActions(null); } }} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold text-ink">Remove</button>
        <button type="button" onClick={() => setMealActions(null)} className="min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold">Cancel</button></div>
    </Dialog>
    <Dialog open={editingMeal !== null && !!editingMeal.foodId} onOpenChange={open => { if (!open && !saving) closeEdit(); }} title="Edit food" hideHeader={!!editFood}
      className={editFood ? "!h-[min(900px,calc(100dvh-48px))] !overflow-hidden !bg-canvas !p-0 ![scrollbar-gutter:auto] md:!w-[min(480px,calc(100vw-40px))] max-md:!h-dvh max-md:!p-0" : ""}
      contentClassName={editFood ? "!mt-0 h-full min-h-0" : ""}>
      {editingMeal && editFood ? <FoodDetail food={editFood} category={editingMeal.category} categories={visibleCategories} saving={saving} error={mealError} actionLabel="Save changes"
        initialServing={editingMeal.serving?.id ? { id: editingMeal.serving.id, quantity: editingMeal.serving.quantity } : editingMeal.grams !== null ? { id: "g", quantity: editingMeal.grams } : editingMeal.volumeMl !== null ? { id: "ml", quantity: editingMeal.volumeMl } : null}
        onBack={() => { if (!saving) closeEdit(); }} onAdd={saveFoodEdit} /> : <div className="grid gap-3">{editLoading && <p role="status" className="text-sm text-muted">Loading food…</p>}{mealError && <p role="alert" className="text-sm text-red-400">{mealError}</p>}{editingMeal && !editLoading && <Button type="button" onClick={() => void openEdit(editingMeal)}>Try again</Button>}</div>}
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
    <Dialog open={remove !== null} onOpenChange={open => { if (!open && !saving) setRemove(null); }} title={t("Remove meal")} description={remove?.name} popup>
      {mealError && <p role="alert" className="mb-3 text-sm text-red-500">{mealError}</p>}
      <div className="grid grid-cols-2 gap-3"><Button variant="outline" className="min-h-12 w-full" onClick={() => setRemove(null)} disabled={saving}>{t("Cancel")}</Button><Button className="min-h-12 w-full" onClick={() => void deleteMeal()} disabled={saving}>{t("Remove")}</Button></div>
    </Dialog>
    {undo && mealCategory === null && <div role="status" className="fixed bottom-5 left-1/2 z-[205] flex w-[min(440px,calc(100vw-32px))] -translate-x-1/2 items-center justify-between gap-3 rounded-full bg-lavender px-5 py-2 text-on-bright shadow-lg max-md:bottom-[calc(80px+env(safe-area-inset-bottom))]"><span className="min-w-0 break-words text-xs font-semibold">{undo.name} added to {undo.category}</span><button type="button" disabled={undoBusy} onClick={() => void undoLastAddition()} className="min-h-10 shrink-0 px-2 text-xs font-bold underline disabled:opacity-50">{undoBusy ? "Undoing…" : "Undo"}</button></div>}
  </div>;
};
