import { useId } from "react";
import { Minus, Plus } from "lucide-react";

export const CountControl = ({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void;
}) => {
  const id = useId();
  return <div className="field"><label className="label" htmlFor={id}>{label}</label>
    <div className="exercise-counter">
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={Number(value) <= 1} onClick={() => onChange(String(Math.max(1, Number(value || 1) - 1)))}><Minus size={16} /></button>
      <input id={id} type="number" inputMode="numeric" min="1" step="1" value={value} required onChange={(event) => onChange(event.target.value)} />
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} onClick={() => onChange(String(Number(value || 0) + 1))}><Plus size={16} /></button>
    </div>
  </div>;
};
