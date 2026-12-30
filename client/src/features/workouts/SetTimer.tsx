import { formatMessage } from "../../lib/format-count";
import { useLanguage } from "../../lib/language";
import { Dialog } from "../../components/ui/dialog";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { Field } from "../../components/common/Field";


function formatClock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
}

export function SetTimer({ stopwatch, timed, exerciseName, setNumber, seconds, rest = false, autoStart = false, audioRef, unlockAudio, onComplete, onClose, onStartNext }: {
  stopwatch?: boolean;
  timed?: boolean;
  exerciseName?: string;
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

    setRemainingMs(remaining);
    setDeadline(Date.now() + remaining);
  };
  useEffect(() => {
    setDuration(String(seconds));
    if (autoStart) startCountdown(seconds);
    else {
      setDeadline(null);
      setRemainingMs(null);
    }
  }, [autoStart, seconds]);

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
  const countdown = formatClock(shownSeconds);
  const context = setNumber ? [exerciseName, formatMessage(t("Set {number}"), { number: setNumber })].filter(Boolean).join(" · ") : "";
  const primary = "min-h-12 bg-action text-on-bright font-semibold disabled:opacity-40";
  const secondary = "min-h-12 border border-line font-semibold disabled:opacity-40";
  const display = "text-center text-6xl font-bold tabular-nums text-accent";
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (started === null) return;
    const interval = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(interval);
  }, [started]);
  const elapsedSeconds = Math.floor((elapsed + (started === null ? 0 : Math.max(0, now - started))) / 1000);
  const title = t(stopwatch ? "Stopwatch" : rest ? "Rest timer" : "Set timer");
  return <Dialog open popup title={title} onOpenChange={() => onClose()}
    className="!rounded-none !bg-canvas !border-t !border-accent md:max-w-md" contentClassName="!mt-3 grid gap-3 text-sm">
    <p role="timer" className={display}>
      {stopwatch ? formatClock(elapsedSeconds) : countdown}
    </p>
    {context && <p className="text-center text-xs text-muted">{context}</p>}
    {stopwatch ? <>
      <button type="button" className={primary} onClick={() => {
        const time = Date.now();
        setNow(time);
        if (started === null) setStarted(time);
        else {
          setElapsed(elapsed + Math.max(0, time - started));
          setStarted(null);
        }
      }}>{t(started !== null ? "Pause" : elapsed ? "Resume" : "Start")}</button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={secondary} onClick={() => { setStarted(null); setElapsed(0); }}>{t("Reset")}</button>
        {setNumber ? <button type="button" className={secondary} disabled={!elapsedSeconds || elapsedSeconds > 100000}
          onClick={() => { unlockAudio(); onComplete(elapsedSeconds); }}>{t(timed ? "Save time" : "Complete set")}</button>
          : <button type="button" className={secondary} onClick={onClose}>{t("Done")}</button>}
      </div>
    </> : rest && remainingMs === 0 ? <>
      <p role="status" className="text-center text-muted">{t("Rest complete")}</p>
      <button type="button" className={primary} onClick={onStartNext ?? onClose}>{t(onStartNext ? "Next set" : "Done")}</button>
    </> : <>
      {rest ? <div className="grid grid-cols-4 gap-2">
        {[30, 60, 90, 120].map(value => <button key={value} type="button"
          className="min-h-11 bg-surface font-semibold aria-pressed:bg-action aria-pressed:text-on-bright"
          aria-pressed={remainingMs === null ? durationSeconds === value : deadline !== null && durationSeconds === value} onClick={() => {
            setDuration(String(value));
            if (deadline !== null) startCountdown(value);
            else reset();
          }}>{value === 120 ? "2 min" : value + " s"}</button>)}
      </div> : <Field label={t("Duration (seconds)")} type="number" inputMode="numeric" min="1" max="100000" step="1"
        value={duration} disabled={remainingMs !== null} onChange={event => setDuration(event.target.value)} />}
      <button type="button" className={primary} disabled={!validDuration} onClick={deadline === null ? start : pause}>
        {t(deadline !== null ? "Pause" : remainingMs ? "Resume" : "Start")}
      </button>
      {rest ? <div className="grid grid-cols-3 gap-2">
        {[-15, 15].map(change => <button key={change} type="button" className={secondary}
          aria-label={t(change < 0 ? "Subtract 15 seconds of rest" : "Add 15 seconds of rest")}
          onClick={() => {
            const adjusted = Math.max(1000, (deadline === null ? remainingMs ?? durationSeconds * 1000 : deadline - Date.now()) + change * 1000);
            if (remainingMs === null) setDuration(String(adjusted / 1000));
            else setRemainingMs(adjusted);
            if (deadline !== null) setDeadline(Date.now() + adjusted);
          }}>{change > 0 ? "+15 s" : "−15 s"}</button>)}
        <button type="button" className={secondary} onClick={onClose}>{t("Skip rest")}</button>
      </div> : <button type="button" className={secondary} disabled={remainingMs === null} onClick={reset}>{t("Reset")}</button>}
    </>}
  </Dialog>;
}
