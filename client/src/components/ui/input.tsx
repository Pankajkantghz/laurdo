import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

const controlClasses = "min-h-12 rounded-2xl border border-line bg-canvas px-3.5 py-3 text-sm text-ink placeholder:text-muted shadow-none focus:border-moss focus:bg-surface focus:outline-[3px] focus:outline-accent-soft focus:shadow-none max-md:text-base";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className = "", ...props }, ref) => <input ref={ref} className={twMerge("input h-12", controlClasses, className)} {...props} />);
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className = "", ...props }, ref) => <textarea ref={ref} className={twMerge("textarea", controlClasses, "min-h-24 resize-none overflow-y-hidden [field-sizing:content]", className)} {...props} />);
export const Label = ({ className = "", ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label className={twMerge("label mb-2 text-xs text-ink", className)} {...props} />;
