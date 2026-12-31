import { createRequestId } from "./uuid";
import { useEffect } from "react";
import { useApi } from "./api-context";

export function useVisitTracking() {
  const { api, user } = useApi();
  useEffect(() => {
    let pending = false;
    const track = async () => {
      if (document.visibilityState !== "visible" || pending) return;
      pending = true;
      try {
        let session: { id: string; lastSeen: number } | null = null;
        try { session = JSON.parse(sessionStorage.getItem("laurdo.visit") ?? "null"); } catch { /* New session. */ }
        const now = Date.now();
        if (!session || !/^[0-9a-f-]{36}$/i.test(session.id) || now - session.lastSeen >= 30 * 60 * 1000) session = { id: createRequestId(), lastSeen: now };
        session.lastSeen = now;
        sessionStorage.setItem("laurdo.visit", JSON.stringify(session));
        await api.request("/analytics/visit", { method: "POST", body: JSON.stringify({ sessionId: session.id }) }, false);
      } catch { /* Analytics never interrupts app usage. */ }
      finally { pending = false; }
    };
    void track();
    const interval = window.setInterval(() => void track(), 60000);
    const visible = () => void track();
    document.addEventListener("visibilitychange", visible);
    return () => { clearInterval(interval); document.removeEventListener("visibilitychange", visible); };
  }, [api, user?.id]);
}
