export type GuidedExercise = {
  name: string;
  displayName?: string;
  canonicalName?: string;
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


function prepare(exercise: GuidedExercise, relatedTerms?: string[]) {
  const names = [exercise.name, exerciseDisplayName(exercise), ...(exercise.aliases ?? [])];
  const variants = [...new Set(names.map(normalizeExerciseSearch))].map(normalized => ({
    normalized, words: normalized.split(" "),
  }));
  const related = relatedTerms && normalizeExerciseSearch([...names, ...relatedTerms].join(" ")).split(" ");
  return { variants, related };
}

function score(entry: ReturnType<typeof prepare>, text: string, terms: string[]) {
  let best = 0;
  for (const { normalized, words } of entry.variants) {
    if (normalized === text) return 1000;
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
  const { related } = entry;
  if (best || !related) return best;
  if (terms.every(term => related.some(word => word.startsWith(term)))) return 100;
  return terms.every(term => related.some(word => word.startsWith(term) || isOneTypo(term, word))) ? 90 : 0;
}

export function exercisePickerSearchScore(exercise: GuidedExercise, query: string, relatedTerms?: string[]) {
  const text = normalizeExerciseSearch(query);
  if (!text) return query.trim() ? 0 : 1;
  return score(prepare(exercise, relatedTerms), text, text.split(" "));
}

export function exerciseMatchScore(exercise: GuidedExercise, query: string) {
  return exercisePickerSearchScore(exercise, query);
}

export function matchesExercise(exercise: GuidedExercise, query: string) {
  return exerciseMatchScore(exercise, query) > 0;
}

/** Build once per catalog. Keep canonical names ahead of display names and aliases. */
export function indexExercises<T extends GuidedExercise & { id: string }>(
  exercises: T[], relatedTerms?: (exercise: T) => string[],
) {
  const byId = new Map<string, T>();
  const byName = new Map<string, T>();
  const postings = new Map<string, number[]>();
  const entries = exercises.map((exercise, index) => {
    if (!byId.has(exercise.id)) byId.set(exercise.id, exercise);
    const entry = prepare(exercise, relatedTerms?.(exercise));
    const words = new Set(entry.variants.flatMap(variant => variant.words));
    entry.related?.forEach(word => words.add(word));
    for (const word of words) {
      const ids = postings.get(word);
      if (ids) ids.push(index);
      else postings.set(word, [index]);
    }
    return entry;
  });
  function register(name: string, exercise: T) {
    const key = name.trim().toLowerCase();
    if (!byName.has(key)) byName.set(key, exercise);
  }
  for (const exercise of exercises) register(exercise.name, exercise);
  for (const exercise of exercises) register(exerciseDisplayName(exercise), exercise);
  for (const exercise of exercises) {
    exercise.aliases?.forEach(alias => register(alias, exercise));
  }

  function search(query: string) {
    const text = normalizeExerciseSearch(query);
    if (!text) return query.trim() ? [] : exercises.map(exercise => ({ exercise, score: 1 }));
    const terms = text.split(" ");
    // Every result needs the longest term. Check typos once per distinct word.
    const anchor = terms.reduce((a, b) => a.length >= b.length ? a : b);
    const candidates = new Set<number>();
    for (const [word, ids] of postings) {
      if (word.startsWith(anchor) || isOneTypo(anchor, word)) {
        for (const id of ids) candidates.add(id);
      }
    }
    const matches: { exercise: T; score: number }[] = [];
    // Preserve catalog order for ties.
    entries.forEach((entry, index) => {
      if (!candidates.has(index)) return;
      const value = score(entry, text, terms);
      if (value) matches.push({ exercise: exercises[index], score: value });
    });
    return matches;
  }
  return { byId, findByName: (name: string) => byName.get(name.trim().toLowerCase()), search };
}
