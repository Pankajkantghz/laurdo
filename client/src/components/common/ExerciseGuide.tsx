import { useLanguage } from "../../lib/language";
import { Dumbbell, Signal } from "lucide-react";

export type GuidedExercise = {
  name: string;
  displayName?: string;
  aliases?: string[];
  guide?: {
    equipment: string[];
    primaryMuscles: string[];
    secondaryMuscles: string[];
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    instructions: string[];
    previewNote?: string;
    animationUrl?: string;
    environments?: string[];
    commonMistakes?: string[];
    safetyInstructions?: string[];
    verificationStatus?: string;
  };
};

export function exerciseDisplayName(exercise: GuidedExercise) {
  return exercise.displayName ?? exercise.name;
}

const normalizeExerciseSearch = (text: string) => text.toLowerCase()
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ")
  .replace(/\b(pull|push)(downs?|ups?)\b/g, "$1 $2")
  .replace(/\bskullcrushers?\b/g, "skull crusher")
  .replace(/\b(skull crusher|pull down|push down|pull up|push up)s\b/g, "$1").trim();

function isOneTypo(word: string, target: string) {
  if (word.length < 4 || target.length < 4 || /\d/.test(word + target) || Math.abs(word.length - target.length) > 1) return false;
  const [shorter, longer] = word.length <= target.length ? [word, target] : [target, word];
  let index = 0;
  while (index < shorter.length && shorter[index] === longer[index]) index++;
  if (shorter.length !== longer.length) return shorter.slice(index) === longer.slice(index + 1);
  return shorter.slice(index + 1) === longer.slice(index + 1)
    || (shorter[index] === longer[index + 1] && shorter[index + 1] === longer[index]
      && shorter.slice(index + 2) === longer.slice(index + 2));
}

export function exerciseMatchScore(exercise: GuidedExercise, query: string) {
  const text = normalizeExerciseSearch(query);
  if (!text) return query.trim() ? 0 : 1;
  const terms = text.split(" ");
  let best = 0;
  for (const name of [exercise.name, exerciseDisplayName(exercise), ...(exercise.aliases ?? [])]) {
    const normalized = normalizeExerciseSearch(name);
    if (normalized === text) return 1000;
    const words = normalized.split(" ");
    const extraWords = Math.min(20, Math.max(0, words.length - terms.length));
    if (` ${normalized} `.includes(` ${text} `)) {
      best = Math.max(best, 900 - extraWords + (normalized.startsWith(`${text} `) ? 10 : 0));
      continue;
    }
    let penalty = 0;
    let matched = true;
    for (const term of terms) {
      if (words.includes(term)) continue;
      if (words.some(word => word.startsWith(term))) penalty += 30;
      else if (words.some(word => isOneTypo(term, word))) penalty += 120;
      else { matched = false; break; }
    }
    if (matched) best = Math.max(best, 700 - Math.min(penalty, 500) - extraWords);
  }
  return best;
}

export function matchesExercise(exercise: GuidedExercise, query: string) {
  return exerciseMatchScore(exercise, query) > 0;
}

/** Keep name matches first, then include muscles and equipment in picker search. */
export function exercisePickerSearchScore(exercise: GuidedExercise, query: string, relatedTerms: string[]) {
  const nameScore = exerciseMatchScore(exercise, query);
  if (!query.trim() || nameScore) return nameScore;
  const terms = normalizeExerciseSearch(query).split(" ").filter(Boolean);
  const words = normalizeExerciseSearch([exercise.name, exerciseDisplayName(exercise), ...(exercise.aliases ?? []), ...relatedTerms].join(" ")).split(" ");
  return terms.length && terms.every(term => words.some(word => word.startsWith(term))) ? 100 : 0;
}

export function ExerciseGuide({ guide }: Pick<GuidedExercise, "guide">) {
  const { t } = useLanguage();
  if (!guide) return null;
  return (
    <div className="mt-4 grid gap-4 text-sm leading-relaxed">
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
          {guide.verificationStatus === "PENDING_HUMAN_REVIEW" && <p className="text-muted">{t('Illustration pending human review.')}</p>}
        </section>
      )}
      {guide.previewNote && <p className="border-l-2 border-accent pl-3 text-xs leading-relaxed text-muted">{guide.previewNote}</p>}
    </div>
  );
}
