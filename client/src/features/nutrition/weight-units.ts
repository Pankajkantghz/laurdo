import { KG_PER_LB } from "../auth/onboarding-values";
export type WeightUnit = "kg" | "lb";
export const weightUnit = (userId?: string): WeightUnit => {
  try {
    const saved = localStorage.getItem(`laurdo.weight-unit.${userId ?? "guest"}`);
    if (saved === "kg" || saved === "lb") return saved;
  } catch { /* Use the locale default. */ }
  return navigator.language.toLowerCase().endsWith("-us") ? "lb" : "kg";
};
export const saveWeightUnit = (unit: WeightUnit, userId?: string) => {
  try { localStorage.setItem(`laurdo.weight-unit.${userId ?? "guest"}`, unit); } catch { /* Storage may be unavailable. */ }
};
export const fromKg = (kg: number, unit: WeightUnit) => unit === "lb" ? kg / KG_PER_LB : kg;
export const toKg = (value: number, unit: WeightUnit) => unit === "lb" ? value * KG_PER_LB : value;
export const formatWeight = (kg: number, unit: WeightUnit) => `${fromKg(kg, unit).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${unit === "lb" ? "lbs" : "kg"}`;
