import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { useReportDate } from "../../lib/date-context";
import { publishDataChange } from "../../lib/data-sync";
import { notify } from "../../lib/notifications";
import { RecipeFlow, type Recipe } from "./RecipeFlow";
import { quickRecipePath, savedRecipeId, suggestedRecipeForKey } from "./quick-recipe-routes";

type OpenRecipe = (key: string, meal: string, onAdd: (recipe: Recipe) => Promise<void>) => void;
const QuickRecipeContext = createContext<OpenRecipe | null>(null);
export const useQuickRecipeRoute = () => {
  const open = useContext(QuickRecipeContext);
  if (!open) throw new Error("Quick recipe routing is unavailable.");
  return open;
};

export function QuickRecipeRouteProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { api, user } = useApi();
  const [date] = useReportDate();
  const action = useRef<((recipe: Recipe) => Promise<void>) | null>(null);
  const requestId = useRef<string | null>(null);
  const match = /^\/nutrition\/quick-recipes\/([^/]+)\/?$/.exec(location.pathname);
  const background = (location.state as { recipeBackground?: typeof location } | null)?.recipeBackground;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (match) { wasOpen.current = true; return; }
    if (wasOpen.current) { wasOpen.current = false; action.current = null; }
  }, [location.pathname, Boolean(match)]);
  const open: OpenRecipe = (key, meal, onAdd) => {
    action.current = onAdd;
    requestId.current = null;
    navigate(quickRecipePath(key, meal), { state: { recipeBackground: location } });
  };
  const close = () => {
    if (background) navigate(-1);
    else navigate("/nutrition", { replace: true });
  };
  let key = "";
  if (match) { try { key = decodeURIComponent(match[1]); } catch { /* Invalid URL. */ } }
  const meal = new URLSearchParams(location.search).get("meal")?.trim().slice(0, 40) || "Breakfast";
  return <QuickRecipeContext.Provider value={open}>
    {children}
    {match && user && <QuickRecipeScreen key={key} recipeKey={key} meal={meal} onClose={close} onAdd={async recipe => {
      if (action.current && background) await action.current(recipe);
      else {
        requestId.current ??= createRequestId();
        const id = recipe.id;
        const details = id ? {} : { name: recipe.name, servings: recipe.servings, instructions: recipe.instructions,
          ingredients: recipe.ingredients.map(({ original, foodId, servingId, quantity }) => ({ original, foodId, servingId, quantity })) };
        await api.request(id ? `/recipes/${encodeURIComponent(id)}/add-to-meal` : "/recipes/log", {
          method: "POST", body: JSON.stringify({ ...details, category: meal, date, requestId: requestId.current }),
        });
        requestId.current = null;
        publishDataChange(); notify.success(`Recipe added to ${meal}.`);
      }
      close();
    }} />}
  </QuickRecipeContext.Provider>;
}

function QuickRecipeScreen({ recipeKey, meal, onClose, onAdd }: {
  recipeKey: string; meal: string; onClose: () => void; onAdd: (recipe: Recipe) => Promise<void>;
}) {
  const { api } = useApi();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(""); setRecipe(null);
    const suggested = suggestedRecipeForKey(recipeKey);
    const id = savedRecipeId(recipeKey);
    const request = suggested
      ? api.request<{ data: Recipe }>("/recipes/preview", { method: "POST", body: JSON.stringify(suggested) })
      : id ? api.request<{ data: Recipe }>(`/recipes/${encodeURIComponent(id)}`) : null;
    if (!request) { setError("Recipe not found."); return () => { active = false; }; }
    request.then(result => { if (active) setRecipe(result.data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load this recipe."); });
    return () => { active = false; };
  }, [api, recipeKey, attempt]);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} title="Recipe details" page elevated hideHeader
    className="meal-picker-page !overflow-hidden !p-0" contentClassName="!mt-0 h-full min-h-0 !max-w-none">
    {recipe ? <RecipeFlow category={meal} initial={recipe} onBack={onClose} onSaved={() => {}} onAdd={onAdd} /> :
      <div className="mx-auto grid max-w-[450px] gap-3 p-4 text-ink">
        <BackButton onClick={onClose} />
        {error ? <><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(n => n + 1)} className="min-h-11 bg-action text-on-bright">Retry</button></> : <p role="status">Loading recipe…</p>}
      </div>}
  </Dialog>;
}

