import { BackButton } from "../../components/common/BackButton";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { useReportDate } from "../../lib/date-context";
import { publishDataChange } from "../../lib/data-sync";
import { notify } from "../../lib/notifications";
import { FoodDetail } from "./FoodDetail";
import type { Food } from "./FoodSearch";

type DetailOptions = {
  food: Food;
  category: string;
  categories: string[];
  initialServing?: { id: string; quantity: number } | null;
  actionLabel?: string;
  onDone?: () => void;
  onBack: () => void;
  onAdd: (food: Food, category: string, servingId: string, quantity: number, requestId: string) => Promise<void>;
};
const DetailContext = createContext<((options: DetailOptions) => void) | null>(null);
const decodeId = (value: string) => { try { return decodeURIComponent(value); } catch { return value; } };

export function FoodDetailRouteProvider({ children }: { children: ReactNode }) {
  const { user } = useApi();
  const location = useLocation();
  const navigate = useNavigate();
  const options = useRef<DetailOptions | null>(null);
  const wasOpen = useRef(false);
  const handled = useRef(false);
  const open = (next: DetailOptions) => {
    options.current = next; handled.current = false;
    navigate(`/nutrition/food/${encodeURIComponent(next.food.id)}`, { state: { foodBackground: location } });
  };
  const match = location.pathname.match(/^\/nutrition\/food\/([^/]+)\/?$/);
  const background = (location.state as { foodBackground?: typeof location } | null)?.foodBackground;
  useEffect(() => {
    if (match) { wasOpen.current = true; return; }
    if (wasOpen.current) {
      if (!handled.current) options.current?.onBack();
      wasOpen.current = false; options.current = null;
    }
  }, [location.pathname, Boolean(match)]);
  const close = () => {
    handled.current = true;
    if (background) { options.current?.onBack(); navigate(-1); }
    else navigate("/nutrition", { replace: true });
  };
  const done = () => {
    handled.current = true;
    if (options.current?.onDone) { options.current.onDone(); return; }
    if (background) navigate(-1); else navigate("/nutrition", { replace: true });
  };
  return <DetailContext.Provider value={open}>
    {children}
    {match && user && <FoodDetailScreen key={match[1]} id={decodeId(match[1])}
      options={background && options.current?.food.id === decodeId(match[1]) ? options.current : null} onClose={close} onDone={done} />}
  </DetailContext.Provider>;
}

function FoodDetailScreen({ id, options, onClose, onDone }: { id: string; options: DetailOptions | null; onClose: () => void; onDone: () => void }) {
  const { api } = useApi();
  const [date] = useReportDate();
  const [food, setFood] = useState<Food | null>(options?.food ?? null);
  const [categories, setCategories] = useState(options?.categories ?? ["Breakfast", "Lunch", "Dinner", "Snacks"]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (options) return;
    let active = true;
    setError("");
    api.request<{ data: Food }>(`/foods/${encodeURIComponent(id)}`)
      .then(record => { if (active) setFood(record.data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load food details."); });
    api.request<{ data: string[] }>("/meals/categories")
      .then(meals => { if (active && meals.data.length) setCategories(meals.data); })
      .catch(() => { /* Keep the default meal categories if unavailable. */ });
    return () => { active = false; };
  }, [api, id, options, attempt]);
  const save: DetailOptions["onAdd"] = async (selected, category, servingId, quantity, requestId) => {
    if (saving) return;
    setSaving(true); setError("");
    try {
      if (options) await options.onAdd(selected, category, servingId, quantity, requestId);
      else {
        await api.request("/meals/add-food", { method: "POST", body: JSON.stringify({ foodId: selected.id, category, date, servingId, quantity, requestId }) });
        publishDataChange(); notify.success("Food added to your meal.");
      }
      onDone();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save this food."); }
    finally { setSaving(false); }
  };
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }} title="Food details" page elevated hideHeader
    className="food-detail-page !overflow-hidden !p-0 max-md:!p-0" contentClassName="!mt-0 h-full min-h-0">
    {food ? <FoodDetail referenceStyle food={food} category={options?.category ?? categories[0] ?? "Breakfast"}
      categories={categories} initialServing={options?.initialServing} actionLabel={options?.actionLabel}
      saving={saving} error={error || null} onBack={() => { if (!saving) onClose(); }} onAdd={save} /> :
      <div className="mx-auto grid max-w-lg gap-4 p-4"><BackButton onClick={onClose} />
        {error ? <><p role="alert" className="text-sm text-muted">{error}</p><button type="button" onClick={() => setAttempt(n => n + 1)} className="min-h-11 bg-action text-on-bright">Retry</button></> : <p role="status">Loading food details…</p>}</div>}
  </Dialog>;
}

// Keeps the originating search, editor or report mounted while the shared page is open.
export function FoodDetailEntry(props: DetailOptions) {
  const open = useContext(DetailContext);
  const initial = useRef(props);
  const opened = useRef(false);
  useEffect(() => {
    if (!open || opened.current) return;
    opened.current = true;
    open(initial.current);
  }, [open]);
  return null;
}
