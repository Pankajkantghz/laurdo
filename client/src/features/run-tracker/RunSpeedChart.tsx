import { useMemo, useState, type PointerEvent } from "react";
import { clockText, routeSpeeds } from "./gps-utils";
import type { RoutePoint } from "./types";

export function RunSpeedChart({ points, average, initialInspect = false, maxMetersPerSecond = 12 }: { points: RoutePoint[]; average: number | null; initialInspect?: boolean; maxMetersPerSecond?: number }) {
  const [index, setIndex] = useState<number | null>(initialInspect ? 0 : null);
  const { readings, end, ceiling, line, singletons } = useMemo(() => {
    const readings = routeSpeeds(points, maxMetersPerSecond);
    const end = Math.max(1, ((points.at(-1)?.timestamp ?? 0) - (points[0]?.timestamp ?? 0)) / 1000);
    const high = readings.reduce((max, r) => Math.max(max, r.kmh), average ?? 0);
    const ceiling = Math.max(4, Math.ceil(high / 4) * 4);
    const singletons: number[] = [];
    const line = readings.map((r, i) => {
      if (r.start && (i === readings.length - 1 || readings[i + 1].start)) singletons.push(i);
      return (r.start ? "M" : "L") + (r.seconds / end * 1000).toFixed(2) + " " + (100 - r.kmh / ceiling * 100).toFixed(2);
    }).join(" ");
    return { readings, end, ceiling, line, singletons };
  }, [points, average, maxMetersPerSecond]);

  if (!readings.length) return <p className="mb-3 text-sm text-muted">Too few GPS readings for a speed graph.</p>;
  const selected = index == null ? null : readings[index];
  const position = (r: typeof readings[number]) => ({ left: r.seconds / end * 100 + "%", bottom: r.kmh / ceiling * 100 + "%" });
  const inspect = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const time = (event.clientX - bounds.left) / bounds.width * end;
    let lo = 0, hi = readings.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (readings[mid].seconds < time) lo = mid + 1;
      else hi = mid;
    }
    setIndex(lo > 0 && time - readings[lo - 1].seconds < readings[lo].seconds - time ? lo - 1 : lo);
  };
  return <section className="run-chart mb-3 p-4 tabular-nums">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h3 className="text-sm font-bold">Speed <span className="text-xs font-normal text-muted">km/h</span></h3>
      <span className="text-xs text-accent">{selected ? clockText(selected.seconds) + " · " + selected.kmh.toFixed(1) + " km/h" : "Tap to inspect"}</span>
    </div>
    <div className="relative mt-5 mb-6 ml-7 mr-1 h-28 touch-pan-y cursor-crosshair select-none outline-offset-4"
      role="slider" tabIndex={0} aria-label="Speed by elapsed time" aria-valuemin={0} aria-valuemax={readings.length - 1}
      aria-valuenow={index ?? 0} aria-valuetext={clockText((selected ?? readings[0]).seconds) + ", " + (selected ?? readings[0]).kmh.toFixed(1) + " km/h"}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); inspect(e); }}
      onPointerMove={e => { if (e.buttons || e.pointerType === "mouse") inspect(e); }}
      onFocus={() => setIndex(i => i ?? 0)}
      onKeyDown={e => {
        const i = index ?? 0;
        const keys: Record<string, number> = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: readings.length - 1 };
        if (Object.hasOwn(keys, e.key)) {
          e.preventDefault();
          setIndex(Math.min(readings.length - 1, Math.max(0, keys[e.key])));
        }
      }}>
      {[0, 1, 2, 3, 4].map(n => <div key={n} className="absolute w-full border-t border-line" style={{ bottom: n * 25 + "%" }}>
        <span className="absolute right-full mr-2 -translate-y-1/2 text-[10px] text-muted">{n * ceiling / 4}</span>
      </div>)}
      {average != null && <div className="absolute w-full border-t border-dashed border-mint" style={{ bottom: average / ceiling * 100 + "%" }} />}
      <svg aria-hidden="true" className="absolute size-full overflow-visible text-accent" viewBox="0 0 1000 100" preserveAspectRatio="none">
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {singletons.map(i => <span key={i} className="absolute size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent" style={position(readings[i])} />)}
      {selected && <>
        <div className="absolute h-full border-l border-ink/50" style={{ left: position(selected).left }} />
        <span className="absolute size-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-accent" style={position(selected)} />
      </>}
      <div className="absolute top-full mt-1 flex w-full justify-between text-[10px] text-muted">
        <span>00:00</span><span>{clockText(end / 2)}</span><span>{clockText(end)}</span>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
      <span>Elapsed time</span>
      {average != null && <span className="flex items-center gap-1.5"><span className="w-5 border-t border-dashed border-mint" /> Average</span>}
    </div>
    {readings.some(r => r.estimated) && <p className="mt-2 text-xs text-muted">Includes speeds estimated from GPS positions.</p>}
  </section>;
}
