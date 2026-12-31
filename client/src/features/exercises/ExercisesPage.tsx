import { ExerciseGuide, exerciseDisplayName, type GuidedExercise } from "./ExerciseGuide";
import { Dialog } from "../../components/ui/dialog";
import { ExerciseGif, MovementPreview, hasExerciseGif } from "./ExerciseGif";
import { getExerciseMedia } from "./exercise-media";
import { SelectMenu } from "../../components/common/SelectMenu";
import { useExerciseSearch } from "./use-exercise-search";
import { indexExercises } from "./exercise-search";
import { useEffect, useMemo, useState } from "react";
import { CirclePlay, Search } from "lucide-react";
import { Card, CardContent } from "../../components/ui/card";
import { PageHeader } from "../../components/common/PageHeader";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";

type Exercise = GuidedExercise & { id: string; description?: string | null; category: string; movementFocus?: string | null; userId?: string | null };

export const ExercisesPage = () => {
  const { api } = useApi();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [category, setCategory] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api.request<{ data: Exercise[] }>("/exercises", { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setExercises(result.data); })
      .catch(err => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load exercises");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api]);

  const [preview, setPreview] = useState<Exercise | null>(null);
  const equipmentTypes = [...new Set(exercises.flatMap(item => item.guide?.equipment ?? []))].sort();
  const search = query.trim().toLowerCase();
  const index = useMemo(() => indexExercises(exercises), [exercises]);
  const matches = useExerciseSearch(index, search);
  const scores = useMemo(() => new Map(matches.map(match => [match.exercise, match.score])), [matches]);
  const visible = exercises.flatMap(item => {
    if (scope === "custom" && !item.userId || scope === "global" && item.userId) return [];
    if (category !== "all" && item.category !== category) return [];
    if (difficulty !== "all" && item.guide?.difficulty !== difficulty) return [];
    if (equipment !== "all" && !item.guide?.equipment.includes(equipment)) return [];
    const guide = item.guide;
    const score = scores.get(item) ?? 0;
    const matchesMetadata = item.description?.toLowerCase().includes(search) ||
      guide && [...guide.primaryMuscles, ...guide.secondaryMuscles, ...guide.equipment]
        .some(value => value.toLowerCase().includes(search));
    return score || matchesMetadata ? [{ item, score }] : [];
  }).sort((a, b) => b.score - a.score).map(({ item }) => item);
  return <>
    <PageHeader eyebrow="Movement library" title="Exercises" description={loading || error ? "" : `${visible.length} of ${exercises.length} exercises`} />
    <Feedback error={error} loading={loading} />
    <Card className="mt-5">
      <CardContent className="p-4 sm:p-5">
        <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
          <div className="relative col-span-full">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              className="h-12 min-h-12 border-line bg-surface pl-9 max-md:text-base"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search exercises, muscles or equipment"
              aria-label="Search exercises"
            />
          </div>
          <SelectMenu hideLabel label="Exercise scope" value={scope} onChange={setScope} options={[{ value: "all", label: "All exercises" }, { value: "global", label: "Shared catalog" }, { value: "custom", label: "My exercises" }]} />
          <SelectMenu hideLabel label="Exercise category" value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...["CHEST", "BACK", "SHOULDER", "BICEPS", "TRICEPS", "FOREARMS", "ABS", "LEG", "GLUTES", "CARDIO", "FLEXIBILITY", "OTHER"].map(value => ({ value, label: value.toLowerCase().replaceAll("_", " ").replace(/^./, first => first.toUpperCase()) }))]} />
          <SelectMenu hideLabel label="Difficulty" value={difficulty} onChange={setDifficulty}
            options={[{ value: "all", label: "All levels" }, ...["Beginner", "Intermediate", "Advanced"].map(value => ({ value, label: value }))]} />
          <SelectMenu hideLabel label="Equipment" value={equipment} onChange={setEquipment}
            options={[{ value: "all", label: "All equipment" }, ...equipmentTypes.map(value => ({ value, label: value }))]} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((exercise) => (
            <div key={exercise.id} className="group relative flex min-w-0 gap-3 rounded-2xl border border-line bg-surface p-4 transition-shadow has-[button]:hover:shadow-md">
              <ExerciseGif name={exercise.name} canonicalName={exercise.canonicalName} />
              <div className="min-w-0 flex-1">
                <div className="text-sm leading-snug font-semibold">{exerciseDisplayName(exercise)}</div>
                <div className="mt-1 line-clamp-2 min-h-8 text-[11px] leading-4 text-muted">{exercise.guide ? exercise.guide.equipment.join(" · ") : exercise.description}</div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold tracking-wide [&>span]:rounded-full [&>span]:px-2 [&>span]:py-1">
                  <span className="bg-soft text-muted">{exercise.category.replaceAll("_", " ")}</span>
                  {exercise.guide && <span className="bg-accent-soft text-accent">{exercise.guide.difficulty}</span>}
                  {exercise.userId && <span className="bg-accent-soft text-accent">Yours</span>}
                </div>
                {hasExerciseGif(exercise.name, exercise.canonicalName) && (
                  <button
                    type="button"
                    aria-label={`Preview ${exerciseDisplayName(exercise)}`}
                    aria-haspopup="dialog"
                    onClick={() => setPreview(exercise)}
                    className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-moss after:absolute after:inset-0 after:rounded-2xl group-hover:underline focus-visible:after:ring-2"
                  >
                    <CirclePlay size={16} aria-hidden="true" /> View movement
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      {!loading && !error && !visible.length && <div className="py-12 text-center text-sm text-muted">No exercises match this search.</div>}
    </CardContent></Card>

    {preview && (
      <Dialog open title={exerciseDisplayName(preview)} className="max-w-md" onOpenChange={() => setPreview(null)}>
        <MovementPreview name={preview.name} canonicalName={preview.canonicalName} animationUrl={preview.guide?.animationUrl} />
        <ExerciseGuide guide={preview.guide} showIllustrationNotice={!getExerciseMedia(preview.name, preview.canonicalName).hasHuman} />
        {!preview.guide && preview.description && <p className="mt-2 text-sm leading-relaxed text-muted">{preview.description}</p>}
      </Dialog>
    )}
  </>;
};
