import { ArrowRight, BookmarkPlus } from "lucide-react";
import { Button } from "../../../components/ui/button";
import type { WorkoutProgram } from "./workout-programs";

export const ProgramProgression = ({ program, onAdd, adding = false }: { program: WorkoutProgram; onAdd?: () => void; adding?: boolean }) => <section className="my-6 rounded-xl border border-line bg-surface p-5 max-sm:p-4" aria-label="Using this program">
  <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start max-md:gap-3">
    <div>
      <h3 className="text-sm font-[550]">Make this plan yours</h3>
      <span className="mt-1 inline-flex items-center gap-1.75 text-[10px] text-muted max-md:flex-wrap max-md:text-xs">Save a routine <ArrowRight size={12} /> Schedule <ArrowRight size={12} /> Log your session</span>
    </div>
    {onAdd && <Button className="!inline-flex !min-h-10 !shrink-0 !items-center !gap-2 !whitespace-nowrap !rounded-lg !px-3.5 !py-2 !text-xs max-md:!w-full max-md:!min-h-11 max-md:!justify-center max-md:!text-sm" size="sm" onClick={onAdd} disabled={adding}><BookmarkPlus size={15} />{adding ? "Adding program…" : "Add to My programs"}</Button>}
  </div>
  <div className="mt-5 grid grid-cols-3 gap-3 max-md:grid-cols-1">
    <div className="rounded-lg border border-line bg-soft p-4">
      <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-[10px] font-semibold text-moss">01</span>
      <h4 className="mb-1 mt-3 text-xs font-[550] max-md:text-sm">Prepare your session</h4>
      <p className="text-[11px] leading-[1.8] text-muted max-md:text-[13px] max-md:leading-relaxed">{(program.activityType ?? "GYM") === "GYM" ? "Review the exercises below. Swap an exercise if needed, then save the routine or schedule the day. Weight is optional." : "Review the training blocks and the phase for your week. Save the routine or schedule the day; full instructions stay in the session notes."}</p>
    </div>
    <div className="rounded-lg border border-line bg-soft p-4">
      <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-[10px] font-semibold text-moss">02</span>
      <h4 className="mb-1 mt-3 text-xs font-[550] max-md:text-sm">Record what you did</h4>
      <p className="text-[11px] leading-[1.8] text-muted max-md:text-[13px] max-md:leading-relaxed">{(program.activityType ?? "GYM") === "GYM" ? "Record your actual sets and reps. Add weight to track lifting records, or select Bodyweight. Last-used weight is available as a suggestion." : "Enter the distance and duration you completed. Keep any changes to intervals or recovery in your session notes."}</p>
    </div>
    <div className="rounded-lg border border-line bg-soft p-4">
      <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-[10px] font-semibold text-moss">03</span>
      <h4 className="mb-1 mt-3 text-xs font-[550] max-md:text-sm">Follow the progression</h4>
      <p className="text-[11px] leading-[1.8] text-muted max-md:text-[13px] max-md:leading-relaxed">{program.rules.length ? "Use the plan-specific progression and recovery instructions below. They remain attached to your saved and scheduled sessions." : "This program has no progression instructions yet. Use the prescribed sessions as written; no automatic increases will be applied."}</p>
    </div>
  </div>
</section>;
