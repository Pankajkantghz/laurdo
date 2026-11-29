import { Flame } from "lucide-react";
import "./streak-badge.css";
export const StreakBadge = ({ value, unit = "week" }: { value: number | string; unit?: "week" | "day" }) => <span className="app-streak-badge" aria-label={`${value} ${unit}${value === 1 ? "" : "s"} streak`}><Flame size={24} strokeWidth={1.8} aria-hidden="true" /><strong>{value}</strong><small>{unit}{value === 1 ? "" : "s"}</small></span>;
