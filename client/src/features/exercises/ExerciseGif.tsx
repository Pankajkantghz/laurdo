import { useEffect, useRef, useState } from "react";
import { Play, Pause, Dumbbell } from "lucide-react";

import { CardioDemo, hasCardioDemo } from "./CardioDemo";
import { getExerciseMedia } from "./exercise-media";
import { mediaUrl } from "../../lib/media-url";

const databaseImageUrl = (path: string) => `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${path}`;

type MediaProps = { name: string; canonicalName?: string; animationUrl?: string };

export function ExerciseGif({ name, canonicalName, compact = false, medium = false, prominent = false }: MediaProps & { compact?: boolean; medium?: boolean; prominent?: boolean; still?: boolean }) {
  const { video, photo, frames, generated } = getExerciseMedia(name, canonicalName);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const size = compact ? "size-10" : medium ? "size-18" : prominent ? "size-24" : "size-20";
  const sources = [
    video?.thumbnailUrl,
    photo?.thumbnailUrl,
    ...(frames?.map(databaseImageUrl) ?? []),
    generated ? `${generated.base}.thumb.webp` : undefined,
  ].filter((source): source is string => Boolean(source));
  const source = sources.find(candidate => !failedSources.includes(candidate));

  useEffect(() => {
    setFailedSources([]);
  }, [name, canonicalName]);

  if (source) {
    return <img loading="lazy" decoding="async" alt="" width="144" height="144"
      className={`${size} shrink-0 rounded-xl object-contain bg-soft`}
      src={mediaUrl(source)}
      onError={() => setFailedSources(current => current.includes(source) ? current : [...current, source])} />;
  }

  return <span className={`grid ${size} shrink-0 place-items-center rounded-xl bg-soft text-muted`}>
    <Dumbbell size={18} aria-hidden="true" />
  </span>;
}

export function hasExerciseGif(name: string, canonicalName?: string) {
  const { hasHuman, generated } = getExerciseMedia(name, canonicalName);
  return hasHuman || Boolean(generated) || hasCardioDemo(canonicalName ?? name);
}

type PreviewProps = MediaProps & { detail?: boolean };

export function MovementPreview(props: PreviewProps) {
  return <ExerciseMovement key={JSON.stringify([props.name, props.canonicalName, props.animationUrl])} {...props} />;
}

function ExerciseMovement({ name, canonicalName, animationUrl, detail = false }: PreviewProps) {
  const { video, photo, frames, generated, hasHuman } = getExerciseMedia(name, canonicalName);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(() => !window.IntersectionObserver);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const containerRef = useRef<HTMLDivElement>(null);
  const [databaseFrame, setDatabaseFrame] = useState(0);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const Icon = playing ? Pause : Play;
  const active = playing && visible && pageVisible;
  const available = (url: string | undefined): url is string => Boolean(url && !failedSources.includes(url));
  const failSource = (url: string) =>
    setFailedSources(current => current.includes(url) ? current : [...current, url]);

  const localVideo = generated ? {
    animationUrl: `${generated.base}.webm`,
    fallbackUrl: `${generated.base}.mp4`,
    thumbnailUrl: `${generated.base}.thumb.webp`,
  } : undefined;
  const demo = video ?? localVideo;
  const videoSource = [demo?.animationUrl, demo?.fallbackUrl].find(available);
  const poster = available(demo?.thumbnailUrl) ? demo.thumbnailUrl : undefined;
  const databaseFrames = frames?.map(databaseImageUrl).filter(available) ?? [];
  const databaseSource = databaseFrames[databaseFrame % databaseFrames.length];
  const photoSource = [photo?.pairUrl, photo?.thumbnailUrl].find(available);
  const animatedImage = generated && !generated.corrected && available(animationUrl) ? animationUrl : undefined;
  const showVideo = Boolean(active && videoSource);
  const showPoster = Boolean(!active && videoSource && poster);
  const showDatabase = !showPoster && !showVideo && Boolean(databaseSource);
  const cardioName = canonicalName ?? name;
  const showCardio = !hasHuman && !videoSource && hasCardioDemo(cardioName);
  const imageSource = showPoster ? poster : showDatabase ? databaseSource
    : photoSource ?? (active ? animatedImage : undefined) ?? poster;
  const canPlay = Boolean(videoSource || databaseFrames.length > 1 || showCardio || animatedImage);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.1 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!active || !showDatabase || databaseFrames.length < 2) return;
    const timer = window.setInterval(() => {
      setDatabaseFrame(current => (current + 1) % databaseFrames.length);
    }, 800);
    return () => window.clearInterval(timer);
  }, [active, databaseFrames.length, showDatabase]);

  if (!showCardio && !videoSource && !imageSource) {
    return hasHuman ? <p role="status" className="text-sm text-muted">Demonstration unavailable.</p> : null;
  }
  const mediaClass = "block w-full object-contain";
  const frameClass = detail ? "aspect-[3/2] max-h-[44dvh]" : "aspect-[4/3] max-h-72";

  return (
    <div ref={containerRef} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className={`relative grid place-items-center overflow-hidden bg-soft ${frameClass}`}>
      {showCardio ? <CardioDemo name={cardioName} active={active} /> : showVideo && videoSource ? (
        <video
          key={videoSource}
          src={mediaUrl(videoSource)}
          autoPlay muted loop playsInline preload="none"
          aria-label={`${name} demonstration`}
          poster={poster ? mediaUrl(poster) : undefined}
          className={`${mediaClass} ${frameClass}`}
          onError={() => failSource(videoSource)}
        />
      ) : imageSource ? (
        <img
          key={imageSource}
          className={`${mediaClass} ${frameClass}`}
          alt={`${name} ${hasHuman ? "demonstration" : "movement illustration"}`}
          src={mediaUrl(imageSource)}
          onError={() => failSource(imageSource)}
        />
      ) : <span className="grid h-full w-full place-items-center text-muted"><Dumbbell size={24} aria-hidden="true" /></span>}
        {canPlay && <button
          type="button"
          className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-xl border border-line bg-surface text-accent shadow-sm hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlaying(current => !current)}
        >
          <Icon size={18} aria-hidden="true" />
        </button>}
      </div>
    </div>
  );
}
