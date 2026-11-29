import type { HTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from "react";

export const Table = ({ className = "", ...props }: HTMLAttributes<HTMLTableElement>) => <div className="w-full overflow-x-auto"><table className={`data-table ${className}`} {...props} /></div>;
export const Th = ({ className = "", ...props }: ThHTMLAttributes<HTMLTableCellElement>) => <th className={`data-th ${className}`} {...props} />;
export const Td = ({ className = "", ...props }: TdHTMLAttributes<HTMLTableCellElement>) => <td className={`data-td ${className}`} {...props} />;
