import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Input, Label, Textarea } from "../ui/input";

type BaseProps = { label: string; hint?: string; className?: string; children?: ReactNode };
export const Field = ({ label, hint, className = "", ...props }: BaseProps & InputHTMLAttributes<HTMLInputElement>) => {
  const id = useId();
  return <div className={`field grid min-w-0 flex-1 gap-1.5 ${className}`}><Label className="mb-0 block" htmlFor={id}>{label}</Label><Input className="block w-full min-w-0" id={id} {...props} />{hint && <small className="text-[11px] leading-relaxed text-muted">{hint}</small>}</div>;
};
export const TextField = ({ label, hint, className = "", ...props }: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) => {
  const id = useId();
  return <div className={`field grid min-w-0 flex-1 gap-1.5 ${className}`}><Label className="mb-0 block" htmlFor={id}>{label}</Label><Textarea className="block w-full min-w-0" id={id} {...props} />{hint && <small className="text-[11px] leading-relaxed text-muted">{hint}</small>}</div>;
};
export { SelectMenu as SelectField } from "./SelectMenu";
