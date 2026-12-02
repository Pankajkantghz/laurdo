import { useId, useState } from "react";
import { prettyDate } from "../../lib/api";

type Point = { date?: string; label: string; value: number };

export const TrendChart = ({ points, label, unit, domain, emptyTitle = "No records yet", emptyDescription = "Log an activity to see your progression." }: { points: Point[]; label: string; unit: string; domain?: [string, string]; emptyTitle?: string; emptyDescription?: string }) => {
  const id = useId().replaceAll(":", "");
  const [active, setActive] = useState<number | null>(null);
  if (!points.length) return <div className="trend-chart trend-chart-empty"><svg viewBox="0 0 640 250" className="w-full" role="img" aria-label={`${label}: no data. X axis: date. Y axis: ${unit}.`}><line x1="60" y1="24" x2="60" y2="205" stroke="var(--subtle)" strokeWidth="1" /><line x1="60" y1="205" x2="620" y2="205" stroke="var(--subtle)" strokeWidth="1" /><text x="49" y="209" textAnchor="end" fill="var(--subtle)" fontSize="11">0</text><text x="60" y="14" fill="var(--subtle)" fontSize="11">{unit}</text><text x="340" y="239" textAnchor="middle" fill="var(--subtle)" fontSize="11">Date</text>{domain && <><text x="60" y="224" fill="var(--subtle)" fontSize="10">{prettyDate(domain[0])}</text><text x="620" y="224" textAnchor="end" fill="var(--subtle)" fontSize="10">{prettyDate(domain[1])}</text></>}<text x="340" y="115" textAnchor="middle" fill="var(--subtle)" fontSize="14">{emptyTitle}</text><text x="340" y="139" textAnchor="middle" fill="var(--subtle)" fontSize="11">{emptyDescription}</text></svg></div>;
  const width = 640, height = 250, left = 55, right = 20, top = 26, bottom = 52;
  const max = Math.max(1, ...points.map((point) => point.value)) * 1.1;
  const domainStart = domain ? Date.parse(domain[0]) : 0;
  const domainEnd = domain ? Date.parse(domain[1]) : 0;
  const x = (index: number) => domain && points[index].date ? left + (Date.parse(points[index].date!.slice(0, 10)) - domainStart) / Math.max(86400000, domainEnd - domainStart) * (width - left - right) : left + (points.length === 1 ? (width - left - right) / 2 : index / (points.length - 1) * (width - left - right));
  const y = (value: number) => height - bottom - value / max * (height - top - bottom);
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.value)}`).join(" ");
  const current = points[active ?? points.length - 1] ?? points[points.length - 1];
  return <div className="trend-chart">
    <div aria-live="polite" className="trend-chart-readout mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted"><span>{current.label}</span><span className="text-lg font-semibold text-ink">{current.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} <small className="text-xs font-normal text-muted">{unit}</small></span></div>
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="img" aria-label={label}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent, #f35b32)" stopOpacity=".3" /><stop offset="100%" stopColor="var(--accent, #f35b32)" stopOpacity=".02" /></linearGradient></defs>
      <line x1={left} x2={left} y1={top} y2={height - bottom} stroke="var(--subtle)" strokeWidth="1" />
      <line x1={left} x2={width - right} y1={height - bottom} y2={height - bottom} stroke="var(--subtle)" strokeWidth="1" />
      <text x={left} y={14} fill="var(--subtle)" fontSize="11">{unit}</text>
      <text x={(left + width - right) / 2} y={height - 5} fill="var(--subtle)" fontSize="11" textAnchor="middle">Date</text>
      {[0, 1, 2, 3, 4].map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(max * tick / 4)} y2={y(max * tick / 4)} stroke="currentColor" opacity=".1" /><text x={left - 10} y={y(max * tick / 4) + 4} textAnchor="end" fill="currentColor" fontSize="10" opacity=".65">{(max * tick / 4).toLocaleString(undefined, { maximumFractionDigits: max < 10 ? 1 : 0 })}</text></g>)}
      <path d={`${path} L${x(points.length - 1)},${height - bottom} L${x(0)},${height - bottom} Z`} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke="var(--accent, #f35b32)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((point, index) => <circle key={`${point.label}-${index}`} cx={x(index)} cy={y(point.value)} r={active === index ? 6 : 4} fill="var(--accent, #f35b32)" stroke="var(--chart-surface, white)" strokeWidth="2" tabIndex={0} role="button" aria-label={`${point.label}: ${point.value} ${unit}`} onClick={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}><title>{point.label}: {point.value} {unit}</title></circle>)}
      {Array.from({ length: 5 }, (_, index) => {
        const fraction = index / 4;
        const date = domain ? new Date(domainStart + fraction * (domainEnd - domainStart)).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" }) : points[Math.round(fraction * (points.length - 1))].label;
        return <text key={index} x={left + fraction * (width - left - right)} y={height - 27} textAnchor={index === 0 ? "start" : index === 4 ? "end" : "middle"} fill="var(--subtle)" fontSize="11">{date}</text>;
      })}
    </svg>
    <p className="trend-chart-hint mt-1 text-[11px] text-muted">Tap, hover, or focus a point to explore its value.</p>
  </div>;
};
