import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";

export type SelectOption = { value: string; label: string };
export const SelectMenu = ({ label, value, options, onChange, icon: Icon, hideLabel = false, className = "", hint, disabled = false }: { hideLabel?: boolean; className?: string; hint?: string; disabled?: boolean; icon?: LucideIcon; label: string; value: string; options: SelectOption[]; onChange: (value: string) => void }) => {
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
  return <div className={`field themed-select ${className}`} ref={root} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    <label id={`${id}-label`} className={hideLabel ? "sr-only" : "label"} htmlFor={`${id}-trigger`}>{label}</label>
    <button id={`${id}-trigger`} ref={trigger} type="button" disabled={disabled} className="themed-select-trigger" aria-describedby={hint ? `${id}-hint` : undefined} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-labelledby={`${id}-label ${id}-value`} onClick={() => { setActive(selectedIndex); setOpen(current => !current); }} onKeyDown={event => {
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) { event.preventDefault(); setActive(event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : selectedIndex); setOpen(true); }
    }}>{Icon && <Icon size={15} aria-hidden="true" />}<span id={`${id}-value`}>{options.find(option => option.value === value)?.label ?? options[0]?.label}</span><ChevronDown size={15} aria-hidden="true" /></button>
    {open && <div ref={list} id={`${id}-list`} style={{ maxHeight: placement.height, ...(placement.above ? { top: "auto", bottom: "calc(100% + 6px)" } : {}) }} role="listbox" aria-labelledby={`${id}-label`} className="themed-select-options" onKeyDown={event => {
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
    }}>{options.map((option, index) => <button type="button" key={option.value} ref={element => { items.current[index] = element; }} role="option" aria-selected={option.value === value} tabIndex={active === index ? 0 : -1} onFocus={() => setActive(index)} onClick={() => choose(option)}><span>{option.label}</span>{option.value === value && <Check size={14} aria-hidden="true" />}</button>)}</div>}
    {hint && <small id={`${id}-hint`} className="field-hint">{hint}</small>}
  </div>;
};
