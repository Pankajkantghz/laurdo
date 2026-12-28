import type { TrackerState } from "./types";
export function RunControls({ state, onStart, onPause, onFinish, onSave, saving }: {
  state: TrackerState; onStart: () => void; onPause: () => void; onFinish: () => void; onSave: () => void; saving: boolean;
}) {
  const button = "min-h-14 flex-1 rounded-full px-5 font-bold disabled:opacity-50";
  return <div className="flex gap-2.5">
    {state === "ready" && <button className={button + " bg-[#ff895b] text-[#202027]"} onClick={onStart}>Start run</button>}
    {state === "tracking" && <button className={button + " bg-white text-[#202027]"} onClick={onPause}>Pause</button>}
    {state === "paused" && <><button className={button + " bg-white text-[#202027]"} onClick={onStart}>Resume</button><button className={button + " bg-[#ff895b] text-[#202027]"} onClick={onFinish}>Finish</button></>}
    {state === "finished" && <button disabled={saving} className={button + " bg-[#ff895b] text-[#202027]"} onClick={onSave}>{saving ? "Saving…" : "Save run"}</button>}
  </div>;
}
