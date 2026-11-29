import { Children, useId, useState, type ReactNode } from "react";

export const InsightChartSwitcher = ({ labels, children }: { labels: string[]; children: ReactNode }) => {
  const [selected, setSelected] = useState(0);
  const id = useId();
  return <section className="insight-chart-switcher"><div className="insight-chart-options" role="group" aria-label="Choose chart">{labels.map((label, index) => <button key={label} type="button" aria-pressed={selected === index} aria-controls={`${id}-${index}`} onClick={() => setSelected(index)}>{label}</button>)}</div>{Children.toArray(children).map((child, index) => <div key={index} id={`${id}-${index}`} className="insight-chart-panel" hidden={selected !== index}>{child}</div>)}</section>;
};
