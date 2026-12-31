import { useLocation, useNavigate } from "react-router-dom";
import { activityDetailPath } from "../../lib/activity-route";
import { pathOf } from "../../lib/routes";
import { useLanguage } from "../../lib/language";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileText, Maximize2, RectangleHorizontal, RectangleVertical, Share2, X } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/input";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { drawStory, drawStyleSample, isLandscapeStory, storyAssets, storyData, storyStyles, type ShareableActivity, type StoryStyle } from "./activity-story";

type ShareContent = { activity: ShareableActivity; text: string };
type ShareProps = ShareContent & {
  activity: ShareableActivity & { id: string; recordKind?: "run" | "workout" };
  disabled?: boolean;
  iconOnly?: boolean;
  showIcon?: boolean;
  buttonClassName?: string;
};

const checkerboard = {
  backgroundImage: "conic-gradient(#444 25%, #323232 0 50%, #444 0 75%, #323232 0)",
  backgroundSize: "16px 16px",
};

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function TextSummary({ text, close }: { text: string; close: () => void }) {
  const { t } = useLanguage();
  const summary = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t("Summary copied."));
    } catch {
      summary.current?.focus();
      summary.current?.select();
      setMessage("Use your device’s Copy command to copy the selected summary.");
    }
  };
  return (
    <Dialog open popup onOpenChange={open => { if (!open) close(); }} title={t("Activity summary")} className="md:max-w-md">
      <Textarea ref={summary} aria-label={t("Activity summary")} className="w-full max-h-[48dvh] min-h-36 overflow-y-auto" value={text} readOnly onFocus={event => event.currentTarget.select()} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button type="button" size="sm" onClick={() => void copy()}><Copy size={16} />{t("Copy text")}</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => download(new File([text], "laurdo-activity.txt", { type: "text/plain;charset=utf-8" }))}>
          <Download size={16} />{t("Save as text")}
        </Button>
      </div>
      {message && <p role="status" className="mt-3 text-xs text-muted">{message}</p>}
    </Dialog>
  );
}

function StyleSample({ style }: { style: StoryStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawStyleSample(ref.current, style);
  }, [style]);
  return (
    <canvas width={320} height={128} ref={ref} aria-hidden="true"
      className="block h-12 w-full object-cover md:h-16" />
  );
}

function FullPreview({ file, description, solid, close }: {
  file: File; description: string; solid: boolean; close: () => void;
}) {
  const { t } = useLanguage();
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <Dialog open page hideHeader title={t("Image preview")} onOpenChange={open => { if (!open) close(); }}
      className="!p-0" contentClassName="!mt-0 grid h-full !max-w-none place-items-center">
      <img ref={image} alt={description} className="block max-h-dvh max-w-full" style={solid ? undefined : checkerboard} />
      <button type="button" onClick={close} aria-label={t("Close")}
        className="absolute top-[max(12px,env(safe-area-inset-top))] right-3 grid size-11 place-items-center bg-black/75 text-white hover:text-accent">
        <X size={22} aria-hidden="true" />
      </button>
    </Dialog>
  );
}

