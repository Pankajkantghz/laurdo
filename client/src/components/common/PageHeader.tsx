import type { ReactNode } from "react";

export const PageHeader = ({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) => (
  <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div><div className="section-label mb-2">{eyebrow}</div><h1 className="text-[28px] font-normal leading-tight tracking-tight">{title}</h1><p className="mt-2 max-w-2xl text-sm text-muted">{description}</p></div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </div>
);
