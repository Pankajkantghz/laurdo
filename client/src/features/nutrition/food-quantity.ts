// Keep quantity controls on useful increments even after a custom fractional entry.
export function stepFoodQuantity(value: number, servingId: string, direction: 1 | -1, perServing: number | null) {
  const step = ["g", "ml", "custom_g", "custom_ml"].includes(servingId) ? 1
    : ["kg", "l", "lb"].includes(servingId) ? 0.1 : 0.5;
  const max = Math.floor(Math.min(5000, perServing && perServing > 0 ? 5000 / perServing : 5000) * 1e6) / 1e6;
  const current = Number.isFinite(value) && value > 0 ? value : 0;
  const units = current / step;
  const next = direction === 1 ? (Math.floor(units + 1e-9) + 1) * step : (Math.ceil(units - 1e-9) - 1) * step;
  if (direction === -1 && current <= step) return current;
  return Math.max(Math.min(step, max), Math.min(max, Number(next.toFixed(6))));
}
