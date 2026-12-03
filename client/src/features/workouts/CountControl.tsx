import { useId } from "react";
import { Minus, Plus } from "lucide-react";

export const CountControl = ({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void;
}) => {
  const id = useId();
  return <div className="grid gap-1.5"><label className="block text-xs font-medium text-muted" htmlFor={id}>{label}</label>
    <div className="flex h-11 min-w-0 items-center overflow-hidden rounded-[9px] border border-line bg-soft">
      <button className="grid h-11.5 w-7.5 flex-[0_0_30px] place-items-center text-muted disabled:opacity-30" type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={Number(value) <= 1} onClick={() => onChange(String(Math.max(1, Number(value || 1) - 1)))}><Minus size={16} /></button>
      <input className="w-full min-w-0 appearance-none border-0 bg-transparent text-center text-[13px] font-[650] outline-none max-md:text-base [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" id={id} type="number" inputMode="numeric" min="1" step="1" value={value} required onChange={(event) => onChange(event.target.value)} />
      <button className="grid h-11.5 w-7.5 flex-[0_0_30px] place-items-center text-muted disabled:opacity-30" type="button" aria-label={`Increase ${label.toLowerCase()}`} onClick={() => onChange(String(Number(value || 0) + 1))}><Plus size={16} /></button>
    </div>
  </div>;
};
