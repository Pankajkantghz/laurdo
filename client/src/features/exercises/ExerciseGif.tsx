import { useEffect, useRef, useState } from "react";
import { Play, Pause, Dumbbell } from "lucide-react";

import { CardioDemo, hasCardioDemo } from "./CardioDemo";
import photoPairs from "../../lib/exercise-photo-pairs.json";
import licensed from "../../lib/licensed-exercise-media.json";
import corrections from "../../lib/exercise-gif-corrections.json";
import animations from "../../lib/exercise-gifs.json";
import freeExerciseDbImages from "../../lib/free-exercise-db-images.json";
import { mediaUrl } from "../../lib/media-url";

const photos = new Map(Object.entries(photoPairs));
const demonstrations = new Map(Object.entries(licensed));
const exercises = new Map(Object.entries(animations));
const databaseImages = new Map(Object.entries(freeExerciseDbImages));
const correctedGifs = new Map(Object.entries(corrections));
const databaseImageUrl = (path: string) => `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${path}`;

function localPreview(name: string) {
  const normalized = name.trim().toLowerCase();
  const original = exercises.get(normalized);
  const correction = correctedGifs.get(normalized);
  if (correction) return { base: `/exercise-corrections/${correction}`, corrected: true };
  if (original) return { base: `/exercises/${original}`, corrected: false };
  return undefined;
}

type MediaProps = { name: string; animationUrl?: string };

export function ExerciseGif({ name, compact = false, medium = false, prominent = false }: MediaProps & { compact?: boolean; medium?: boolean; prominent?: boolean; still?: boolean }) {
  const key = name.trim().toLowerCase();
  const preview = localPreview(name);
  const databasePair = databaseImages.get(key);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const size = compact ? "size-10" : medium ? "size-18" : prominent ? "size-24" : "size-20";
  const sources = [
    demonstrations.get(key)?.thumbnailUrl,
    photos.get(key)?.thumbnailUrl,
    databasePair?.images[0] ? databaseImageUrl(databasePair.images[0]) : undefined,
    preview ? `${preview.base}.thumb.webp` : undefined,
  ].filter((source): source is string => Boolean(source));
  const source = sources.find(candidate => !failedSources.includes(candidate));

  useEffect(() => {
    setFailedSources([]);
  }, [name]);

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

export function hasHumanDemonstration(name: string) {
  const key = name.trim().toLowerCase();
  return demonstrations.has(key) || databaseImages.has(key) || photos.has(key);
}

export function hasExerciseGif(name: string) {
  const key = name.trim().toLowerCase();
  return hasCardioDemo(name) || demonstrations.has(key) || photos.has(key) || databaseImages.has(key) || exercises.has(key) || correctedGifs.has(key);
}

export function MovementPreview({ name, animationUrl, detail = false }: MediaProps & { detail?: boolean }) {
  const preview = localPreview(name);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(() => !window.IntersectionObserver);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const containerRef = useRef<HTMLDivElement>(null);
  const [databaseFrame, setDatabaseFrame] = useState(0);
  const [failedDatabaseImages, setFailedDatabaseImages] = useState(false);
  const Icon = playing ? Pause : Play;
  const databasePair = databaseImages.get(name.trim().toLowerCase());
  const databaseFrames = preview?.corrected ? undefined : databasePair?.images;
  const media = demonstrations.get(name.trim().toLowerCase());
  const localMedia = preview ? {
    animationUrl: `${preview.base}.webm`,
    fallbackUrl: `${preview.base}.mp4`,
    thumbnailUrl: `${preview.base}.thumb.webp`,
  } : undefined;
  const [failedPhoto, setFailedPhoto] = useState("");
  const [failedVideos, setFailedVideos] = useState<string[]>([]);
  const [failedPreview, setFailedPreview] = useState("");
  const [failedAnimation, setFailedAnimation] = useState("");
  const photo = photos.get(name.trim().toLowerCase());
  const selectedVideo = [media, localMedia].find(video =>
    video && (!failedVideos.includes(video.animationUrl) || !failedVideos.includes(video.fallbackUrl))
  );
  const videoSource = selectedVideo && (failedVideos.includes(selectedVideo.animationUrl)
    ? selectedVideo.fallbackUrl : selectedVideo.animationUrl);
  const showDatabase = !selectedVideo && databaseFrames && !failedDatabaseImages;
  const showPhoto = !selectedVideo && !showDatabase && Boolean(photo && failedPhoto !== photo.pairUrl);
  const showPreview = !selectedVideo && !showPhoto && !showDatabase && preview && failedPreview !== preview.base;
  const active = playing && visible && pageVisible;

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
    if (!active || !showDatabase || !databaseFrames) return;
    const timer = window.setInterval(() => {
      setDatabaseFrame(current => (current + 1) % databaseFrames.length);
    }, 800);
    return () => window.clearInterval(timer);
  }, [active, databaseFrames, showDatabase]);

  const showCardio = hasCardioDemo(name) && !media && !showDatabase && !showPhoto && !selectedVideo;
  if (!showCardio && !showPreview && !showDatabase && !selectedVideo && !showPhoto) return null;
  const mediaClass = "block w-full object-contain";
  const frameClass = detail ? "aspect-[3/2] max-h-[44dvh]" : "aspect-[4/3] max-h-72";

  return (
    <div ref={containerRef} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className={`relative grid place-items-center overflow-hidden bg-soft ${frameClass}`}>
      {showCardio ? <CardioDemo name={name} active={active} /> : selectedVideo && videoSource && active ? (
        <video
          key={videoSource}
          src={mediaUrl(videoSource)}
          autoPlay muted loop playsInline preload="none"
          aria-label={`${name} demonstration`}
          poster={mediaUrl(selectedVideo.thumbnailUrl)}
          className={`${mediaClass} ${frameClass}`}
          onError={() => setFailedVideos(current => [...current, videoSource])}
        />
      ) : selectedVideo ? (
        <img className={`${mediaClass} ${frameClass}`} alt={`${name} demonstration still`} src={mediaUrl(selectedVideo.thumbnailUrl)} />
      ) : showDatabase && databaseFrames ? (
        <img className={`${mediaClass} ${frameClass}`}
          alt={`${name} Free Exercise DB demonstration frame ${databaseFrame + 1}`}
          src={databaseImageUrl(databaseFrames[databaseFrame])}
          onError={() => setFailedDatabaseImages(true)} />
      ) : showPhoto && photo ? (
        <img className={`${mediaClass} ${frameClass}`}
          alt={`${name} start and finish positions`}
          src={mediaUrl(active ? photo.pairUrl : photo.thumbnailUrl)}
          onError={() => setFailedPhoto(photo.pairUrl)} />
      ) : preview ? <picture className="block w-full">
        {active && !preview.corrected && animationUrl && failedAnimation !== animationUrl && <source type="image/webp" srcSet={mediaUrl(animationUrl)} />}
        <img
          className={`${mediaClass} ${frameClass}`}
          alt={`${name} movement illustration`}
          src={mediaUrl(`${preview.base}.thumb.webp`)}
          onError={() => {
            if (active && !preview.corrected && animationUrl && failedAnimation !== animationUrl) setFailedAnimation(animationUrl);
            else setFailedPreview(preview.base);
          }}
        />
      </picture> : <span className="grid h-full w-full place-items-center text-muted"><Dumbbell size={24} aria-hidden="true" /></span>}
        {!showPhoto && <button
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
