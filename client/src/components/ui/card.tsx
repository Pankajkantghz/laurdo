import type { HTMLAttributes } from "react";

export const Card = ({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) => <section className={`card ${className}`} {...props} />;
export const CardHeader = ({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) => <div className={`card-header ${className}`} {...props} />;
export const CardTitle = ({ className = "", ...props }: HTMLAttributes<HTMLHeadingElement>) => <h2 className={`card-title ${className}`} {...props} />;
export const CardDescription = ({ className = "", ...props }: HTMLAttributes<HTMLParagraphElement>) => <p className={`card-description ${className}`} {...props} />;
export const CardContent = ({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) => <div className={`card-content ${className}`} {...props} />;
