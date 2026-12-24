import { useLanguage } from "../../lib/language";
import { ArrowUpRight } from "lucide-react";

export const HomeSectionHeader = ({ title, onViewAll, className = "" }: { title: string; onViewAll: () => void; className?: string }) => {
  const { t } = useLanguage();
  return (
  <div className={`mb-4 flex w-full items-center justify-between gap-2.5 ${className}`}>
    <h2 className="text-lg font-bold">{title}</h2>
    <button className="flex min-h-10 shrink-0 items-center justify-end gap-1.5 text-xs font-medium text-accent transition-colors hover:text-ink" type="button" onClick={onViewAll}>
      {t("View all")} <ArrowUpRight size={15} aria-hidden="true" />
    </button>
  </div>
);
};
