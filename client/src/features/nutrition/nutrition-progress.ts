export function nutritionProgress(value: number | null | undefined, target: number | null | undefined): number {
  if (value == null || target == null || !Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.max(0, value / target * 100));
}
