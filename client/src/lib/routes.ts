import { activityTypes } from "./activity-types.ts";
import type { NavigateFunction } from "react-router-dom";

export const isActivity = (slug: string) => activityTypes.some(({ id }) => id.toLowerCase() === slug);
export const isGpsActivity = (activity: unknown): activity is "RUN" | "WALK" => activity === "RUN" || activity === "WALK";
export const gpsActivityHome = (activity: "RUN" | "WALK") => activity === "WALK" ? "/walking" : "/running";
export const gpsActivityTracker = (activity: "RUN" | "WALK") => activity === "WALK" ? "/walk-tracker" : "/run-tracker";

export function trainingPath(sport: string, view = "completed") {
  if (view === "discover") return "/workouts/gym/discover";
  const base = "/workouts/" + sport.toLowerCase();
  if (view === "completed") return sport === "all" ? "/workouts" : base;
  return base + "/" + view;
}

// Use the same destinations for bookmarks, legacy links and in-app navigation.
// Only normalize the named sections. Record IDs are case sensitive.
export function resolvePath(pathname: string): string | null {
  if (!pathname.startsWith("/") || pathname.includes("//") || /\\|%2f|%5c/i.test(pathname)) return null;
  try { decodeURIComponent(pathname); } catch { return null; }
  const path = pathname.replace(/\/+$/, "") || "/";
  const [, section, first, second, ...rest] = path.split("/");
  const base = section.toLowerCase();
  const tab = first?.toLowerCase();
  const sub = second?.toLowerCase();
  if (rest.length) return null;
  switch (base) {
    case "activity":
    case "activities":
      if (!first && !second) return "/workouts";
      return (tab === "run" || tab === "workout") && second ? `/activities/${tab}/${second}` : null;
    case "workouts": {
      if (tab === "session") return second ? `/workouts/session/${second}` : null;
      const views = ["completed", "scheduled", "programs", "saved", "routines", "discover"];
      const short = !second && views.includes(tab);
      const sport = short || !tab ? "all" : tab;
      const view = short ? tab : sub ?? "completed";
      if (!views.includes(view) || (sport !== "all" && !isActivity(sport))) return null;
      if (view === "discover" && !short && sport !== "gym") return null;
      return trainingPath(sport, view === "routines" ? "saved" : view);
    }
    case "log":
      if (second) return null;
      if (tab === "gym") return trainingPath("gym", "discover");
      if (tab === "run") return "/running";
      if (tab === "walk") return "/walking";
      return !tab ? "/log" : isActivity(tab) ? `/log/${tab}` : null;
    case "profile":
      if (second) return null;
      return !tab || tab === "progress" ? "/profile" :
        tab === "activities" || tab === "nutrition" ? `/profile/${tab}` : null;
    case "nutrition":
      if (tab === "food") return second ? `/nutrition/food/${second}` : null;
      return path.toLowerCase();
    case "runs":
      return first ? null : "/insights/runs";
    case "insights":
    case "progress":
      if (tab === "gym" && sub === "statement") return "/insights/gym/statement";
      if (tab === "nutrition") {
        if (!sub || sub === "insights") return "/insights/nutrition";
        if (sub === "statement") return "/insights/nutrition/statement";
        return sub === "macros" || sub === "micros" ? `/insights/nutrition/${sub}` : null;
      }
      if (second) return null;
      if (!tab || tab === "all") return "/insights";
      if (tab === "run" || tab === "runs") return "/insights/runs";
      if (tab === "walk" || tab === "steps") return "/insights/steps";
      return isActivity(tab) ? `/insights/${tab}` : null;
    default:
      return path.toLowerCase();
  }
}

export function safeReturnPath(value: unknown, fallback = "/workouts") {
  if (typeof value !== "string" || !value.startsWith("/") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "https://app.invalid");
    if (url.origin !== "https://app.invalid" || value.startsWith("//") || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

export const pathOf = (location: { pathname: string; search: string; hash: string }) =>
  location.pathname + location.search + location.hash;

// Pop only a known in-app transition. Direct links may have another site behind them.
export function returnFrom(navigate: NavigateFunction, origin: unknown, fallback: string) {
  const path = safeReturnPath(origin, "");
  if (path && window.history.state?.idx > 0) navigate(-1);
  else navigate(path || fallback, { replace: true });
}
