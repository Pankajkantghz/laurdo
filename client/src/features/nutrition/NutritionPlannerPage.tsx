import { DialogTheme } from "../../components/ui/dialog";
import { NutritionGoals } from "./NutritionGoals";

const emptyIntake = { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, waterMl: 0 };

export function NutritionPlannerPage({ custom = false }: { custom?: boolean }) {
  return <DialogTheme.Provider value="nutrition-unchanged">
    <NutritionGoals intake={emptyIntake} plannerPage={!custom} customPage={custom} />
  </DialogTheme.Provider>;
}
