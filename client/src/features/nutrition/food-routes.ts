import type { Location } from "react-router-dom";

export const foodSearchPath = (context: string, kind: "meal" | "context" = "context") =>
  `/nutrition/foods?${kind}=${encodeURIComponent(context)}`;

// Search can be opened from a meal editor that is itself on the search route.
export function foodSearchBackground(location: Location | undefined): Location | undefined {
  let current = location;
  const seen = new Set<string>();
  while (current?.pathname === "/nutrition/foods" && !seen.has(current.key)) {
    seen.add(current.key);
    const next = (current.state as { searchBackground?: Location } | null)?.searchBackground;
    if (!next) break;
    current = next;
  }
  return current;
}

export function mealFromFoodSearch(location: Location | undefined): string | null {
  let current = location;
  const seen = new Set<string>();
  while (current?.pathname === "/nutrition/foods" && !seen.has(current.key)) {
    seen.add(current.key);
    const meal = new URLSearchParams(current.search).get("meal");
    if (meal) return meal.slice(0, 80);
    current = (current.state as { searchBackground?: Location } | null)?.searchBackground;
  }
  return null;
}
