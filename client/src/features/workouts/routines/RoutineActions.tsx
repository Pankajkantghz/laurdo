import { CalendarPlus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../../lib/language";

export function RoutineActions({ routine, disabled, removing, onSchedule, onEdit, onRemove }: {
  routine: { title: string };
  disabled: boolean;
  removing: boolean;
  onSchedule: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };
  const actionClass = "flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium hover:bg-accent-soft focus-visible:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";
  return <div ref={root} className="relative shrink-0" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
  }}>
    <button ref={trigger} type="button" aria-label={`Options for ${routine.title}`} aria-expanded={open}
      className="grid size-10 place-items-center text-muted hover:bg-soft hover:text-ink aria-expanded:bg-soft aria-expanded:text-accent focus-visible:outline-2 focus-visible:outline-accent"
      onClick={() => {
        if (!open && trigger.current) setAbove(window.innerHeight - trigger.current.getBoundingClientRect().bottom < 210);
        setOpen(value => !value);
      }}><MoreVertical size={19} aria-hidden="true" /></button>
    {open && <div className={`absolute right-0 z-40 w-56 bg-soft p-1.5 text-ink shadow-[0_8px_24px_#0006] ${above ? "bottom-full mb-1" : "top-full mt-1"}`}>
      <p className="truncate px-3 pb-2 pt-2 text-xs font-semibold text-muted" title={routine.title}>{routine.title}</p>
      <button type="button" className={actionClass} disabled={disabled || removing} onClick={() => choose(onSchedule)}>
        <CalendarPlus size={18} className="shrink-0 text-accent" aria-hidden="true" />{t("Schedule")}
      </button>
      <button type="button" className={actionClass} disabled={disabled || removing} onClick={() => choose(onEdit)}>
        <Pencil size={18} className="shrink-0 text-accent" aria-hidden="true" />{t("Edit routine")}
      </button>
      <div className="mx-3 my-1 border-t border-line" />
      <button type="button" className={`${actionClass} text-[var(--danger)]`} disabled={removing} onClick={() => choose(onRemove)}>
        <Trash2 size={18} className="shrink-0" aria-hidden="true" />{t("Remove routine")}
      </button>
    </div>}
  </div>;
}
