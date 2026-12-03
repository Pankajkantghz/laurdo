import { useEffect, useState } from "react";
import { CircleCheck, CircleAlert, Info, X } from "lucide-react";
import { notify, useNotifications, type Notice } from "../../lib/notifications";

const Notification = ({ notice }: { notice: Notice }) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (hovered || focused || notice.kind === "error") return;
    const timer = window.setTimeout(() => notify.dismiss(notice.id), 6000);
    return () => window.clearTimeout(timer);
  }, [notice.id, notice.kind, hovered, focused]);
  const Icon = notice.kind === "success" ? CircleCheck : notice.kind === "error" ? CircleAlert : Info;
  return <div className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface p-4 text-ink shadow-[0_8px_32px_#00000029] max-md:p-3.5" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <Icon className={`mt-0.5 shrink-0 ${notice.kind === "success" ? "text-[#58a981]" : notice.kind === "error" ? "text-[#e78075]" : "text-muted"}`} size={19} aria-hidden="true" />
    <p className="min-w-0 flex-1 text-[13px] leading-relaxed wrap-anywhere" role={notice.kind === "error" ? "alert" : "status"}>{notice.message}</p>
    <button className="-mt-0.75 -mr-1 -mb-0.75 grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss max-md:size-9" type="button" onClick={() => notify.dismiss(notice.id)} aria-label={`Dismiss notification: ${notice.message}`}><X size={16} aria-hidden="true" /></button>
  </div>;
};

export const Notifications = () => {
  const notices = useNotifications();
  useEffect(() => {
    const offline = () => notify.info("You’re offline. Reconnect before saving changes to your account.");
    const online = () => notify.success("You’re back online.");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => { window.removeEventListener("offline", offline); window.removeEventListener("online", online); };
  }, []);
  return <section className="pointer-events-none fixed right-6 bottom-6 z-[200] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2.5 max-md:right-4 max-md:bottom-[calc(84px+env(safe-area-inset-bottom))]" aria-label="Notifications">{notices.map(notice => <Notification key={notice.id} notice={notice} />)}</section>;
};
