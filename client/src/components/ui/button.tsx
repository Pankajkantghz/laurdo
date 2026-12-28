import type { ButtonHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "danger";
  size?: "default" | "sm" | "icon";
};

const variants = {
  default: "bg-action text-on-bright hover:bg-action-hover",
  outline: "border border-line bg-surface text-ink hover:bg-soft hover:text-ink",
  ghost: "bg-transparent text-muted hover:bg-soft hover:text-ink",
  danger: "bg-[#c93f4b] text-white",
};

const sizes = {
  default: "min-h-11.5 px-4.5 text-[13px]",
  sm: "min-h-10 px-3 text-xs",
  icon: "min-h-11 w-11 p-0",
};

export const Button = ({ className = "", variant = "default", size = "default", ...props }: ButtonProps) => (
  <button className={twMerge(`button min-h-12 inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap transition-[background-color,color,border-color] duration-150 button-${variant} button-${size} rounded-full font-[650] disabled:cursor-not-allowed disabled:opacity-55 [&>svg]:shrink-0`, variants[variant], sizes[size], className)} {...props} />
);
