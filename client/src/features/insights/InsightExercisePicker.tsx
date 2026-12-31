import { useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { useLanguage } from "../../lib/language";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
import { ExerciseGif } from "../exercises/ExerciseGif";
import { exerciseDisplayName, indexExercises } from "../exercises/exercise-search";

export type InsightExercise = { id: string; name: string; displayName?: string; canonicalName?: string; aliases?: string[]; sessionsCount?: number };

export const InsightExercisePicker = ({
  exercises,
  selected,
  loading,
  error,
  onChoose,
  onClose,
}: {
  exercises: InsightExercise[];
  selected: string[];
  loading: boolean;
  error: string;
  onChoose: (exercise: InsightExercise) => void;
  onClose: () => void;
}) => {
  const { t, locale } = useLanguage();
  const [query, setQuery] = useState("");
  const [usedOnly, setUsedOnly] = useState(false);
  const [limit, setLimit] = useState(30);
  const index = useMemo(() => indexExercises(exercises), [exercises]);
  const visible = useMemo(() => {
    return index.search(query)
      .filter(({ exercise }) => !usedOnly || Boolean(exercise.sessionsCount))
      .sort((a, b) => b.score - a.score || (b.exercise.sessionsCount ?? 0) - (a.exercise.sessionsCount ?? 0))
      .map(({ exercise }) => exercise);
  }, [index, query, usedOnly]);

  return (
    <Dialog
      open
      compactMobileHeader
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={t("Track an exercise")}
      description={t("Add an exercise to follow its logged progress.")}
    >
      <div className="flex min-w-0 items-center gap-2 bg-canvas px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
        <Search size={17} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-subtle"
          autoFocus
          aria-label={t("Search exercises to track")}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setLimit(30); }}
          placeholder={t("Search exercises")}
        />
        {query && (
          <button
            type="button"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
            aria-label={t("Clear search")}
            onClick={() => { setQuery(""); setLimit(30); }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="my-4 flex min-h-10 items-center justify-between gap-3">
        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-xs text-muted">
          <input
            type="checkbox"
            className="size-4 accent-moss"
            checked={usedOnly}
            onChange={(event) => { setUsedOnly(event.target.checked); setLimit(30); }}
          />
          {t("Only exercises I’ve logged")}
        </label>
        <span className="shrink-0 text-[11px] tabular-nums text-subtle" aria-live="polite">
          {formatTrainingCount(locale, visible.length, "exercise")}
        </span>
      </div>

      {error && <p role="alert" className="mb-3 rounded-lg border border-line bg-soft px-3 py-2.5 text-xs leading-relaxed text-muted">{t(error)}</p>}

      <div className="max-h-[min(58dvh,520px)] overflow-y-auto overscroll-contain rounded-xl border border-line bg-canvas">
        {loading ? (
          <div role="status" className="grid gap-1 p-2">
            <span className="sr-only">{t("Loading the exercise library…")}</span>
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-[58px] animate-pulse rounded-lg bg-soft" />)}
          </div>
        ) : visible.length ? (
          <ul className="m-0 list-none p-1.5">
            {visible.slice(0, limit).map((item, index) => {
              const isSelected = selected.includes(item.id);
              return (
                <li key={item.id} className={index ? "border-t border-line/70" : ""}>
                  <button
                    className={`flex min-h-[62px] w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-moss ${isSelected ? "bg-accent-soft/50" : ""}`}
                    type="button"
                    onClick={() => onChoose(item)}
                  >
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden bg-soft [&>img]:size-full [&>img]:rounded-none [&>img]:object-contain">
                      <ExerciseGif name={item.name} canonicalName={item.canonicalName} compact />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block wrap-anywhere text-[13px] font-medium leading-snug">{exerciseDisplayName(item)}</strong>
                      <small className="mt-1 block text-[10px] leading-none text-muted">
                        {item.sessionsCount
                          ? formatMessage(t("{sessions} logged"), { sessions: formatTrainingCount(locale, item.sessionsCount, "session") })
                          : t("No sessions logged")}
                      </small>
                    </span>
                    <span className={`inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-xs ${isSelected ? "text-moss" : "bg-soft text-muted"}`}>
                      {isSelected ? <><Check size={15} aria-hidden="true" /><span className="sr-only">{t("View tracked exercise")}</span></> : <><Plus size={15} aria-hidden="true" /><span className="sr-only">{t("Track exercise")}</span></>}
                    </span>
                  </button>
                </li>
              );
            })}
            {visible.length > limit && <li>
              <button type="button" className="min-h-10 w-full bg-soft text-xs font-semibold text-accent" onClick={() => setLimit(count => count + 30)}>
                {t("Show more exercises")}
              </button>
            </li>}
          </ul>
        ) : (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 py-8 text-center">
            <span className="grid size-10 place-items-center rounded-xl bg-soft text-muted"><Search size={17} aria-hidden="true" /></span>
            <h3 className="mt-3 text-sm font-semibold">{t(usedOnly && !query ? "No logged exercises yet" : "No exercises found")}</h3>
            <p className="mt-1.5 max-w-64 text-xs leading-relaxed text-muted">
              {t(usedOnly && !query
                ? "Turn off this filter to browse the full exercise library."
                : "Try another name. You can track an exercise after logging it in a workout.")}
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
};
