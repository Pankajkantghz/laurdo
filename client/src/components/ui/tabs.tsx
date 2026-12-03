import type { ReactNode } from "react";
import { twMerge } from "tailwind-merge";

export const Tabs = ({ tabs, value, onChange }: { tabs: { id: string; label: string; icon?: ReactNode }[]; value: string; onChange: (id: string) => void }) => (
  <div role="tablist" className="flex min-h-13 max-w-full items-stretch gap-1 overflow-x-auto rounded-[14px] bg-soft p-1.25">
    {tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={value === tab.id} onClick={() => onChange(tab.id)} className={twMerge("min-h-10.5 min-w-0 flex-1 rounded-[10px] px-3.5 py-2.5 text-xs text-muted transition-colors duration-150", value === tab.id && "bg-surface text-ink shadow-[0_2px_6px_#0000000d]")}>{tab.icon}{tab.label}</button>)}
  </div>
);