function StoryEditor({ activity, text }: ShareContent) {
  const { t, locale } = useLanguage();
  const data = useMemo(() => storyData(activity, locale, t), [activity, locale, t]);
  const icon = useRef<HTMLSpanElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [assets, setAssets] = useState<Awaited<ReturnType<typeof storyAssets>>>();
  const [selected, setSelected] = useState<StoryStyle>("flow");
  const landscape = isLandscapeStory(selected);
  const lastStyle = useRef<Record<"story" | "wide", StoryStyle>>({ story: "flow", wide: "wide-flow" });
  const [solid, setSolid] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showText, setShowText] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [canSend, setCanSend] = useState(() => typeof navigator.share === "function" && typeof navigator.canShare === "function");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const svg = icon.current?.querySelector("svg");
    if (!svg) return;
    let cancelled = false;
    void storyAssets(svg).then(result => { if (!cancelled) setAssets(result); });
    return () => { cancelled = true; };
  }, [data.sport]);

  // Encode only the selection at full resolution. Share and clipboard calls can then
  // start in the tap handler, while the browser still has the user's activation.
  useEffect(() => {
    const canvas = preview.current;
    if (!assets || !canvas) return;
    let cancelled = false;
    setFile(null);
    setFailed(false);
    try {
      drawStory(canvas, data, assets, selected, solid);
      canvas.toBlob(blob => {
        if (cancelled) return;
        if (!blob) { setFailed(true); return; }
        const image = new File([blob], `laurdo-story-${selected}.png`, { type: "image/png" });
        setCanSend(typeof navigator.share === "function" && Boolean(navigator.canShare?.({ files: [image] })));
        setFile(image);
      }, "image/png");
    } catch {
      setFailed(true);
    }
    return () => { cancelled = true; };
  }, [assets, data, selected, solid]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [message]);

  const exportImage = async (action: "save" | "copy" | "share") => {
    if (!file || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (action === "copy") {
        if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
          setMessage(t("Image copying isn’t available here. Use Save to download the PNG."));
          return;
        }
        await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
        setMessage(t("Image copied."));
      } else if (action === "share" && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download(file);
        setMessage(action === "save" ? t("PNG download started.") : t("Direct sharing isn’t available here. Your PNG is downloading."));
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage(action === "save" ? "Couldn’t save this image. Try again." : "Couldn’t " + action + " this image. Try Save instead.");
    } finally {
      setBusy(false);
    }
  };

  const chooseStyle = (style: StoryStyle) => {
    if (busy || style === selected) return;
    lastStyle.current[isLandscapeStory(style) ? "wide" : "story"] = style;
    setMessage("");
    setFile(null);
    setSelected(style);
  };
  const metrics = data.stats.map(stat => `${stat.label} ${stat.value}`).join(", ");
  const description = `${data.title}, ${data.day}, ${metrics}`;
  const designs = storyStyles.filter(style => isLandscapeStory(style.id) === landscape);
  return (
    <>
      <span hidden ref={icon}><ActivityTypeIcon type={data.sport} size={240} /></span>
      <div className="relative isolate flex min-h-[clamp(260px,46dvh,420px)] flex-1 items-center justify-center overflow-hidden bg-[#121313] [background-image:radial-gradient(#ffffff12_1px,transparent_1px)] [background-size:16px_16px] max-md:-mx-5 md:min-h-48"
        onTouchStart={event => {
          const touch = event.touches[0];
          swipe.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { swipe.current = null; }}
        onTouchEnd={event => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = event.changedTouches[0].clientX - start.x;
          const dy = event.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
          const index = storyStyles.findIndex(style => style.id === selected);
          chooseStyle(storyStyles[(index + (dx < 0 ? 1 : -1) + storyStyles.length) % storyStyles.length].id);
        }}>
        <button type="button" className="absolute inset-0 flex touch-pan-y cursor-zoom-in items-center justify-center p-4 focus-visible:-outline-offset-4"
          aria-label={t("Image preview")} disabled={!file || busy} onClick={() => setShowPreview(true)}>
          <canvas width={landscape ? 1920 : 1080} height={landscape ? 1080 : 1920} ref={preview} role="img"
            aria-label={description} className="block h-auto max-h-full w-auto max-w-full shadow-xl ring-1 ring-white/10"
            style={solid ? { background: "#0a0a0b" } : checkerboard} />
          <span className="absolute top-2 right-2 grid size-9 place-items-center bg-black/60 text-ink">
            <Maximize2 size={17} aria-hidden="true" />
          </span>
        </button>
      </div>
      <div className="mx-auto flex w-full min-w-0 max-w-lg flex-col gap-3 pt-4 max-md:pb-17 md:w-80 md:justify-center md:gap-5 md:pt-0">
        <div role="group" aria-label={t("Image format")} className="grid grid-cols-2 gap-1 bg-surface p-1">
          {([{ key: "story", title: "Story", ratio: "9:16", Icon: RectangleVertical },
            { key: "wide", title: "Wide", ratio: "16:9", Icon: RectangleHorizontal }] as const).map(({ key, title, ratio, Icon }) => (
            <button key={key} type="button" disabled={busy} aria-pressed={(key === "wide") === landscape}
              onClick={() => chooseStyle(lastStyle.current[key])}
              className="group flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-muted hover:text-ink aria-pressed:bg-[#303132] aria-pressed:text-ink">
              <Icon size={17} aria-hidden="true" className="group-aria-pressed:text-accent" />
              {t(title)} <span className="text-xs font-normal text-muted" dir="ltr">{ratio}</span>
            </button>
          ))}
        </div>
        <section aria-labelledby="share-design-heading">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 id="share-design-heading" className="text-sm font-semibold">{t("Choose a design")}</h3>
            <span className="text-xs text-muted tabular-nums" dir="ltr">{landscape ? "1920 × 1080" : "1080 × 1920"} PNG</span>
          </div>
          <div className={`grid gap-2 md:grid-cols-2 ${landscape ? "grid-cols-2" : "grid-cols-4"}`} role="group" aria-label={t("Story design")}>
            {designs.map(({ id, name }) => (
              <button key={id} type="button" disabled={busy} aria-pressed={selected === id}
                onClick={() => chooseStyle(id)}
                className="group relative min-w-0 text-xs font-medium text-muted hover:text-ink aria-pressed:text-accent disabled:opacity-50">
                <span className="block overflow-hidden border border-line group-hover:border-muted group-aria-pressed:border-accent">
                  <StyleSample style={id} />
                </span>
                <span className="mt-1.5 block">{name}</span>
                {selected === id && <span className="absolute top-0 right-0 grid size-4 place-items-center bg-action text-on-bright"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>}
              </button>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs">
          <button type="button" role="switch" aria-checked={!solid} disabled={busy}
            onClick={() => { setFile(null); setSolid(!solid); setMessage(""); }}
            className="flex min-h-11 items-center gap-2 text-ink">
            <span aria-hidden="true" dir="ltr" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${solid ? "bg-muted/45" : "bg-action"}`}>
              <span className={`size-4 rounded-full bg-white transition-transform ${solid ? "" : "translate-x-4"}`} />
            </span>
            {t("Transparent background")}
          </button>
          <button type="button" disabled={busy} onClick={() => setShowText(true)}
            className="flex min-h-11 items-center gap-1.5 font-semibold text-ink hover:text-accent">
            <FileText size={16} aria-hidden="true" />{t("Summary")}
          </button>
        </div>
        <div className={`z-10 grid gap-2 bg-canvas py-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:px-5 max-md:pb-[max(8px,env(safe-area-inset-bottom))] [&>button]:min-h-13 [&>button]:whitespace-normal [&>button]:px-1 ${canSend ? "grid-cols-[auto_auto_1fr]" : "grid-cols-2"}`}>
          {canSend && <Button type="button" variant="ghost" className="min-w-14 flex-col gap-1 bg-surface text-[11px] text-ink"
            disabled={!file || busy} onClick={() => void exportImage("save")}>
            <Download size={19} aria-hidden="true" />{t("Save")}
          </Button>}
          <Button type="button" variant="ghost" disabled={!file || busy} onClick={() => void exportImage("copy")}
            aria-label={t("Copy image")} className={`bg-surface text-ink ${canSend ? "min-w-14 flex-col gap-1 text-[11px]" : ""}`}>
            <Copy size={19} aria-hidden="true" />{t(canSend ? "Copy" : "Copy image")}
          </Button>
          <Button type="button" disabled={!file || busy} onClick={() => void exportImage(canSend ? "share" : "save")}>
            {canSend ? <Share2 size={19} aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}
            {t(canSend ? "Share image" : "Save image")}
          </Button>
        </div>
        <p role="status" aria-live="polite" className="text-center text-xs text-muted empty:hidden">{failed ? t("Couldn’t create this image. Try a different style.") : message || (!file ? t("Preparing image…") : "")}</p>
      </div>
      {showPreview && file && <FullPreview file={file} description={description} solid={solid} close={() => setShowPreview(false)} />}
      {showText && <TextSummary text={text} close={() => setShowText(false)} />}
    </>
  );
}

/** The dialog owns export actions. The story module renders the image designs used by the dialog. */
export function ShareActivity({ activity, text, disabled = false, iconOnly = false, showIcon = true, buttonClassName }: ShareProps) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const share = () => {
    const kind = activity.recordKind ?? ("kind" in activity && activity.kind === "run" ? "run" : "workout");
    navigate(activityDetailPath(kind, activity.id) + "?share=1", {
      state: { returnTo: pathOf(location), shareText: text },
    });
  };
  return (
    <>
      <span className="activity-share-control relative inline-flex shrink-0">
        <button type="button" disabled={disabled} onClick={share} title={`Share ${activity.title}`} aria-label={`Share ${activity.title}`}
          className={buttonClassName ?? "inline-flex min-h-10 items-center gap-1.5 rounded-lg p-2 text-xs text-muted hover:bg-soft hover:text-moss disabled:cursor-not-allowed disabled:opacity-50"}>
          {(showIcon || iconOnly) && <Share2 size={15} />}{!iconOnly && t("Share")}
        </button>
      </span>
    </>
  );
}

export function ShareActivityDialog({ activity, text, close }: ShareContent & { close: () => void }) {
  const { t } = useLanguage();
  return <Dialog open onOpenChange={open => { if (!open) close(); }} title={t("Share activity")} compactMobileHeader elevated
        className="flex flex-col !bg-canvas md:h-[min(710px,calc(100dvh-48px))] md:!w-[min(900px,calc(100vw-48px))] md:!p-6 md:[scrollbar-gutter:auto]"
        contentClassName="!mt-3 flex flex-1 flex-col md:flex-row md:gap-6">
        <StoryEditor activity={activity} text={text} />
      </Dialog>;
}
