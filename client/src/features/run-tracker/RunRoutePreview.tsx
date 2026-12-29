import type { RoutePoint } from "./types";

export function RunRoutePreview({ points }: { points: RoutePoint[] }) {
  const width = 320;
  const height = 180;
  const padding = 24;
  const first = points[0];
  const longitudeScale = first ? Math.cos(first.latitude * Math.PI / 180) : 1;

  let longitudeOffset = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const projected = points.map((point, index) => {
    const previous = points[index - 1];
    if (previous) {
      const step = point.longitude - previous.longitude;
      longitudeOffset += step > 180 ? step - 360 : step < -180 ? step + 360 : step;
    }
    const x = longitudeOffset * longitudeScale;
    const y = first.latitude - point.latitude;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    return { x, y, segment: point.segment };
  });

  const hasRoute = projected.some((point, index) => {
    const previous = projected[index - 1];
    return previous?.segment === point.segment && (previous.x !== point.x || previous.y !== point.y);
  });

  if (!hasRoute) {
    return <div className="run-muted grid aspect-video place-items-center border border-[#3c3c3c] bg-[#202121] text-sm">
      No GPS route available
    </div>;
  }

  const scale = Math.min((width - padding * 2) / (maxX - minX), (height - padding * 2) / (maxY - minY));
  const fitted = projected.map(point => ({
    ...point,
    x: width / 2 + (point.x - (minX + maxX) / 2) * scale,
    y: height / 2 + (point.y - (minY + maxY) / 2) * scale,
  }));
  const path = fitted.map((point, index) => {
    const command = fitted[index - 1]?.segment === point.segment ? "L" : "M";
    return `${command}${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }).join(" ");
  const finish = fitted[fitted.length - 1];

  return <svg viewBox={`0 0 ${width} ${height}`} className="block aspect-video w-full border border-[#3c3c3c] bg-[#202121]"
    role="img" aria-label="Recorded GPS route">
    <path d={path} fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={finish.x} cy={finish.y} r="4" fill="#ff694f" stroke="white" strokeWidth="2" />
  </svg>;
}
