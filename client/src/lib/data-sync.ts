import { useToday } from "./date-context";
import { useEffect, useRef, useState } from "react";
const eventName = "laurdo:data-changed";
const storageKey = "laurdo.data.changed";
export const publishDataChange = () => {
  window.dispatchEvent(new Event(eventName));
  try { localStorage.setItem(storageKey, `${Date.now()}-${Math.random()}`); } catch { /* Local events still work without storage. */ }
};
export const useDataRevision = () => {
  const [revision, setRevision] = useState(0);
  const today = useToday();
  const previousDay = useRef(today);
  useEffect(() => {
    if (previousDay.current !== today) { previousDay.current = today; setRevision(value => value + 1); }
  }, [today]);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    const storage = (event: StorageEvent) => { if (event.key === storageKey) refresh(); };
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener(eventName, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener(eventName, refresh); window.removeEventListener("focus", refresh); window.removeEventListener("storage", storage); document.removeEventListener("visibilitychange", visible); };
  }, []);
  return revision;
};
