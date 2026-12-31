import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { pathOf, returnFrom } from "./routes";

// A panel is a history entry, so Back closes just that layer. Keep any parent
// query parameters and in-progress form state when opening a nested panel.
export function usePanelParam(key: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const value = params.get(key);
  const originKey = key + "From";
  const open = (id: string, state?: object) => {
    const next = new URLSearchParams(params);
    next.set(key, id);
    navigate({ search: next.toString(), hash: location.hash }, {
      state: { ...location.state, ...state, [originKey]: pathOf(location) },
    });
  };
  const close = () => {
    const next = new URLSearchParams(params);
    next.delete(key);
    const fallback = location.pathname + (next.size ? `?${next}` : "") + location.hash;
    returnFrom(navigate, location.state?.[originKey], fallback);
  };
  return { value, open, close };
}

export function useExercisePickerRoute() {
  const panel = usePanelParam("picker");
  const exercisePickerOpen = panel.value === "exercises";
  const onExercisePickerOpenChange = (open: boolean) => {
    if (open === exercisePickerOpen) return;
    if (open) panel.open("exercises");
    else panel.close();
  };
  return { exercisePickerOpen, onExercisePickerOpenChange };
}
