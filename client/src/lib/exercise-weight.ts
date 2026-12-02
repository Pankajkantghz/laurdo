export function exerciseWeightLabel(item: { weight?: number | string | null; isBodyweight?: boolean }): string {
  if (item.isBodyweight) return "Bodyweight";
  return item.weight != null && Number(item.weight) > 0 ? `${Number(item.weight).toLocaleString()} kg` : "Not recorded";
}
