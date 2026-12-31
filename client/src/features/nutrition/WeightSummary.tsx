import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { weightUnit, formatWeight } from "./weight-units";

export const WeightSummary = () => {
  const { user } = useApi();
  const { t } = useLanguage();
  const unit = weightUnit(user?.id);
  const currentWeight = user?.weightKg ? formatWeight(user.weightKg, unit) : "N/A";
  return <section className="mt-1 grid gap-2.5" aria-labelledby="nutrition-weight-heading">
    <h2 id="nutrition-weight-heading" className="text-base font-bold">{t("Log weight")}</h2>
    <div className="flex min-w-0 items-center justify-between gap-3 bg-surface px-3 py-2">
      <Link to="/nutrition/weight" aria-label={`${t("Weight history")}, ${currentWeight}`}
        className="flex min-h-11 min-w-0 flex-1 items-center wrap-anywhere text-base font-bold text-ink no-underline hover:text-accent">
        {currentWeight}
      </Link>
      <Link to="/nutrition/weight/add" state={{ from: "/nutrition" }} aria-label={t("Log weight")}
        className="grid size-11 shrink-0 place-items-center bg-action text-on-bright hover:bg-action-hover">
        <Plus size={18} aria-hidden="true" />
      </Link>
    </div>
  </section>;
};
