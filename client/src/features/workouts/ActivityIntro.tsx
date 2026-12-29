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
      className={`fixed inset-0 z-[300] grid place-items-center ${activity === "RUN" || activity === "GYM" ? "bg-black text-white" : "bg-[#0d0906] text-[#fff3dd]"}`}>
      <div aria-hidden="true" className="select-none text-[30px] font-semibold leading-[0.98] tracking-[0.045em] sm:text-[34px]">
        <span className="block">{introNames[activity]}</span>
        <span className="block">/ON</span>
      </div>
    </div>, document.body,
  );
}
