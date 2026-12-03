import { SelectMenu } from "../../components/common/SelectMenu";
import { useEffect, useState } from "react";
import { Dumbbell, Search } from "lucide-react";
import { Card, CardContent } from "../../components/ui/card";
import { PageHeader } from "../../components/common/PageHeader";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";

type Exercise = { id: string; name: string; description?: string | null; category: string; movementFocus?: string | null; userId?: string | null };

export const ExercisesPage = () => {
  const { api } = useApi();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (scope !== "all") params.set("scope", scope);
      if (category !== "all") params.set("category", category);
      try {
        const result = await api.request<{ data: Exercise[] }>(
          `/exercises?${params.toString()}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setExercises(result.data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load exercises");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [api, query, scope, category]);

  const visible = exercises;
  return <>
    <PageHeader eyebrow="Movement library" title="Exercises" description="Search and explore movements for your next workout. Add custom exercises directly when building a workout." />
    <Feedback error={error} loading={loading} />
    <Card className="mt-5">
      <CardContent className="p-4 sm:p-5">
        <div className="grid gap-2 sm:grid-cols-[minmax(200px,1fr)_180px_190px]">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              className="h-12 min-h-12 border-line bg-surface pl-9 max-md:text-base"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search exercises"
              aria-label="Search exercises"
            />
          </div>
          <SelectMenu hideLabel label="Exercise scope" value={scope} onChange={setScope} options={[{ value: "all", label: "All exercises" }, { value: "global", label: "Shared catalog" }, { value: "custom", label: "My exercises" }]} />
          <SelectMenu hideLabel label="Exercise category" value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...["CHEST", "BACK", "SHOULDER", "BICEPS", "TRICEPS", "FOREARMS", "ABS", "LEG", "GLUTES", "CARDIO", "FLEXIBILITY", "OTHER"].map(value => ({ value, label: value.toLowerCase().replaceAll("_", " ").replace(/^./, first => first.toUpperCase()) }))]} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((exercise) => (
            <div key={exercise.id} className="flex min-w-0 gap-3 rounded-2xl border border-black/[.06] bg-white p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-[#526b18]">
                <Dumbbell size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{exercise.name}</div>
                <div className="mt-1 line-clamp-2 min-h-8 text-[11px] leading-4 text-muted">{exercise.description || "No description provided."}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="bg-[#f3f4ef] text-[#68746c]">{exercise.category.replaceAll("_", " ")}</span>
                  {exercise.movementFocus && exercise.movementFocus !== "OTHER" && <span className="bg-[#edf4d8] text-[#526b18]">{exercise.movementFocus.replaceAll("_", " ")}</span>}
                  {exercise.userId && <span className="bg-[#f9eee2] text-[#9a6334]">Yours</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      {!visible.length && <div className="py-12 text-center text-sm text-muted">No exercises match this search.</div>}
    </CardContent></Card>

  </>;
};
