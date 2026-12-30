import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ActivityType } from "../../lib/activity-types";

const introNames: Record<ActivityType, string> = {
  GYM: "WORKOUT", RUN: "RUN", CYCLING: "RIDE", WALK: "WALK",
  SWIMMING: "SWIM", HIKING: "HIKE", ROWING: "ROW", YOGA: "YOGA", OTHER: "ACTIVITY",
};

export function ActivityIntro({ activity, onComplete }: { activity: ActivityType; onComplete: () => void }) {
  const completeRef = useRef(onComplete);
  useEffect(() => { completeRef.current = onComplete; }, [onComplete]);
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => completeRef.current(), reducedMotion ? 0 : 850);
    return () => window.clearTimeout(timer);
  }, [activity]);

  return createPortal(
    <div role="status" aria-live="polite" aria-label={`Opening ${introNames[activity].toLowerCase()}`}
      className="fixed inset-0 z-[300] grid place-items-center bg-canvas text-ink">
      <div aria-hidden="true" className={`select-none leading-[0.98] sm:text-[34px] ${activity === "GYM" ? "text-[28px] font-bold" : "text-[30px] font-semibold tracking-[0.045em]"}`}>
        <span className="block">{introNames[activity]}</span>
        <span className={`block ${activity === "GYM" ? "text-accent" : ""}`}>/ON</span>
      </div>
    </div>, document.body,
  );
}
