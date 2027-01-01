import { useMemo } from "react";
import { RunMap } from "./RunMap";
import type { RoutePoint } from "./types";

export function RunRoutePreview({ points, routeColor }: { points: RoutePoint[]; routeColor?: string }) {
  const previewPoints = useMemo(() => {
    let offset = 0;
    return points.map((point, index) => {
      const previous = points[index - 1];
      if (previous && point.longitude - previous.longitude > 180) offset -= 360;
      if (previous && point.longitude - previous.longitude < -180) offset += 360;
      return offset ? { ...point, longitude: point.longitude + offset } : point;
    });
  }, [points]);

  const hasRoute = previewPoints.some((point, index) => {
    const previous = previewPoints[index - 1];
    return previous?.segment === point.segment &&
      (previous.latitude !== point.latitude || previous.longitude !== point.longitude);
  });

  if (!hasRoute) {
    return <div className="run-muted grid aspect-video place-items-center border border-[#3c3c3c] bg-[#202121] text-sm">
      No GPS route available
    </div>;
  }

  return <div role="region" aria-label="Recorded GPS route" className="relative isolate aspect-video overflow-hidden border border-[#3c3c3c]">
    <RunMap points={previewPoints} position={null} preview routeColor={routeColor} />
  </div>;
}
