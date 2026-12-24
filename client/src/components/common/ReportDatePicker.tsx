import { useLanguage } from "../../lib/language";
import { CalendarDays } from "lucide-react";
import { Field } from "./Field";
import { Button } from "../ui/button";
import { todayKey } from "../../lib/api";

export const ReportDatePicker = ({ date, onChange }: { date: string; onChange: (date: string) => void }) => {
  const { t } = useLanguage();
  return <div className="flex shrink-0 items-center gap-2 max-md:w-full" role="group" aria-label={t("Report date")}>
    <Field className="w-35 flex-none max-md:w-auto max-md:min-w-0 max-md:flex-1 [&>label]:sr-only [&>input]:h-10 [&>input]:min-h-10 [&>input]:rounded-lg [&>input]:py-2 [&>input]:text-xs" label={t("Date")} aria-label={t("Select report date")} type="date" value={date} onChange={event => { if (event.target.value) onChange(event.target.value); }} />
    <Button variant="outline" className="h-10 min-h-10 rounded-lg border border-line bg-transparent px-3.5 text-xs text-ink hover:bg-soft" onClick={() => onChange(todayKey())}>
      <CalendarDays size={15} aria-hidden="true" />{t("Today")}
    </Button>
  </div>;
};
