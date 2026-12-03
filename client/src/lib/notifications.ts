import { useSyncExternalStore } from "react";

export type Notice = { id: number; kind: "success" | "error" | "info"; message: string };
let notices: Notice[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const recent = new Map<string, number>();
const emit = () => listeners.forEach(listener => listener());
const push = (kind: Notice["kind"], message?: string | null) => {
  if (!message?.trim()) return;
  if (kind === "success" && typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) return;
  const key = `${kind}:${message}`;
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < 2500) return;
  recent.set(key, now);
  for (const [value, time] of recent) if (now - time > 10000) recent.delete(value);
  notices = [...notices, { id: ++nextId, kind, message }].slice(-3);
  emit();
};
export const notify = {
  success: (message?: string | null) => push("success", message),
  error: (message: string) => push("error", message),
  info: (message: string) => push("info", message),
  dismiss: (id: number) => { notices = notices.filter(item => item.id !== id); emit(); },
  clear: () => { notices = []; recent.clear(); emit(); },
};
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useNotifications = () => useSyncExternalStore(subscribe, () => notices);
