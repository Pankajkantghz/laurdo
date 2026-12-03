import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { localDateKey } from "./dates";

type DateContextValue = { today: string; reportDate: string; setReportDate: (date: string) => void };
const DateContext = createContext<DateContextValue>({ today: localDateKey(), reportDate: localDateKey(), setReportDate: () => {} });
export const DateProvider = ({ children }: { children: ReactNode }) => {
  const [today, setToday] = useState(localDateKey);
  const [reportDate, setReportDate] = useState(today);
  const previousToday = useRef(today);
  useEffect(() => {
    let midnightTimer: number;
    const check = () => {
      const nextToday = localDateKey();
      setToday(nextToday);
      if (previousToday.current !== nextToday) {
        const oldToday = previousToday.current;
        previousToday.current = nextToday;
        setReportDate(current => current === oldToday ? nextToday : current);
      }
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
  return <DateContext.Provider value={{ today, reportDate, setReportDate }}>{children}</DateContext.Provider>;
};
export const useToday = () => useContext(DateContext).today;

/** Share the selected report date between date-aware pages and follow today until a past date is chosen. */
export const useReportDate = () => {
  const { reportDate, setReportDate } = useContext(DateContext);
  return [reportDate, setReportDate] as const;
};
