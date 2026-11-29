import type { ReactNode } from "react";

export const PageHeader = ({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) => (
  <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div><div className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#718078]">{eyebrow}</div><h1 className="text-[30px] font-semibold leading-tight tracking-[-.045em] sm:text-[36px]">{title}</h1><p className="mt-2 max-w-2xl text-sm text-muted">{description}</p></div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </div>
);
