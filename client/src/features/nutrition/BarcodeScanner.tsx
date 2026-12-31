import { useEffect, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";

export const cleanBarcode = (input: string) => input.replace(/[\s-]/g, "");
export const isBarcode = (input: string) => /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(input);

export const BarcodeScanner = ({ onScan }: { onScan: (barcode: string) => void }) => {
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanRef = useRef(onScan);
  scanRef.current = onScan;

  useEffect(() => {
    if (!open) return;
    let active = true;
    let controls: { stop: () => void } | undefined;
    let found = false;
    const start = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera scanning requires HTTPS or localhost. Enter the barcode below.");
        return;
      }
      try {
        const { BrowserMultiFormatReader, BarcodeFormat } = await import("@zxing/browser");
        if (!active || !videoRef.current) return;
        const reader = new BrowserMultiFormatReader();
        reader.possibleFormats = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.ITF];
        const running = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" } } },
          videoRef.current,
          result => {
            if (!active || found || !result) return;
            const code = cleanBarcode(result.getText());
            if (!isBarcode(code)) return;
            found = true;
            controls?.stop();
            setOpen(false);
            scanRef.current(code);
          },
        );
        controls = running;
        if (!active || found) running.stop();
      } catch (err) {
        if (!active || found) return;
        const name = err instanceof Error ? err.name : "";
        setCameraError(name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Camera access was denied. Allow camera access in your browser or enter the barcode below."
          : "Could not open the camera. Try again or enter the barcode below.");
      }
    };
    void start();
    return () => { active = false; controls?.stop(); };
  }, [open, attempt]);

  const show = () => { setManual(""); setError(""); setCameraError(""); setOpen(true); };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const code = cleanBarcode(manual);
    if (!isBarcode(code)) { setError("Enter an 8, 12, 13 or 14 digit barcode."); return; }
    setOpen(false);
    scanRef.current(code);
  };
  return <>
    <button type="button" aria-label="Scan food barcode" title="Scan barcode" onClick={show}
      className="grid size-10 shrink-0 place-items-center text-accent hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent">
      <ScanBarcode size={21} aria-hidden="true" />
    </button>
    <Dialog open={open} onOpenChange={setOpen} title="Scan barcode" popup squarePopup>
      <div className="grid gap-3">
        <p className="text-sm text-muted">Point your camera at the barcode on the package.</p>
        <video ref={videoRef} autoPlay muted playsInline aria-label="Barcode camera preview"
          className="aspect-[4/3] w-full bg-black object-cover" />
        {cameraError && <div className="grid gap-2">
          <p role="status" className="text-sm text-muted">{cameraError}</p>
          {window.isSecureContext && <button type="button" onClick={() => { setCameraError(""); setAttempt(n => n + 1); }}
            className="min-h-10 bg-soft px-3 text-sm font-semibold text-ink">Retry camera</button>}
        </div>}
        <form onSubmit={submit} className="grid gap-2">
          <label className="grid gap-1 text-sm font-semibold">Or enter barcode
            <input value={manual} onChange={event => { setManual(event.target.value); setError(""); }} inputMode="numeric"
              autoComplete="off" maxLength={20} placeholder="Barcode number" className="min-h-12 min-w-0 bg-canvas px-3 text-ink outline-accent" />
          </label>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button type="submit" className="min-h-12 bg-action px-4 font-semibold text-on-bright">Find food</button>
        </form>
      </div>
    </Dialog>
  </>;
};
