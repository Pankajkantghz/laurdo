import type { HTMLAttributes } from "react";

export const Badge = ({ className = "", ...props }: HTMLAttributes<HTMLSpanElement>) => <span className={`badge ${className}`} {...props} />;
