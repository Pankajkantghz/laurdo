import { useLanguage } from "../../lib/language";
import { Dumbbell, Signal } from "lucide-react";

import type { GuidedExercise } from "./exercise-search";
export { exerciseDisplayName, exerciseMatchScore, exercisePickerSearchScore, matchesExercise, type GuidedExercise } from "./exercise-search";

export function ExerciseGuide({ guide, detail = false, showIllustrationNotice = true }: Pick<GuidedExercise, "guide"> & { detail?: boolean; showIllustrationNotice?: boolean }) {
  const { t } = useLanguage();
  if (!guide) return null;
  return (
    <div className={detail ? "exercise-detail-guide grid gap-3 text-sm leading-relaxed" : "mt-4 grid gap-4 text-sm leading-relaxed"}>
      <div className="flex flex-wrap gap-2 text-xs font-medium">
        <span className="inline-flex items-center gap-2 rounded-lg bg-accent-soft px-2.5 py-2 text-accent">
          <Signal size={15} aria-hidden="true" />{t(guide.difficulty)}
        </span>
        <span className="inline-flex items-center gap-2 rounded-lg bg-soft px-2.5 py-2">
          <Dumbbell className="shrink-0" size={15} aria-hidden="true" />{guide.equipment.join(" · ")}
        </span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        <dt className="text-muted">{t('Primary')}</dt><dd>{guide.primaryMuscles.join(", ")}</dd>
        <dt className="text-muted">{t('Secondary')}</dt><dd>{guide.secondaryMuscles.join(", ")}</dd>
        {guide.environments && <><dt className="text-muted">{t('Setting')}</dt><dd>{guide.environments.join(" · ")}</dd></>}
      </dl>
      <section>
        <h3 className="mb-2 font-semibold">{t('How to do it')}</h3>
        <ol className="grid gap-2">
          {guide.instructions.map((step, i) => (
            <li key={step} className="flex gap-2.5">
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-soft text-xs font-semibold">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </section>
      {guide.safetyInstructions && (
        <section className="grid gap-1 text-xs leading-relaxed">
          <h3 className="font-semibold">{t('Form and safety')}</h3>
          <p>{guide.safetyInstructions.join(" ")}</p>
          {guide.commonMistakes && <p className="text-muted">Avoid {guide.commonMistakes.map(item => item.toLowerCase()).join(" and ")}.</p>}
          {showIllustrationNotice && guide.verificationStatus === "PENDING_HUMAN_REVIEW" && <p className="text-muted">{t('Illustration pending human review.')}</p>}
        </section>
      )}
      {guide.previewNote && <p className="border-l-2 border-accent pl-3 text-xs leading-relaxed text-muted">{guide.previewNote}</p>}
    </div>
  );
}
