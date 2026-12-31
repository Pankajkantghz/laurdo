import { nutritionProgress } from "./nutrition-progress";

export function NutritionProgressRing({ value, target, label }: { value?: number; target?: number; label?: string }) {
  const progress = nutritionProgress(value, target);
  const known = value !== undefined && Number.isFinite(value) && target !== undefined && Number.isFinite(target) && target > 0;
  const percent = known ? Math.max(0, Math.round(value / target * 100)) : null;
  return <span className="home-calorie-ring relative grid place-items-center"
    role={known ? "progressbar" : undefined} aria-hidden={known ? undefined : true}
    aria-label={known ? label ?? "Calorie goal consumed" : undefined} aria-valuemin={known ? 0 : undefined}
    aria-valuemax={known ? 100 : undefined} aria-valuenow={known ? Math.round(progress) : undefined}
    aria-valuetext={percent !== null ? `${percent}% of calorie goal` : undefined}>
    <svg viewBox="0 0 100 100" className="block size-full" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="42" fill="none" stroke="black" strokeOpacity=".24" strokeWidth="10" />
      {progress > 0 && <circle cx="50" cy="50" r="42" fill="none" stroke="white" strokeWidth="10"
        pathLength="100" strokeDasharray={`${progress} 100`} strokeLinecap="butt" transform="rotate(-90 50 50)" />}
    </svg>
    {percent !== null && <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums sm:text-base" aria-hidden="true">{percent}%</span>}
  </span>;
}
