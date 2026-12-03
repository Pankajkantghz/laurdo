import { CircleHelp } from "lucide-react";
import type { ReactNode } from "react";

export const ApiErrorHint = ({ children }: { children: ReactNode }) => <div className="flex items-start gap-2 rounded-xl border border-line bg-soft p-3 text-xs leading-relaxed text-muted"><CircleHelp size={15} className="mt-0.5 shrink-0" />{children}</div>;
