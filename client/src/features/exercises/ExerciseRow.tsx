import type { ReactNode } from "react";
import { useLanguage } from "../../lib/language";
import { ExerciseGif } from "./ExerciseGif";

export function ExerciseRow({ name, canonicalName, sets, onOpen, children }: {
  name: string;
  canonicalName?: string;
  sets: number;
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const thumbClass = "block size-9 shrink-0 overflow-hidden [&>*]:!size-full [&>*]:!rounded-none";
  const image = <ExerciseGif name={name} canonicalName={canonicalName} compact still />;

  return (
    <div className="relative flex min-h-11 min-w-0 items-center gap-2 bg-exercise-row p-1">
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-label={`View ${name} animation and details`}
          className={`${thumbClass} ${children ? "" : "after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-accent"}`}>
          {image}
        </button>
      ) : <span className={thumbClass}>{image}</span>}
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere text-xs leading-snug">
          <strong className="font-semibold tabular-nums">{sets} {t(sets === 1 ? "set" : "sets")}</strong> {name}
        </p>
        {children}
      </div>
    </div>
  );
}
