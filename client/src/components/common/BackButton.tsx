import { ArrowLeft } from "lucide-react";
import { Link, type To } from "react-router-dom";
import { useLanguage } from "../../lib/language";

type BackButtonProps = { label?: string; className?: string } & (
  | { to: To; onClick?: never; disabled?: never }
  | { to?: never; onClick: () => void; disabled?: boolean }
);

export function BackButton({ label = "Back", className = "", ...action }: BackButtonProps) {
  const { t } = useLanguage();
  const props = {
    "aria-label": t(label),
    className: `grid size-11 shrink-0 cursor-pointer place-items-center rounded-none border-0 bg-surface text-ink transition-colors hover:bg-soft active:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${className}`,
  };
  const arrow = <ArrowLeft size={21} aria-hidden="true" />;
  return action.to !== undefined
    ? <Link {...props} to={action.to}>{arrow}</Link>
    : <button {...props} type="button" disabled={action.disabled} onClick={action.onClick}>{arrow}</button>;
}
