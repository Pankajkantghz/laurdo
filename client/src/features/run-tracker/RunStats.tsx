import { clockText, paceText } from "./gps-utils";

type Props = { seconds: number; distanceKm: number; elevationM: number | null; speedKmh: number | null; averageSpeedKmh: number | null; maxSpeedKmh: number | null; finished: boolean; status: string };

export function RunStats({ seconds, distanceKm, elevationM, speedKmh, averageSpeedKmh, maxSpeedKmh, finished, status }: Props) {
  const metrics = [
    ["Time", clockText(seconds), seconds >= 3600 ? "h:min:sec" : "min:sec", "bg-lavender"],
    [finished ? "Avg pace" : "Split avg", paceText(seconds, distanceKm).replace(/^0(?=\d:)/, ""), "min/km", "bg-butter"],
  ];
  if (finished) metrics.push(
    ["Average speed", averageSpeedKmh?.toFixed(1) ?? "—", "km/h", "bg-mint"],
    ["Max speed", maxSpeedKmh?.toFixed(1) ?? "—", "km/h", "bg-blush"],
  );
  return <div className="space-y-3 text-sm text-on-bright">
    <div className="rounded-[26px] bg-accent px-5 py-4">
      <p>{finished ? "Run complete · Distance" : "Distance"}</p>
      <p className="my-1 text-[clamp(40px,13vw,58px)] leading-none font-extrabold tracking-tight tabular-nums">{distanceKm.toFixed(2)} km</p>
      <div className="flex flex-wrap justify-between gap-x-2">
        <p role="status">{status}</p>
        {finished && <p>Elevation gain · {elevationM == null ? "N/A" : Math.round(elevationM) + " m"}</p>}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      {metrics.map(([label, value, unit, color]) =>
        <div key={label} className={"rounded-[20px] px-4 py-3 " + color}>
          <p>{label}</p>
          <p className="my-1 text-[clamp(21px,6.8vw,28px)] leading-none font-bold tabular-nums">{value}</p>
          <p className="text-xs">{unit}</p>
        </div>)}
    </div>
    {!finished && <div className="rounded-[20px] bg-mint px-4 py-3">
      <p>Current speed</p>
      <p className="my-1 text-[clamp(21px,6.8vw,28px)] leading-none font-bold tabular-nums">{speedKmh == null ? "—" : speedKmh.toFixed(1)} <span className="text-sm font-medium">km/h</span></p>
    </div>}
  </div>;
}
