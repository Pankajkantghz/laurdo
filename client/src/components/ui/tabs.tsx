import type { ReactNode } from "react";

export const Tabs = ({ tabs, value, onChange }: { tabs: { id: string; label: string; icon?: ReactNode }[]; value: string; onChange: (id: string) => void }) => (
  <div role="tablist" className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-black/[.06] bg-white p-1">
    {tabs.map((tab) => <button key={tab.id} role="tab" aria-selected={value === tab.id} onClick={() => onChange(tab.id)} className={`tab-item ${value === tab.id ? "tab-item-active" : ""}`}>{tab.icon}{tab.label}</button>)}
  </div>
);
