import { Children, useId, useState, type ReactNode } from "react";

export const InsightChartSwitcher = ({ labels, children }: { labels: string[]; children: ReactNode }) => {
  const [selected, setSelected] = useState(0);
  const id = useId();
  return <section className="col-span-full mt-5 min-w-0"><div className="mb-3.5 flex flex-wrap gap-1.5" role="group" aria-label="Choose chart">{labels.map((label, index) => <button key={label} type="button" aria-pressed={selected === index} aria-controls={`${id}-${index}`} onClick={() => setSelected(index)} className="min-h-10 rounded-lg px-3.5 py-2 text-xs text-muted aria-pressed:bg-soft aria-pressed:font-medium aria-pressed:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss">{label}</button>)}</div>{Children.toArray(children).map((child, index) => <div key={index} id={`${id}-${index}`} hidden={selected !== index}>{child}</div>)}</section>;
};
