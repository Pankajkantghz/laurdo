import { useState } from "react";
import { useLanguage } from "../../lib/language";
import { muscleBalanceData, muscleBalanceGroups, type BalanceRange, type MuscleHistoryDay } from "./muscle-balance-data";

const ranges: [BalanceRange, string][] = [
  ["current", "Current"], ["1W", "1W"], ["1M", "1M"], ["3M", "3M"], ["1Y", "1Y"],
];
const center = [180, 155];
const radius = 94;
const point = (axis: number, distance: number) => {
  const angle = (axis * 60 - 90) * Math.PI / 180;
  return [center[0] + Math.cos(angle) * distance, center[1] + Math.sin(angle) * distance];
};
const polygon = (values: number[], max: number) => values.map((value, i) => point(i, radius * value / max).join(",")).join(" ");

export function MuscleBalanceRadar({ history, until }: { history: MuscleHistoryDay[]; until: string }) {
  const { t, locale } = useLanguage();
  const [range, setRange] = useState<BalanceRange>("current");
  const { current, previous } = muscleBalanceData(history, until, range);
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const max = Math.max(0.25, Math.ceil(Math.max(...current.shares, ...previous.shares) * 10) / 10);
  const change = current.score != null && previous.score != null ? current.score - previous.score : null;
  return <article className="min-w-0 bg-surface p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-muted">{t("Muscle balance")}</h3>
        <p className="mt-1 text-3xl font-bold tabular-nums">{current.score == null ? "—" : number(current.score)}
          {current.score != null && <span className="ml-1 text-sm font-normal text-muted">/ 100</span>}</p>
      </div>
      <div className="text-right">
        <p className="text-xs text-muted">{t("Period change")}</p>
        <p className={`mt-1 text-lg font-semibold tabular-nums ${change == null || change === 0 ? "text-muted" : change > 0 ? "text-[#36b779]" : "text-[#ff8966]"}`}>
          {change == null ? "—" : (change > 0 ? "+" : "") + number(change)}
        </p>
      </div>
    </div>
    <svg viewBox="0 0 360 310" className="mx-auto mt-2 w-full max-w-md" role="img"
      aria-label={muscleBalanceGroups.map((group, i) => `${t(group.label)}: ${number(current.shares[i] * 100)}%`).join(", ")}>
      {[0.25, 0.5, 0.75, 1].map(step => <polygon key={step}
        points={polygon(Array(6).fill(step), 1)} fill="none" stroke="var(--line)" strokeWidth="1" />)}
      {muscleBalanceGroups.map((_, i) => {
        const [x, y] = point(i, radius);
        return <line key={i} x1={center[0]} y1={center[1]} x2={x} y2={y} stroke="var(--line)" />;
      })}
      {previous.total > 0 && <polygon points={polygon(previous.shares, max)} fill="var(--accent)" fillOpacity=".12" stroke="var(--accent)" strokeDasharray="4 3" />}
      {current.total > 0 && <polygon points={polygon(current.shares, max)} fill="var(--action)" fillOpacity=".42" stroke="var(--accent)" strokeWidth="2" />}
      {muscleBalanceGroups.map((group, i) => {
        const delta = current.shares[i] - previous.shares[i];
        const [px, py] = point(i, radius * previous.shares[i] / max);
        const [cx, cy] = point(i, radius * current.shares[i] / max);
        const [lx, ly] = point(i, 126);
        const comparable = current.total > 0 && previous.total > 0;
        const color = delta > 0 ? "#36b779" : delta < 0 ? "#ff8966" : "var(--subtle)";
        return <g key={group.label}>
          {comparable && delta !== 0 && <line x1={px} y1={py} x2={cx} y2={cy} stroke={color} strokeWidth="4" strokeLinecap="round" />}
          <text x={lx} y={ly - 3} textAnchor="middle" fontSize="11" fill="var(--subtle)">{t(group.label)}</text>
          <text x={lx} y={ly + 12} textAnchor="middle" fontSize="12" fontWeight="600" fill={comparable ? color : "var(--accent)"}>
            {comparable ? `${delta > 0 ? "+" : ""}${number(delta * 100)} pp` : current.total ? `${number(current.shares[i] * 100)}%` : "—"}
          </text>
        </g>;
      })}
    </svg>
    <div className="flex flex-wrap justify-center gap-3 text-xs text-muted">
      {[["var(--action)", "Current period"], ["var(--accent)", "Previous period"], ["#36b779", "Gain"], ["#ff8966", "Loss"]].map(([color, label]) =>
        <span key={label} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ backgroundColor: color }} />{t(label)}</span>)}
    </div>
    <h4 id="muscle-balance-period" className="mt-4 mb-1.5 text-xs font-semibold text-muted">{t("Muscle balance period")}</h4>
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-labelledby="muscle-balance-period">
      {ranges.map(([id, label]) => <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)}
        className={`min-h-10 px-1 text-xs font-semibold ${range === id ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(label)}</button>)}
    </div>
    <p className="mt-2 text-xs text-muted">{t("Based on how evenly logged sets are distributed across six muscle groups.")} {t("Changes are in percentage points.")}</p>
    {current.total === 0 && <p className="mt-2 text-sm text-muted">{t("No classified sets in this period.")}</p>}
  </article>;
}
