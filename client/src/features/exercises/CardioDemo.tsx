import { useEffect, useState } from "react";

import { movementScene } from "./MovementScenes";

const movements = ["jumping jacks", "high knees", "butt kicks"];

export function hasCardioDemo(name: string) {
  const key = name.trim().toLowerCase();
  return movements.includes(key) || Boolean(movementScene(key));
}

export function CardioDemo({ name, active }: { name: string; active: boolean }) {
  const movement = name.trim().toLowerCase();
  const scene = movementScene(movement);
  const duration = movement === "shuttle runs" ? 4600 : movement.startsWith("kettlebell") ? 4200 : scene ? 2000 : 1500;
  const jumping = movement === "jumping jacks";
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame: number;
    let previous = performance.now();
    const animate = (now: number) => {
      const elapsed = Math.min(now - previous, 60);
      previous = now;
      setPhase(value => (value + elapsed / duration) % 1);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, duration]);

  const opening = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
  const bounce = 5 * Math.sin(phase * 2 * Math.PI) ** 2;
  const drop = jumping ? 56 * (1 - Math.cos(opening * Math.PI / 6)) : 0;
  return <svg viewBox="0 0 180 180" role="img" aria-label={name + " movement illustration"}
    className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
    {scene ? scene(movement, phase * Math.PI * 2) : <>
    <path d="M24 161H156" stroke="currentColor" opacity=".2" />
    <g transform={`translate(90 ${100 + drop - bounce})`} stroke="currentColor" strokeWidth="8" fill="none">
      <circle cy="-56" r="10" fill="currentColor" stroke="none" />
      <path d="M0 -36V-5" strokeWidth="20" stroke="var(--action)" />
      {[-1, 1].map(side => {
        const lift = Math.max(0, side * Math.cos(phase * 2 * Math.PI));
        const kneeDrive = movement === "high knees";
        const thigh = jumping ? -side * opening * 30 : lift * (kneeDrive ? -90 : 12);
        const shin = jumping ? 0 : lift * (kneeDrive ? 90 : 125);
        const arm = jumping ? -side * (10 + opening * 150) : side * Math.cos(phase * 2 * Math.PI) * 47;
        return <g key={side} opacity={!jumping && side === -1 ? 0.48 : 1}>
          <g transform={`translate(${jumping ? side * 5 : 0} 0) rotate(${thigh})`}>
            <path d="M0 0V28" />
            <g transform={`translate(0 28) rotate(${shin})`}>
              <path d="M0 0V28" />
              <path d={jumping ? `M0 0h${side * 7}` : "M0 0h10"} transform="translate(0 28)" stroke="var(--accent)" />
            </g>
          </g>
          <g transform={`translate(${jumping ? side * 10 : 0} -35) rotate(${arm})`} strokeWidth="7">
            <path d={jumping ? "M0 0V46" : "M0 0V23H22"} />
          </g>
        </g>;
      })}
    </g>
    </>}
  </svg>;
}
