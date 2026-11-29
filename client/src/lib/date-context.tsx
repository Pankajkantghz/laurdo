import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { localDateKey } from "./dates";

const DateContext = createContext(localDateKey());
export const DateProvider = ({ children }: { children: ReactNode }) => {
  const [today, setToday] = useState(localDateKey);
  useEffect(() => {
    let midnightTimer: number;
    const check = () => {
      setToday(localDateKey());
      window.clearTimeout(midnightTimer);
      const now = new Date();
      const next = new Date(now); next.setHours(24, 0, 0, 0);
      midnightTimer = window.setTimeout(check, next.getTime() - now.getTime() + 50);
    };
    const visible = () => { if (document.visibilityState === "visible") check(); };
    check();
    const fallback = window.setInterval(check, 60000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearTimeout(midnightTimer); window.clearInterval(fallback); window.removeEventListener("focus", check); document.removeEventListener("visibilitychange", visible); };
  }, []);
  return <DateContext.Provider value={today}>{children}</DateContext.Provider>;
};
export const useToday = () => useContext(DateContext);

/** Follow today across midnight, but keep explicitly selected historical dates. */
export const useReportDate = (preserveDraft = false) => {
  const today = useToday();
  const previous = useRef(today);
  const [date, setDate] = useState(today);
  useEffect(() => {
    if (previous.current === today) return;
    const oldToday = previous.current;
    previous.current = today;
    if (!preserveDraft) setDate(current => current === oldToday ? today : current);
  }, [today, preserveDraft]);
  return [date, setDate] as const;
};
