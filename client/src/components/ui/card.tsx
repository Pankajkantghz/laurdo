import type { HTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

export const Card = ({ className = "", ...props }: HTMLAttributes<HTMLElement>) => <section className={twMerge("flex h-auto flex-col rounded-2xl border border-line bg-surface shadow-[0_4px_20px_#00000004]", className)} {...props} />;
export const CardHeader = ({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) => <div className={twMerge("flex flex-col gap-1.5 px-5 pt-5 pb-3 max-md:px-4.5 max-md:pt-4.5 max-[380px]:px-4 max-[380px]:pt-4", className)} {...props} />;
export const CardTitle = ({ className = "", ...props }: HTMLAttributes<HTMLHeadingElement>) => <h2 className={twMerge("text-[17px] font-bold tracking-[-.035em] text-ink", className)} {...props} />;
export const CardDescription = ({ className = "", ...props }: HTMLAttributes<HTMLParagraphElement>) => <p className={twMerge("text-sm text-muted", className)} {...props} />;
export const CardContent = ({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) => <div className={twMerge("px-5 pt-2 pb-5 max-md:px-4.5 max-md:pb-4.5 max-[380px]:px-4 max-[380px]:pb-4", className)} {...props} />;
