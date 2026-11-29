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
  return <div className={`app-notification app-notification-${notice.kind}`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <Icon size={19} aria-hidden="true" />
    <p role={notice.kind === "error" ? "alert" : "status"}>{notice.message}</p>
    <button type="button" onClick={() => notify.dismiss(notice.id)} aria-label={`Dismiss notification: ${notice.message}`}><X size={16} aria-hidden="true" /></button>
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
  return <section className="app-notifications" aria-label="Notifications">{notices.map(notice => <Notification key={notice.id} notice={notice} />)}</section>;
};
