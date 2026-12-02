import "./nutrition-log.css";
import { Save, NotebookPen, Droplets } from "lucide-react";
import { DailyNutritionHistory } from "./DailyNutritionHistory";
import { type FormEvent } from "react";
import { NutritionGoals } from "./NutritionGoals";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { prettyDate } from "../../lib/api";

export type Nutrition = { date: string; calories: number; protein: number; carbs: number; fat: number; fibre: number; waterMl: number };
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
  const changed = nutrientFields.some(({ key }) => Number(draft[key] || 0) !== intake[key]);
  const addWater = (amount: number) => updateField("waterMl", String(Number(draft.waterMl || 0) + amount));
  return <div className="nutrition-page nutrition-redesign">

    <NutritionGoals intake={intake} />
    <div className="nutrition-workspace">
      <div className="nutrition-main-column">

        <DailyNutritionHistory entries={history.entries} selectedDate={date} onSelect={(next) => { selectDate(next); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>
      <aside className="nutrition-log-column"><Card className="nutrition-log"><CardHeader><div className="nutrition-log-heading"><CardTitle><span className="app-icon-label"><NotebookPen size={16} aria-hidden="true" />Daily log</span></CardTitle><span>{prettyDate(date)}</span></div><p className="nutrition-log-description">Enter your totals for the day. Update them anytime.</p></CardHeader><CardContent><form onSubmit={save}><fieldset disabled={loading}><div className="nutrition-log-fields">{nutrientFields.map((item) => <Field key={item.key} label={`${item.label} (${item.unit})`} type="number" inputMode="decimal" min="0" step={item.step} value={draft[item.key] ?? "0"} onChange={(event) => updateField(item.key, event.target.value)} />)}</div><div className="nutrition-water-entry"><span className="app-icon-label"><Droplets size={15} aria-hidden="true" />Add water</span><div className="nutrition-water-presets">{[250, 500, 750].map((amount) => <button key={amount} type="button" onClick={() => addWater(amount)}>+{amount} ml</button>)}</div></div><div className="nutrition-log-footer" data-changed={changed}><span role="status">{changed ? "Unsaved changes" : "Up to date"}</span><Button type="submit" disabled={loading || !changed}><Save size={15} aria-hidden="true" />{loading ? "Saving…" : "Save changes"}</Button></div></fieldset></form></CardContent></Card></aside>
    </div>
  </div>;
};
