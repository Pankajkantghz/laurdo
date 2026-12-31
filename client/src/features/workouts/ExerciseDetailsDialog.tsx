import { useLanguage } from "../../lib/language";
import { Plus, X } from "lucide-react";
import { ExerciseGuide, exerciseDisplayName } from "../exercises/ExerciseGuide";
import { MovementPreview } from "../exercises/ExerciseGif";
import { getExerciseMedia } from "../exercises/exercise-media";
import { Dialog } from "../../components/ui/dialog";
import type { ExerciseOption } from "./WorkoutForm";
import { programExamples } from "./programs/program-day";

function Demonstration({ exercise }: { exercise: ExerciseOption }) {
  const { t } = useLanguage();
  const { hasHuman } = getExerciseMedia(exercise.name, exercise.canonicalName);
  const examples = !exercise.guide && !hasHuman && programExamples(exercise.name);
  if (examples && examples.length) return <section className="grid gap-4">
    <h3 className="text-sm text-muted">{examples.length === 1 ? t("Base movement example") : t("Movements in this drill")}</h3>
    {examples.map(name => <div className="grid gap-2" key={name}>
      <h4 className="text-sm font-semibold">{name}</h4>
      <MovementPreview name={name} detail />
    </div>)}
  </section>;
  return <>
    <MovementPreview key={exercise.id} name={exercise.name} canonicalName={exercise.canonicalName} animationUrl={exercise.guide?.animationUrl} detail />
    <ExerciseGuide guide={exercise.guide} showIllustrationNotice={!hasHuman} detail />
    {!exercise.guide && <p className="text-sm text-muted">{t("Movement information isn’t available for this exercise yet.")}</p>}
  </>;
}

export const ExerciseDetailsDialog = ({ exercise, onClose, actionLabel, onAction }: {
  exercise: ExerciseOption | null;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
}) => {
  const { t } = useLanguage();
  return <Dialog
  open={Boolean(exercise)}
  onOpenChange={open => { if (!open) onClose(); }}
  title={exercise ? exerciseDisplayName(exercise) : t("Exercise details")}
  page elevated
  className="exercise-detail-page flex flex-col !overflow-hidden [&>header]:shrink-0 [&>header]:flex-col [&>header]:items-start [&>header]:gap-1 [&>header>button]:-ml-2 [&>header>button]:size-10 max-md:[&>header]:gap-0 max-md:[&>header>button]:!size-11"
  contentClassName="!mt-3 max-md:!mt-2 flex min-h-0 flex-1 flex-col"
>
  {exercise && <><div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
    <div className="grid gap-3"><Demonstration exercise={exercise} /></div>
  </div>
    {onAction && actionLabel && <footer className="shrink-0 border-t border-line bg-canvas pt-3 pb-[max(8px,env(safe-area-inset-bottom))]"><div className="mx-auto max-w-2xl"><button type="button" onClick={onAction} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-on-bright hover:bg-accent/90">
      {actionLabel === "Remove from workout" ? <X size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{actionLabel === "Remove from workout" || actionLabel === "Add to workout" ? t(actionLabel) : actionLabel}
    </button></div></footer>}
  </>}
</Dialog>;
};
