export function exerciseWeightLabel(item: { weight?: number | string | null; isBodyweight?: boolean }, locale?: string, translate: (text: string) => string = text => text): string {
  const addedWeight = item.weight != null && Number(item.weight) > 0 ? `${Number(item.weight).toLocaleString(locale)} kg` : null;
  if (item.isBodyweight) return addedWeight ? `${translate("Bodyweight")} + ${addedWeight}` : translate("Bodyweight");
  return addedWeight ?? translate("Not recorded");
}
