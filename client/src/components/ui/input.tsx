import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export const Input = ({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) => <input className={`input ${className}`} {...props} />;
export const Textarea = ({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={`textarea ${className}`} {...props} />;
export const Label = ({ className = "", ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => <label className={`label ${className}`} {...props} />;
