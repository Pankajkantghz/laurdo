import { useLanguage } from "../../lib/language";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export type ProgressMetric = { label: string; value: ReactNode; unit?: string; detail?: ReactNode };

const metricSurfaces = ["bg-lavender", "bg-butter", "bg-blush", "bg-mint"];

export const ProgressMetricGrid = ({ metrics }: { metrics: ProgressMetric[] }) => {
  const { t } = useLanguage();
  return (
  <dl className="grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
    {metrics.map((metric, index) => <div className={`min-w-0 rounded-panel px-3.5 py-3.5 text-on-bright [--accent:var(--color-on-bright)] sm:px-4 sm:py-4 ${metricSurfaces[index % metricSurfaces.length]}`} key={metric.label}>
      <dt className="min-h-7 text-[10px] font-medium leading-[1.4] sm:text-[11px]">{t(metric.label)}</dt>
      <dd className="mt-2 flex min-h-7 min-w-0 items-baseline gap-1 text-[20px] font-semibold leading-tight tracking-tight tabular-nums sm:text-[22px]">{metric.value}{metric.unit && <small className="shrink-0 text-[10px] font-normal">{t(metric.unit)}</small>}</dd>
      {metric.detail && <p className="mt-1.5 text-[10px] leading-4">{metric.detail}</p>}
    </div>)}
  </dl>
  );
};

export const AdditionalMetrics = ({ metrics, label = "More insights" }: { metrics: ProgressMetric[]; label?: string }) => {
  const { t } = useLanguage();
  return (
  <details className="group rounded-xl border border-line bg-surface">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-xs font-medium text-muted transition-colors hover:bg-soft hover:text-ink [&::-webkit-details-marker]:hidden">
      {t(label)}<ChevronDown className="shrink-0 transition-transform group-open:rotate-180" size={16} aria-hidden="true" />
    </summary>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-line px-4 py-4">
      {metrics.map(metric => <div className="min-w-0" key={metric.label}>
        <dt className="text-[10px] leading-relaxed text-muted">{metric.label}</dt>
        <dd className="mt-1.5 flex min-w-0 items-baseline gap-1 text-sm font-semibold tabular-nums">{metric.value}{metric.unit && <small className="shrink-0 text-[10px] font-normal text-muted">{t(metric.unit)}</small>}</dd>
      </div>)}
    </dl>
  </details>
);
};
