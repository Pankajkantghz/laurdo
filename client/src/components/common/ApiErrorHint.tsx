import { CircleHelp } from "lucide-react";
import type { ReactNode } from "react";

export const ApiErrorHint = ({ children }: { children: ReactNode }) => <div className="api-hint flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed"><CircleHelp size={15} className="mt-0.5 shrink-0" />{children}</div>;
