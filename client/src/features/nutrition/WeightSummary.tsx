import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { weightUnit, formatWeight } from "./weight-units";

export const WeightSummary = ({ calorieGoal }: { calorieGoal: number | null }) => {
  const { user } = useApi();
  const unit = weightUnit(user?.id);
  return <section className="mt-5 grid gap-2.5" aria-label="Log weight">
    <h2 className="text-[20px] font-bold tracking-[-.03em]">Log weight</h2>
    <div className="grid grid-cols-2 gap-2.5 text-on-bright">
      <div className="flex min-w-0 items-center justify-between gap-1 rounded-[20px] bg-lavender p-4">
        <Link to="/nutrition/weight" className="min-w-0 text-on-bright no-underline">
          <p className="text-xs">Current</p><strong className="text-lg">{user?.weightKg ? formatWeight(user.weightKg, unit) : "N/A"}</strong>
        </Link>
        <Link to="/nutrition/weight/add" state={{ from: "/nutrition" }} aria-label="Log weight" className="grid size-10 shrink-0 place-items-center rounded-full bg-action text-on-bright"><Plus size={19} /></Link>
      </div>
      <div className="min-w-0 rounded-[20px] bg-mint p-4"><p className="text-xs">Daily calorie target</p><strong className="text-lg">{calorieGoal === null ? "N/A" : `${Math.round(calorieGoal).toLocaleString()} Cal`}</strong></div>
    </div>
  </section>;
};
