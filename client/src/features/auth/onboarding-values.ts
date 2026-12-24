/** Profile measurements are stored in centimetres and kilograms. */
export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;

export function convertMeasurement(value: string, factor: number): string {
  if (!value.trim()) return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(Number((parsed * factor).toFixed(3))) : value;
}

export function metricMeasurement(value: string, factor: number): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Number((parsed * factor).toFixed(1)) : NaN;
}

export function validOptionalNumber(value: number | null, min: number, max: number, integer = false): boolean {
  return value === null || (Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value)));
}
