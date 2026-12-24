import { formatMessage } from "../../lib/format-count";
import { useLanguage } from "../../lib/language";
import { SkipForward, Timer, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";

export function SetTimer({ setNumber, seconds, rest = false, autoStart = false, audioRef, unlockAudio, onComplete, onClose, onStartNext }: {
  setNumber: number;
  seconds: number;
  rest?: boolean;
  autoStart?: boolean;
  audioRef: RefObject<AudioContext | null>;
  unlockAudio: () => void;
  onComplete: (seconds: number) => void;
  onClose: () => void;
  onStartNext?: () => void;
}) {
  const { t } = useLanguage();
  const [duration, setDuration] = useState(String(seconds));
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [countdownTotalSeconds, setCountdownTotalSeconds] = useState(seconds);
  const durationSeconds = Number(duration);
  const validDuration = Number.isInteger(durationSeconds) && durationSeconds >= 1 && durationSeconds <= 100000;

  const finishedDeadline = useRef<number | null>(null);
  const finish = (finishedAt: number) => {
    if (finishedDeadline.current === finishedAt) return;
    finishedDeadline.current = finishedAt;
    setRemainingMs(0);
    setDeadline(null);
    if (!rest) onComplete(durationSeconds);
    const audio = audioRef.current;
    if (!audio || audio.state !== "running") return;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const now = audio.currentTime;
    tone.frequency.value = rest ? 660 : 880;
    volume.gain.setValueAtTime(0.12, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    tone.connect(volume).connect(audio.destination);
    tone.start(now);
    tone.stop(now + 0.25);
    tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  };
  const expire = useEffectEvent(finish);

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const remaining = Math.max(0, deadline - Date.now());
      if (remaining === 0) expire(deadline);
      else setRemainingMs(remaining);
    };
    const interval = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  const startCountdown = (seconds: number) => {
    const remaining = seconds * 1000;
    finishedDeadline.current = null;
    setCountdownTotalSeconds(seconds);
    setRemainingMs(remaining);
    setDeadline(Date.now() + remaining);
  };
  useEffect(() => {
    setDuration(String(seconds));
    if (rest || autoStart) startCountdown(seconds);
    else {
      setDeadline(null);
      setRemainingMs(null);
    }
  }, [autoStart, rest, seconds]);

  const start = () => {
    if (!validDuration) return;
    unlockAudio();
    finishedDeadline.current = null;
    const remaining = remainingMs || durationSeconds * 1000;
    setRemainingMs(remaining);
    setDeadline(Date.now() + remaining);
  };
  const pause = () => {
    if (deadline === null) return;
    const remaining = Math.max(0, deadline - Date.now());
    if (remaining === 0) finish(deadline);
    else {
      setRemainingMs(remaining);
      setDeadline(null);
    }
  };
  const reset = () => {
    setDeadline(null);
    setRemainingMs(null);
  };
  const shownSeconds = Math.ceil((remainingMs ?? (validDuration ? durationSeconds * 1000 : 0)) / 1000);
  const countdown = `${String(Math.floor(shownSeconds / 60)).padStart(2, "0")}:${String(shownSeconds % 60).padStart(2, "0")}`;
  const restProgress = countdownTotalSeconds > 0 ? Math.min(100, Math.max(0, (remainingMs ?? 0) / (countdownTotalSeconds * 10))) : 0;

  if (rest) return (
    <section aria-label={formatMessage(t("Rest after set {number}"), { number: setNumber })} className="rounded-xl border border-line bg-surface p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Timer size={16} aria-hidden="true" /></span>
          <span className="text-xs font-semibold leading-tight text-ink">{formatMessage(t("Rest after set {number}"), { number: setNumber })}</span>
        </div>
        <span role="timer" aria-label={formatMessage(t("{count} seconds remaining"), { count: shownSeconds })} className="shrink-0 font-mono text-[27px] font-semibold leading-none tabular-nums tracking-tight text-accent">{countdown}</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-soft" aria-hidden="true"><div className="h-full rounded-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${restProgress}%` }} /></div>
      {remainingMs === 0 ? <div className="mt-3 flex items-center justify-between gap-2">
        <span role="status" className="text-xs text-muted">{t("Rest complete")}</span>
        <Button type="button" variant="ghost" size="sm" onClick={onStartNext ?? onClose}>{onStartNext ? t("Next set") : t("Done")}</Button>
      </div> : <div className="mt-3 grid grid-cols-3 gap-2">
        {[-15, 15].map(change => <button key={change} type="button" className="min-h-11 rounded-lg border border-line bg-soft text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={t(change < 0 ? "Subtract 15 seconds of rest" : "Add 15 seconds of rest")} onClick={() => startCountdown(Math.max(1, Math.ceil((deadline ? deadline - Date.now() : remainingMs ?? seconds * 1000) / 1000) + change))}>
          {change > 0 ? "+15s" : "−15s"}
        </button>)}
        <button type="button" className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-transparent px-1.5 text-center text-[11px] font-semibold leading-tight text-ink transition-colors hover:border-accent/40 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent" onClick={onClose}>
          <SkipForward size={14} className="shrink-0 text-accent" aria-hidden="true" />
          <span>{t("Skip rest")}</span>
        </button>
      </div>}
    </section>
  );

  return (
    <section aria-label={formatMessage(t(rest ? "Rest after set {number}" : "Set {number} timer"), { number: setNumber })} className={rest ? "grid gap-3 border-t border-line/70 pt-3" : "mx-1 grid gap-3 rounded-xl border border-line bg-soft p-3"}>
      <div className="flex items-center justify-between gap-2">
        <h5 className="flex items-center gap-2 text-sm font-semibold"><Timer size={16} className="text-accent" aria-hidden="true" />{rest ? `Rest after set ${setNumber}` : `Set ${setNumber} timer`}</h5>
        {!rest && <button type="button" aria-label={t("Close set timer")} onClick={onClose}
          className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent">
          <X size={17} aria-hidden="true" />
        </button>}
      </div>
      <div className="text-center">
        <p role="timer" aria-label={formatMessage(t("{count} seconds remaining"), { count: shownSeconds })} className="font-mono text-3xl font-semibold tabular-nums text-accent">{countdown}</p>
        {remainingMs === 0 && <p role="status" className="mt-1 text-xs text-ink">{rest ? "Rest complete" : "Set complete"}</p>}
      </div>
      {(!rest || remainingMs !== 0) && <Field label={t(rest ? "Rest time (seconds)" : "Duration (seconds)")} type="number" inputMode="numeric" min="1" max="100000" step="1"
        value={duration} disabled={!rest && remainingMs !== null} onChange={event => setDuration(event.target.value)} />}
      {rest && remainingMs === 0 ? (
        <Button type="button" className="min-h-11 justify-center" onClick={onStartNext ?? onClose}>
          {onStartNext ? "Start next set" : "Done"}
        </Button>
      ) : (
      <div className="grid grid-cols-2 gap-2">
        {rest ? <>
          <Button type="button" variant="outline" className="min-h-11 justify-center" onClick={onClose}>{t("Skip rest")}</Button>
          <Button type="button" className="min-h-11 justify-center" disabled={!validDuration} onClick={() => startCountdown(durationSeconds)}>{t("Set rest time")}</Button>
        </> : <>
          <Button type="button" variant="outline" className="min-h-11 justify-center" disabled={remainingMs === null} onClick={reset}>{t("Reset")}</Button>
          <Button type="button" className="min-h-11 justify-center" disabled={!validDuration} onClick={deadline === null ? start : pause}>
            {deadline !== null ? t("Pause") : remainingMs === 0 ? t("Restart") : remainingMs !== null ? t("Resume") : t("Start")}
          </Button>
        </>}
      </div>
      )}
    </section>
  );
}
