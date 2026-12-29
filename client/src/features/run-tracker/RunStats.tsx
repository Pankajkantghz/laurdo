import { clockText, paceText } from "./gps-utils";

type Props = { seconds: number; distanceKm: number; elevationM: number | null; speedKmh: number | null; averageSpeedKmh: number | null; maxSpeedKmh: number | null; finished: boolean; status: string };

export function RunStats({ seconds, distanceKm, elevationM, speedKmh, averageSpeedKmh, maxSpeedKmh, finished, status }: Props) {
  if (!finished) return <div className="text-center">
    {status !== "Run paused" && <p className="mb-3 text-sm">Run</p>}
    <div className="grid grid-cols-3 gap-2">
      {[
        ["Time", clockText(seconds)],
        [status === "Run paused" ? "Avg pace /km" : "Split /km", paceText(seconds, distanceKm).replace(/^0(?=\d:)/, "")],
        ["Distance km", distanceKm.toFixed(2)],
      ].map(([label, value]) => <div key={label}>
        <p className="text-[clamp(22px,7vw,30px)] leading-none font-bold tabular-nums">{value}</p>
        <p className="run-muted mt-1.5 text-[10px] uppercase">{label}</p>
      </div>)}
    </div>
  </div>;
  const metrics = [
    ["Time", clockText(seconds), seconds >= 3600 ? "h:min:sec" : "min:sec"],
    [finished ? "Avg pace" : "Split avg", paceText(seconds, distanceKm).replace(/^0(?=\d:)/, ""), "min/km"],
  ];
  if (finished) metrics.push(
    ["Average speed", averageSpeedKmh?.toFixed(1) ?? "—", "km/h"],
    ["Max speed", maxSpeedKmh?.toFixed(1) ?? "—", "km/h"],
  );
  return <div className="space-y-3 text-sm">
    <div className="run-feature px-5 py-4">
      <p className="text-xs uppercase tracking-widest">{finished ? "Run complete · Distance" : "Distance"}</p>
      <p className="my-1 text-[clamp(40px,13vw,58px)] leading-none font-extrabold tracking-tight tabular-nums">{distanceKm.toFixed(2)} km</p>
      <div className="flex flex-wrap justify-between gap-x-2">
        <p role="status">{status}</p>
        {finished && <p>Elevation gain · {elevationM == null ? "N/A" : Math.round(elevationM) + " m"}</p>}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3">
      {metrics.map(([label, value, unit]) =>
        <div key={label} className="run-metric run-rule border-b py-3">
          <p className="run-muted text-xs uppercase tracking-wider">{label}</p>
          <p className="my-1 text-[clamp(21px,6.8vw,28px)] leading-none font-bold tabular-nums">{value}</p>
          <p className="text-xs">{unit}</p>
        </div>)}
    </div>
    {!finished && <div className="run-metric run-rule border-b py-3">
      <p className="run-muted text-xs uppercase tracking-wider">Current speed</p>
      <p className="my-1 text-[clamp(21px,6.8vw,28px)] leading-none font-bold tabular-nums">{speedKmh == null ? "—" : speedKmh.toFixed(1)} <span className="text-sm font-medium">km/h</span></p>
    </div>}
  </div>;
}
