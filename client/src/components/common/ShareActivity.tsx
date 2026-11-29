import { notify } from "../../lib/notifications";
import { useId, useRef, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { Dialog } from "../ui/dialog";
import { Button } from "../ui/button";

export const ShareActivity = ({ title, text, disabled = false, iconOnly = false, showIcon = true }: { title: string; text: string; disabled?: boolean; iconOnly?: boolean; showIcon?: boolean }) => {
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
    <span className={`activity-share-control ${iconOnly ? "activity-share-icon-only" : ""}`}><button type="button" disabled={disabled || busy} onClick={() => void share()} title={`Share ${title}`} aria-label={`Share ${title}`}>{(showIcon || iconOnly) && <Share2 size={15} />}{!iconOnly && (busy ? "Sharing…" : "Share")}</button></span>
    <Dialog className="activity-share-dialog" open={open} onOpenChange={setOpen} title="Share activity" description="Copy your activity summary or save it to share anywhere.">
      <label className="label" htmlFor={summaryId}>Activity summary</label>
      <textarea ref={summaryRef} id={summaryId} className="textarea activity-share-preview" value={text} readOnly onFocus={(event) => event.currentTarget.select()} />
      <div className="activity-share-dialog-actions"><Button type="button" onClick={() => void copy()}>{status === "Activity summary copied." ? <Check size={16} /> : <Copy size={16} />}Copy summary</Button><Button type="button" variant="outline" onClick={download}><Download size={16} />Save as text</Button></div>
      <p className="activity-share-feedback" role="status">{status}</p>
    </Dialog>
  </>;
};
