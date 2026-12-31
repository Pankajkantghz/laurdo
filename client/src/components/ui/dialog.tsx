import { useLanguage } from "../../lib/language";
import { ArrowLeft, X } from "lucide-react";
import { createPortal } from "react-dom";
import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from "react";

// Portals lose the CSS scope of the page section that opened them.
export const DialogTheme = createContext("");

const openDialogStack: HTMLDivElement[] = [];

export const Dialog = ({ open, onOpenChange, title, description, children, className = "", titleClassName = "", contentClassName = "", mobileCloseLabel = "Back", popup = false, squarePopup = false, page = false, elevated = false, compactMobileHeader = false, hideHeader = false, headerBackClassName = "" }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode; className?: string; titleClassName?: string; contentClassName?: string; mobileCloseLabel?: "Back" | "Done"; popup?: boolean; squarePopup?: boolean; page?: boolean; elevated?: boolean; compactMobileHeader?: boolean; hideHeader?: boolean; headerBackClassName?: string;
}) => {
  const { t } = useLanguage();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onOpenChange);
  closeRef.current = onOpenChange;
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const wasBodyScrollLocked = document.body.classList.contains("overflow-hidden");
    const panel = panelRef.current;
    if (!panel) return;
    openDialogStack.push(panel);
    document.body.classList.add("overflow-hidden");
    panel.focus();
    const onKey = (event: KeyboardEvent) => {
      if (openDialogStack.at(-1) !== panel) return;
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(false); }
      if (event.key !== "Tab") return;
      const controls = [...panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
      )].filter((element) => element.getClientRects().length);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panelRef.current)) {
        event.preventDefault(); first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const stackIndex = openDialogStack.lastIndexOf(panel);
      if (stackIndex >= 0) openDialogStack.splice(stackIndex, 1);
      if (!wasBodyScrollLocked) document.body.classList.remove("overflow-hidden");
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);
  const theme = useContext(DialogTheme);
  if (!open) return null;
  return createPortal(<div className={`fixed inset-0 ${theme} ${page ? (elevated ? "z-[220] bg-canvas" : "z-[90] bg-canvas") : `${elevated || popup ? "z-[210]" : "z-[60]"} grid grid-cols-[minmax(0,1fr)] place-items-center bg-black/70 p-5 ${popup ? "" : "backdrop-blur-[8px]"} max-md:items-end max-md:p-0`}`} onMouseDown={(event) => { if (event.target === event.currentTarget) onOpenChange(false); }}>
    <div ref={panelRef} tabIndex={-1} role="dialog" data-mobile-layout={popup ? "sheet" : "page"} aria-modal="true" aria-label={title} aria-describedby={description ? descriptionId : undefined} className={`relative max-h-[calc(100dvh-48px)] w-[min(640px,calc(100vw-40px))] overflow-y-auto overscroll-contain rounded-panel border border-line bg-surface p-6 outline-none [scrollbar-gutter:stable] ${popup ? `max-md:!h-auto max-md:!max-h-[92dvh] max-md:!w-full max-md:!max-w-full ${squarePopup ? "" : "max-md:!rounded-t-[24px] max-md:!rounded-b-none"} max-md:!border-0 max-md:!px-5 max-md:!pt-5 max-md:!pb-[max(20px,env(safe-area-inset-bottom))] max-md:scrollbar-gutter-auto` : hideHeader ? "max-md:!h-dvh max-md:!max-h-dvh max-md:!w-full max-md:!max-w-full max-md:!rounded-none max-md:!border-0 max-md:!pb-0 max-md:scrollbar-gutter-auto" : "max-md:!h-dvh max-md:!max-h-dvh max-md:!w-full max-md:!max-w-full max-md:!rounded-none max-md:!border-0 max-md:!pb-[calc(24px+env(safe-area-inset-bottom))] max-md:scrollbar-gutter-auto"} max-md:[&_.field_input:not([type=checkbox]):not([type=radio])]:!min-h-12 max-md:[&_.field_input:not([type=checkbox]):not([type=radio])]:!rounded-lg max-md:[&_.field_input:not([type=checkbox]):not([type=radio])]:!border max-md:[&_.field_input:not([type=checkbox]):not([type=radio])]:!border-line max-md:[&_.field_input:not([type=checkbox]):not([type=radio])]:!bg-surface max-md:[&_.themed-select-trigger]:!min-h-12 max-md:[&_.themed-select-trigger]:!rounded-lg max-md:[&_.field_textarea]:!rounded-lg max-md:[&_.field_textarea]:!border max-md:[&_.field_textarea]:!border-line max-md:[&_.field_textarea]:!bg-surface md:p-7 ${page ? "!h-dvh !max-h-dvh !w-full !max-w-full !rounded-none !border-0 !bg-canvas max-md:!px-4 max-md:!pt-[max(6px,env(safe-area-inset-top))]" : popup ? "" : compactMobileHeader ? "max-md:!px-5 max-md:!pt-[max(6px,env(safe-area-inset-top))]" : hideHeader ? "max-md:!p-0" : "max-md:!px-5 max-md:!pt-[calc(20px+env(safe-area-inset-top))]"} [&_form]:min-w-0 [&_input[type=date]]:max-w-full [&_input[type=datetime-local]]:max-w-full ${className}`}>
      {!hideHeader && (popup ? <header className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0"><h2 id={titleId} className={`break-words text-lg font-bold tracking-tight ${titleClassName}`}>{title}</h2>{description && <p id={descriptionId} className="mt-1 text-sm text-muted">{description}</p>}</div>
        <button type="button" className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas" onClick={() => onOpenChange(false)} aria-label={t("Close")}><X size={18} /></button>
      </header> : page ? <header className="mx-auto flex w-full max-w-2xl items-center gap-3">
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg text-ink max-md:-ml-2 hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent" onClick={() => onOpenChange(false)} aria-label={t("Back")}><ArrowLeft size={21} aria-hidden="true" /></button>
        <h2 id={titleId} className={`min-w-0 wrap-anywhere text-xl font-semibold tracking-tight ${titleClassName}`}>{title}</h2>
      </header> : <div className="relative isolate min-h-11 pr-14 max-md:pr-0">
        <div className="hidden items-center gap-4 max-md:flex">
          <button type="button" className={`grid shrink-0 place-items-center rounded-lg text-ink hover:bg-soft ${compactMobileHeader ? "-ml-3 size-11" : "size-10"} ${headerBackClassName}`} onClick={() => onOpenChange(false)} aria-label={t("Back")}><ArrowLeft size={21} aria-hidden="true" /></button>
          <h2 id={titleId} className={`min-w-0 flex-1 text-lg font-semibold leading-tight ${titleClassName}`}>{title}</h2>
          {mobileCloseLabel === "Done" && <button type="button" className="grid min-h-11 min-w-14 place-items-center rounded-lg px-2 text-sm font-semibold text-moss" onClick={() => onOpenChange(false)}>Done</button>}
        </div>
        {description && <p id={descriptionId} className="mt-2 hidden text-sm leading-relaxed text-muted max-md:block">{description}</p>}
        <div className="min-w-0 max-md:hidden"><h2 id={`${titleId}-desktop`} className={`pt-1.5 text-xl leading-[1.35] font-semibold tracking-tight wrap-anywhere ${titleClassName}`}>{title}</h2>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>
        <button type="button" className="absolute top-0 right-0 grid size-11 shrink-0 place-items-center rounded-full bg-soft text-muted hover:bg-canvas max-md:hidden" onClick={() => onOpenChange(false)} aria-label={t("Close")}><X size={18} /></button>
      </div>)}
      <div className={`mt-6 ${page ? "mx-auto w-full max-w-2xl" : ""} ${contentClassName}`}>{children}</div>
    </div>
  </div>, document.body);
};
