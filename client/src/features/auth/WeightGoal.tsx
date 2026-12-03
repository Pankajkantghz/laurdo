import { useToday } from "../../lib/date-context";
import { ProfileButton } from "./ProfileButton";
import { useApi } from "../../lib/api-context";

const editButtonClasses = "!grid !size-10 !min-h-10 !shrink-0 !place-items-center !gap-0 !rounded-[10px] !border-0 !bg-transparent !p-0 !text-[0px] !text-muted hover:!bg-soft hover:!text-ink [&>svg]:!size-4.25";

export const WeightGoal = ({ showEmpty = false, showTimeline = false }: { showEmpty?: boolean; showTimeline?: boolean }) => {
  const { user } = useApi();
  const todayKey = useToday();
  const target = user?.targetWeightKg;

  if (!target || !user?.weightGoalDate) return showEmpty ? (
    <section className="rounded-xl border border-line bg-surface p-6 max-md:p-5">
      <div className="flex items-center gap-2 text-moss">
        <h2 className="m-0 text-[15px] font-semibold text-ink">Weight goal</h2>
      </div>
      <div className="flex flex-1 flex-col items-start justify-center gap-3.5 py-7">
        <p className="text-base font-semibold tracking-[-.02em]">Give your progress a direction.</p>
        <span className="max-w-75 text-[13px] leading-[1.7] text-muted">Add your current and target weight to track your Weight goal.</span>
        <ProfileButton className="mt-1.5" showLabel />
      </div>
    </section>
  ) : null;

  const current = user.weightKg;
  const start = user.goalStartWeightKg;
  const change = start == null ? null : target - start;
  const percent = current == null || start == null || change === null ? 0 : change === 0 ? (current === target ? 100 : 0) : Math.max(0, Math.min(100, (current - start) / change * 100));
  const goalDate = new Date(user.weightGoalDate).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const today = new Date(`${todayKey}T00:00:00Z`);
  const deadline = new Date(user.weightGoalDate); deadline.setUTCHours(0, 0, 0, 0);
  const daysLeft = Math.max(0, Math.round((deadline.getTime() - today.getTime()) / 86400000));
  const duration = user.goalDurationDays ?? 90;
  const weeks = Number((duration / 7).toFixed(1));
  const elapsedDays = Math.max(0, Math.min(duration, duration - daysLeft));
  const netChange = current == null || start == null ? null : current - start;
  const circumference = 2 * Math.PI * 46;
  const reached = current != null && (change === null || change === 0 ? current === target : change > 0 ? current >= target : current <= target);

  return <section className={showTimeline ? "rounded-xl border border-line bg-surface p-6 max-md:p-5" : ""}>
    <header className="flex items-center justify-between gap-3 md:gap-5">
      <div>
        <h2 className="m-0 text-[17px] leading-normal font-[550]">{weeks}-week weight goal</h2>
        <p className="mt-1.25 text-[11px] leading-[1.7] text-muted">{change == null ? "Your personal weight target" : change === 0 ? "Maintain your starting weight" : `${change > 0 ? "Gain" : "Lose"} ${Math.abs(change).toFixed(1)} kg from your starting weight`}</p>
      </div>
      <ProfileButton className={editButtonClasses} showLabel />
    </header>

    <div className="mt-5 grid min-w-0 gap-6 md:grid-cols-2 md:gap-8">
      <div className="flex min-w-0 items-center justify-between gap-5 max-md:grid max-md:grid-cols-2 max-md:justify-items-center md:pr-3">
        <div className="min-w-0 max-md:text-center">
          <span className="text-xs text-muted">Target weight</span>
          <strong className="mt-1.75 block text-[38px] leading-[1.15] font-[550] tracking-[-.045em] tabular-nums md:text-[42px]">{target}<small className="ml-1.75 text-sm font-normal tracking-normal text-muted">kg</small></strong>
          <p className="mt-2 text-[11px] text-moss">{reached ? "Target reached" : current == null ? "Add your current weight" : `${Math.abs(current - target).toFixed(1)} kg to go`}</p>
        </div>
        <div className="relative size-24 shrink-0 md:size-23" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label="Weight goal progress">
          <svg className="size-full" viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="46" fill="none" stroke="var(--soft)" strokeWidth="6" /><circle cx="56" cy="56" r="46" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} transform="rotate(-90 56 56)" /></svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-2xl font-[550] tracking-[-.04em]">{Math.round(percent)}<small className="ml-0.5 text-xs font-normal text-muted">%</small></strong>
            <span className="mt-0.5 text-[10px] text-muted">complete</span>
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <dl className="grid grid-cols-3 gap-3 max-md:text-center md:gap-4.5">
          <div><dt className="text-[10px] leading-[1.6] text-muted">Started at</dt><dd className="mt-1.5 text-xl leading-normal font-[550] tracking-tight tabular-nums md:text-[21px]">{start ?? "—"}<small className="ml-1 text-[10px] font-normal text-muted">kg</small></dd></div>
          <div><dt className="text-[10px] leading-[1.6] text-muted">Current weight</dt><dd className="mt-1.5 text-xl leading-normal font-[550] tracking-tight tabular-nums md:text-[21px]">{current ?? "—"}<small className="ml-1 text-[10px] font-normal text-muted">kg</small></dd></div>
          <div><dt className="text-[10px] leading-[1.6] text-muted">Change</dt><dd className="mt-1.5 text-xl leading-normal font-[550] tracking-tight tabular-nums md:text-[21px]">{netChange == null ? "—" : `${netChange > 0 ? "+" : ""}${netChange.toFixed(1)}`}<small className="ml-1 text-[10px] font-normal text-muted">kg</small></dd></div>
        </dl>

        {showTimeline && <section className="mt-5">
      <div className="mb-3.25 flex items-center justify-between gap-3.5">
        <h3 className="text-xs font-medium">Your timeline</h3>
        <span className="text-[10px] text-muted">{elapsedDays} of {duration} days elapsed</span>
      </div>
      <progress className="block h-1 w-full overflow-hidden rounded border-0 bg-soft accent-moss [&::-moz-progress-bar]:rounded [&::-moz-progress-bar]:bg-moss [&::-webkit-progress-bar]:rounded [&::-webkit-progress-bar]:bg-soft [&::-webkit-progress-value]:rounded [&::-webkit-progress-value]:bg-moss" value={elapsedDays} max={duration} aria-label={`${elapsedDays} of {duration} days elapsed`} />
      <div className="mt-2.5 flex justify-between text-[10px] text-muted"><span>Start</span><span>{Math.round(duration / 2)} days</span><span>Goal date</span></div>
        </section>}
      </div>
    </div>

    <p className="mt-5 text-xs leading-[1.7] text-muted">Planned pace: {change == null ? "—" : `${Math.abs(change / (duration / 7)).toFixed(2)} kg/week`}. Weight changes vary; this is a target, not a prediction.</p>
    <footer className="mt-5 grid grid-cols-2 gap-5 border-t border-soft pt-5 text-[11px] max-md:text-center">
      <div className="flex flex-col gap-1.5 max-md:items-center"><span className="text-[10px] text-muted">Goal date</span><time className="text-xs leading-normal font-medium text-ink" dateTime={user.weightGoalDate.slice(0, 10)}>{goalDate}</time></div>
      <div className="flex flex-col items-end gap-1.5 text-right max-md:items-center max-md:text-center"><span className="text-[10px] text-muted">Time remaining</span><strong className="text-xs leading-normal font-medium text-ink">{reached ? "Goal reached" : daysLeft ? `${daysLeft} days` : "Time to review"}</strong></div>
    </footer>
  </section>;
};
