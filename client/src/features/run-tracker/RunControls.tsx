import type { TrackerState } from "./types";
import { Play, Square } from "lucide-react";
export function RunControls({ activity = "run", state, onStart, onPause, onFinish, onSave, saving }: {
  activity?: "run" | "walk";
  state: TrackerState; onStart: () => void; onPause: () => void; onFinish: () => void; onSave: () => void; saving: boolean;
}) {
  const button = "min-h-[58px] flex-1 px-4 font-semibold disabled:opacity-50 ";
  return <div className="flex gap-2.5">
    {state === "ready" && <button className={button + "run-primary"} onClick={onStart}>Start {activity}</button>}
    {state === "tracking" && <button className={button + "run-primary"} onClick={onPause}>Pause</button>}
    {state === "paused" && <><button className={button + "run-secondary inline-flex items-center justify-center gap-2 uppercase tracking-wider"} onClick={onStart}><Play size={13} fill="currentColor" /> Resume</button><button className={button + "run-primary inline-flex items-center justify-center gap-2"} onClick={onFinish}><Square size={13} fill="currentColor" /> Finish</button></>}
    {state === "finished" && <button disabled={saving} className={button + "run-primary"} onClick={onSave}>{saving ? "Saving…" : `Save ${activity}`}</button>}
  </div>;
}
