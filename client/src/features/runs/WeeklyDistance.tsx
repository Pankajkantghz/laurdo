import { localDateKey } from "../../lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";

export const WeeklyDistance = ({ runs }: { runs: { ranAt: string; distanceKm: number }[] }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = localDateKey(date);
    return { key, date, distance: runs.filter((run) => run.ranAt.slice(0, 10) === key).reduce((sum, run) => sum + Number(run.distanceKm), 0) };
  });
  const max = Math.max(1, ...days.map((day) => day.distance));
  const total = days.reduce((sum, day) => sum + day.distance, 0);
  return <Card className="mt-5"><CardHeader><div className="flex items-start justify-between gap-3"><div><CardTitle>This week on your feet</CardTitle><p className="mt-1 text-xs text-muted">Monday to Sunday</p></div><div className="text-right"><strong className="text-2xl font-bold tracking-tight">{total.toFixed(1)}</strong><span className="ml-1 text-xs text-muted">km</span></div></div></CardHeader><CardContent>
    <div className="flex h-40 items-end gap-3" aria-label="Daily running distance this week">{days.map((day) => <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" key={day.key}>
      <span className="text-[10px] text-muted">{day.distance ? day.distance.toFixed(1) : "—"}</span>
      <div className="flex h-24 w-full items-end rounded-md bg-black/[.04]"><div className="w-full rounded-md bg-[#fc4c02]" style={{ height: `${day.distance / max * 100}%` }} title={`${day.key}: ${day.distance.toFixed(2)} km`} /></div>
      <span className={`text-xs ${day.date.getTime() === today.getTime() ? "font-bold text-[#fc4c02]" : "text-muted"}`}>{day.date.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</span>
    </div>)}</div>
  </CardContent></Card>;
};
