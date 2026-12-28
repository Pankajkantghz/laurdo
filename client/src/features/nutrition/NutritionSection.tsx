import { useLanguage } from "../../lib/language";
import { Save, NotebookPen, Droplets } from "lucide-react";
import { DailyNutritionHistory } from "./DailyNutritionHistory";
import { type FormEvent } from "react";
import { NutritionGoals } from "./NutritionGoals";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";

export type Nutrition = { date: string; calories: number; protein: number; carbs: number; fat: number; fibre: number; waterMl: number; missingNutrients?: string[] };
export const nutrientFields = [
  { key: "calories", label: "Calories", unit: "kcal", step: "1" },
  { key: "protein", label: "Protein", unit: "g", step: "0.1" },
  { key: "carbs", label: "Carbohydrates", unit: "g", step: "0.1" },
  { key: "fat", label: "Fat", unit: "g", step: "0.1" },
  { key: "fibre", label: "Fibre", unit: "g", step: "0.1" },
  { key: "waterMl", label: "Water", unit: "ml", step: "1" },
] as const;
type Props = {
  intake: Nutrition; history: { entries: Nutrition[]; averages: Record<string, number> }; date: string;
  draft: Record<string, string>; loading: boolean;
  updateField: (key: string, value: string) => void; save: (event: FormEvent) => void; selectDate: (date: string) => void;
};

export const NutritionSection = ({ intake, history, date, draft, loading, updateField, save, selectDate }: Props) => {
  const { t } = useLanguage();
  const changed = nutrientFields.some(({ key }) => Number(draft[key] || 0) !== intake[key]);
  const addWater = (amount: number) => updateField("waterMl", String(Number(draft.waterMl || 0) + amount));
  return <div className="grid min-w-0 gap-5">
    <NutritionGoals intake={intake} />
    <div className="grid min-w-0 grid-cols-2 items-stretch gap-5 max-md:grid-cols-1 max-md:gap-4.5">
      <aside className="order-1 h-full min-w-0 md:col-start-1 md:row-start-1">
        <Card className="h-full min-h-0 rounded-[14px] shadow-none">
          <CardHeader className="px-6 pt-6 pb-4.5 max-md:px-5 max-md:pt-5 max-md:pb-4">
            <div className="flex items-center justify-between gap-4">
              <CardTitle><span className="inline-flex items-center gap-2"><NotebookPen size={16} aria-hidden="true" />{t('Daily log')}</span></CardTitle>
              <Field className="w-35 flex-none [&>label]:sr-only [&>input]:h-9 [&>input]:min-h-9 [&>input]:rounded-lg [&>input]:py-1.5 [&>input]:text-[11px]" label={t("Daily log date")} aria-label={t("Choose the date for this nutrition log")} type="date" value={date} onChange={event => { if (event.target.value) selectDate(event.target.value); }} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{t('Enter your totals for the day. Update them anytime.')}</p>
          </CardHeader>
          <CardContent className="flex-1 px-6 pt-0 pb-6 max-md:px-5 max-md:pb-5">
            <form className="h-full" onSubmit={save}>
              <fieldset className="flex h-full min-h-0 flex-col" disabled={loading}>
                <div className="grid min-w-0 grid-cols-3 gap-x-3 gap-y-4.5 max-md:grid-cols-2 max-md:gap-4">
                  {nutrientFields.map((item) => <Field key={item.key} className="w-full min-w-0 flex-none [&>label]:text-[10px] [&>input]:box-border [&>input]:h-10.5 [&>input]:min-h-10.5 [&>input]:w-full [&>input]:min-w-0 [&>input]:max-w-full [&>input]:rounded-lg [&>input]:border-line [&>input]:bg-soft [&>input]:px-2.5 [&>input]:text-sm focus-within:[&>input]:bg-surface max-md:[&>input]:h-11 max-md:[&>input]:min-h-11 max-md:[&>input]:text-base" label={`${t(item.label)} (${item.unit})`} type="number" inputMode="decimal" min="0" step={item.step} value={draft[item.key] ?? "0"} onChange={(event) => updateField(item.key, event.target.value)} />)}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line py-4">
                  <span className="inline-flex items-center gap-2 text-[11px] text-muted"><Droplets size={15} aria-hidden="true" />{t('Add water')}</span>
                  <div className="flex flex-wrap gap-2">{[250, 500, 750].map((amount) => <button className="min-h-9 rounded-md border border-line bg-transparent px-2.5 py-1.5 text-[11px] text-muted hover:bg-soft hover:text-ink" key={amount} type="button" onClick={() => addWater(amount)}>+{amount} ml</button>)}</div>
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-line pt-5" data-changed={changed}>
                  <span className="text-[10px] text-muted" role="status">{changed ? t("Unsaved changes") : t("Up to date")}</span>
                  <Button className="min-h-10 px-4.5 text-xs" type="submit" disabled={loading || !changed}><Save size={15} aria-hidden="true" />{loading ? t("Saving…") : t("Save changes")}</Button>
                </div>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      </aside>
      <div className="order-2 h-full min-w-0 md:col-start-2 md:row-start-1">
        <DailyNutritionHistory entries={history.entries} selectedDate={date} onSelect={(next) => { selectDate(next); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>
    </div>
  </div>;
};
