import { notify } from "../../lib/notifications";
import { useId, useRef, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { Dialog } from "../ui/dialog";
import { Button } from "../ui/button";
import { Label, Textarea } from "../ui/input";

export const ShareActivity = ({ title, text, disabled = false, iconOnly = false, showIcon = true, buttonClassName }: { title: string; text: string; disabled?: boolean; iconOnly?: boolean; showIcon?: boolean; buttonClassName?: string }) => {
  const summaryId = useId();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const share = async () => {
    setStatus("");
    if (!navigator.share || !window.isSecureContext) { setOpen(true); return; }
    setBusy(true);
    try {
      await navigator.share({ title, text });
      notify.success("Activity shared.");
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setOpen(true);
    } finally { setBusy(false); }
  };
  const copy = async () => {
    setStatus("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setStatus("Activity summary copied.");
      notify.success("Activity summary copied.");
    } catch {
      summaryRef.current?.focus();
      summaryRef.current?.select();
      setStatus("Summary selected. Use Copy from your device’s selection menu, or Ctrl/Cmd+C.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "laurdo-activity.txt";
    document.body.appendChild(link); link.click(); link.remove();
    notify.info("Activity summary download started.");
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <>
    <span className="activity-share-control relative inline-flex shrink-0"><button className={buttonClassName ?? "inline-flex min-h-10 items-center gap-1.5 rounded-lg p-2 text-xs text-muted hover:bg-soft hover:text-moss disabled:cursor-not-allowed disabled:opacity-50"} type="button" disabled={disabled || busy} onClick={() => void share()} title={`Share ${title}`} aria-label={`Share ${title}`}>{(showIcon || iconOnly) && <Share2 size={15} />}{!iconOnly && (busy ? "Sharing…" : "Share")}</button></span>
    <Dialog open={open} onOpenChange={setOpen} title="Share activity" description="Copy your activity summary or save it to share anywhere." mobileCloseLabel="Done" className="md:max-w-[560px] max-md:flex max-md:flex-col max-md:[&>div:nth-child(2)]:flex max-md:[&>div:nth-child(2)]:min-h-0 max-md:[&>div:nth-child(2)]:flex-1 max-md:[&>div:nth-child(2)]:flex-col">
      <div className="grid min-w-0 gap-2.5 max-md:flex max-md:flex-col">
        <Label className="mb-0 block" htmlFor={summaryId}>Activity summary</Label>
        <Textarea ref={summaryRef} id={summaryId} className="block min-h-36 w-full min-w-0 resize-none overflow-y-hidden [field-sizing:content] leading-[1.7] max-md:min-h-[45dvh] max-md:max-h-none max-md:resize-none max-md:rounded-xl max-md:!border max-md:!border-line max-md:p-4 max-md:text-sm" value={text} readOnly onFocus={(event) => event.currentTarget.select()} />
      </div>
      <div className="mt-4.5 grid grid-cols-2 gap-3 max-md:mt-5 max-[360px]:grid-cols-1"><Button className="min-h-11 w-full gap-2 p-3 text-xs" type="button" onClick={() => void copy()}>{status === "Activity summary copied." ? <Check size={16} /> : <Copy size={16} />}Copy summary</Button><Button className="min-h-11 w-full gap-2 p-3 text-xs" type="button" variant="outline" onClick={download}><Download size={16} />Save as text</Button></div>
      {status && <p className="mt-3.5 text-xs leading-relaxed text-muted" role="status">{status}</p>}
    </Dialog>
  </>;
};
