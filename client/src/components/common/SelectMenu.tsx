import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { twMerge } from "tailwind-merge";

export type SelectOption = { value: string; label: string };
const heightClasses = ["max-h-25", "max-h-27.5", "max-h-30", "max-h-32.5", "max-h-35", "max-h-37.5", "max-h-40", "max-h-42.5", "max-h-45", "max-h-47.5", "max-h-50", "max-h-52.5", "max-h-55", "max-h-57.5", "max-h-60", "max-h-62.5", "max-h-65", "max-h-67.5", "max-h-70", "max-h-72.5", "max-h-75"];
export const SelectMenu = ({ label, value, options, onChange, icon: Icon, hideLabel = false, className = "", hint, disabled = false, alignMenuRight = false }: { hideLabel?: boolean; className?: string; hint?: string; disabled?: boolean; alignMenuRight?: boolean; icon?: LucideIcon; label: string; value: string; options: SelectOption[]; onChange: (value: string) => void }) => {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState({ above: false, height: 300 });
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useRef({ value: "", time: 0 });
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value));
  const heightClass = heightClasses[Math.min(heightClasses.length - 1, Math.max(0, Math.round((placement.height - 100) / 10)))];
  useEffect(() => {
    if (!open) return;
    const position = () => {
      const bounds = trigger.current?.getBoundingClientRect();
      if (!bounds) return;
      const below = window.innerHeight - bounds.bottom - 16;
      const above = bounds.top - 16;
      const flip = below < 220 && above > below;
      setPlacement({ above: flip, height: Math.min(300, Math.max(100, flip ? above : below)) });
    };
    position();
    window.addEventListener("resize", position);
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("resize", position); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const item = items.current[active];
    item?.focus({ preventScroll: true });
    if (item && list.current) {
      const menu = list.current;
      if (item.offsetTop < menu.scrollTop) menu.scrollTop = item.offsetTop;
      else if (item.offsetTop + item.offsetHeight > menu.scrollTop + menu.clientHeight) menu.scrollTop = item.offsetTop + item.offsetHeight - menu.clientHeight;
    }
  }, [open, active, placement.height]);
  const choose = (option: SelectOption) => { onChange(option.value); setOpen(false); trigger.current?.focus(); };
  return <div className={twMerge("field themed-select relative min-w-0", alignMenuRight ? "w-45 shrink-0 max-md:w-40" : "flex-1", className)} ref={root} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    <label id={`${id}-label`} className={hideLabel ? "sr-only" : "label mb-1.5 block text-[11px]"} htmlFor={`${id}-trigger`}>{label}</label>
    <button id={`${id}-trigger`} ref={trigger} type="button" disabled={disabled} className="themed-select-trigger flex min-h-10 w-full items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-3 py-2.25 text-left text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-11" aria-describedby={hint ? `${id}-hint` : undefined} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-labelledby={`${id}-label ${id}-value`} onClick={() => { setActive(selectedIndex); setOpen(current => !current); }} onKeyDown={event => {
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) { event.preventDefault(); setActive(event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : selectedIndex); setOpen(true); }
    }}>{Icon && <Icon size={15} className="shrink-0 text-muted" aria-hidden="true" />}<span id={`${id}-value`} className="min-w-0 flex-1 truncate">{options.find(option => option.value === value)?.label ?? options[0]?.label}</span><ChevronDown size={15} className="shrink-0 text-muted" aria-hidden="true" /></button>
    {open && <div ref={list} id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className={twMerge("themed-select-options absolute z-40 w-full min-w-45 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.25 text-ink shadow-[0_8px_24px_#00000026]", alignMenuRight ? "right-0 left-auto" : "left-0", heightClass, placement.above ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]")} onKeyDown={event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setActive(current => (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length); }
      if (event.key === "Home" || event.key === "End") { event.preventDefault(); setActive(event.key === "Home" ? 0 : options.length - 1); }
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== " ") {
        event.preventDefault();
        const now = Date.now();
        search.current = { value: (now - search.current.time < 600 ? search.current.value : "") + event.key.toLowerCase(), time: now };
        const match = options.findIndex(option => option.label.toLowerCase().startsWith(search.current.value));
        if (match >= 0) setActive(match);
      }
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    }}>{options.map((option, index) => <button className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-full px-3 py-2 text-left text-xs leading-relaxed focus:outline-none max-md:min-h-11 max-md:text-[13px] ${option.value === value ? "bg-action text-on-bright" : "hover:bg-soft focus:bg-soft"}`} type="button" key={option.value} ref={element => { items.current[index] = element; }} role="option" aria-selected={option.value === value} tabIndex={active === index ? 0 : -1} onFocus={() => setActive(index)} onClick={() => choose(option)}><span className="min-w-0 flex-1 truncate">{option.label}</span>{option.value === value && <Check size={14} aria-hidden="true" />}</button>)}</div>}
    {hint && <small id={`${id}-hint`} className="text-[11px] leading-relaxed text-muted">{hint}</small>}
  </div>;
};
