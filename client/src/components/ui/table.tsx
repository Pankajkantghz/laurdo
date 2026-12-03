import type { HTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

export const Table = ({ className = "", ...props }: HTMLAttributes<HTMLTableElement>) => <div className="w-full overflow-x-auto"><table className={twMerge("w-full text-xs max-md:min-w-115 [&_tbody_tr:hover_td]:bg-soft", className)} {...props} /></div>;
export const Th = ({ className = "", ...props }: ThHTMLAttributes<HTMLTableCellElement>) => <th className={twMerge("border-line px-3 py-3.5 text-left text-[10px] font-normal text-muted max-md:whitespace-nowrap", className)} {...props} />;
export const Td = ({ className = "", ...props }: TdHTMLAttributes<HTMLTableCellElement>) => <td className={twMerge("border-line px-3 py-4 text-ink max-md:whitespace-nowrap", className)} {...props} />;
