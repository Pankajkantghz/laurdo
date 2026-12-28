import { useLanguage } from "../../lib/language";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileText, Share2 } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/input";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { drawStory, drawStyleSample, isLandscapeStory, storyAssets, storyData, storyStyles, type ShareableActivity, type StoryStyle } from "./activity-story";

type ShareContent = { activity: ShareableActivity; text: string };
type ShareProps = ShareContent & {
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
    <canvas width={240} height={96} ref={ref} aria-hidden="true"
      className="block w-full min-w-0 rounded-md" />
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
  const [solid, setSolid] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showText, setShowText] = useState(false);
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
        setFile(new File([blob], `laurdo-story-${selected}.png`, { type: "image/png" }));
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
    setMessage("");
    setFile(null);
    setSelected(style);
  };
  const metrics = data.stats.map(stat => `${stat.label} ${stat.value}`).join(", ");
  return (
    <>
      <span hidden ref={icon}><ActivityTypeIcon type={data.sport} size={240} /></span>
      <div className="flex h-[38dvh] min-h-40 items-center justify-center overflow-hidden rounded-xl bg-canvas/60 p-2">
        <canvas width={landscape ? 1920 : 1080} height={landscape ? 1080 : 1920} ref={preview} role="img"
          aria-label={`${data.title}, ${data.day}, ${metrics}`}
          className="block h-auto max-h-full w-auto max-w-full touch-pan-y rounded-xl shadow-lg ring-1 ring-line"
          style={solid ? { background: "#0a0a0b" } : checkerboard}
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
          }}
        />
      </div>
      <div className="mx-auto mt-4 w-full max-w-sm">
        <div className="grid grid-cols-[1fr_1.2fr_1.3fr] gap-2 [&>button]:min-h-11 [&>button]:gap-1.5 [&>button]:px-1 [&>button]:text-xs [&>button:disabled]:opacity-45">
          <Button type="button" variant="outline" disabled={!file || busy} onClick={() => void exportImage("save")}>
            <Download size={16} />{t("Save")}
          </Button>
          <Button type="button" variant="outline" disabled={!file || busy} onClick={() => void exportImage("copy")}>
            <Copy size={16} />{t("Copy image")}
          </Button>
          <Button type="button" disabled={!file || busy} onClick={() => void exportImage("share")}>
            <Share2 size={16} />{t("Share image")}
          </Button>
        </div>
        <p role="status" aria-live="polite" className="text-center text-xs text-muted empty:hidden not-empty:mt-2">{failed ? t("Couldn’t create this image. Try a different style.") : message || (!file ? t("Preparing image…") : "")}</p>
        <section className="mt-5" aria-labelledby="share-design-heading">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h3 id="share-design-heading" className="text-sm font-semibold">{t("Choose a design")}</h3>
          <span className="text-xs text-muted">{storyStyles.find(style => style.id === selected)?.name}</span>
        </div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("Story design")}>
          {storyStyles.map(({ id, name }) => (
            <button key={id} type="button" disabled={busy} aria-pressed={selected === id}
              onClick={() => chooseStyle(id)}
              className="group relative grid min-w-0 gap-1.5 rounded-lg border border-line bg-surface p-1.5 text-left text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-ink aria-pressed:border-accent aria-pressed:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50">
              <StyleSample style={id} /><span className="truncate px-0.5 pb-0.5">{name}</span>
              {selected === id && <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-action text-on-bright"><Check size={13} aria-hidden="true" /></span>}
            </button>
          ))}
        </div>
        </section>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-1 text-xs">
          <button type="button" role="switch" aria-checked={!solid} disabled={busy}
            onClick={() => { setFile(null); setSolid(!solid); setMessage(""); }}
            className="flex min-h-11 items-center gap-2 rounded-lg text-ink">
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${solid ? "bg-muted/55" : "bg-action"}`}>
              <span className={`size-4 rounded-full bg-white shadow-sm transition-transform ${solid ? "" : "translate-x-4"}`} />
            </span>
            {t("Transparent background")}
          </button>
          <button type="button" disabled={busy} onClick={() => setShowText(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-lg text-muted hover:text-ink">
            <FileText size={15} />{t("Summary")}
          </button>
        </div>
      </div>
      {showText && <TextSummary text={text} close={() => setShowText(false)} />}
    </>
  );
}

/** The dialog owns export actions. The story module renders the image designs used by the dialog. */
export function ShareActivity({ activity, text, disabled = false, iconOnly = false, showIcon = true, buttonClassName }: ShareProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="activity-share-control relative inline-flex shrink-0">
        <button type="button" disabled={disabled} onClick={() => setOpen(true)} title={`Share ${activity.title}`} aria-label={`Share ${activity.title}`}
          className={buttonClassName ?? "inline-flex min-h-10 items-center gap-1.5 rounded-lg p-2 text-xs text-muted hover:bg-soft hover:text-moss disabled:cursor-not-allowed disabled:opacity-50"}>
          {(showIcon || iconOnly) && <Share2 size={15} />}{!iconOnly && t("Share")}
        </button>
      </span>
      <Dialog open={open} onOpenChange={setOpen} title={t("Share activity")} compactMobileHeader
        className="flex flex-col md:h-[min(920px,calc(100dvh-48px))] md:max-w-[450px] md:!p-5"
        contentClassName="!mt-2 flex flex-1 flex-col">
        <StoryEditor activity={activity} text={text} />
      </Dialog>
    </>
  );
}
