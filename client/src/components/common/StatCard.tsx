import { StreakBadge } from "./StreakBadge";
import type { LucideIcon } from "lucide-react";
import { Card } from "../ui/card";

export const StatCard = ({ label, value, detail, icon: Icon, streakDays }: { label: string; value: string | number; detail?: string; icon: LucideIcon; streakDays?: number }) => (
  <Card className="p-5"><div className="flex items-start justify-between"><div><div className="text-xs font-medium text-muted">{label}</div><div className="mt-3 text-[27px] font-semibold tracking-[-.05em]">{streakDays == null ? value : <StreakBadge value={streakDays} unit="day" />}</div>{detail && <div className="mt-1 text-[11px] text-muted">{detail}</div>}</div>{streakDays == null && <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f0f3eb] text-ink"><Icon size={17} /></span>}</div></Card>
);
