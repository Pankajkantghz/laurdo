import { notify } from "./notifications";
import { useDataRevision } from "./data-sync";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiClient, type ApiError } from "./api";

type User = { id: string; email: string; name: string; avatarId?: string; heightCm?: number | null; weightKg?: number | null; targetWeightKg?: number | null; goalStartWeightKg?: number | null; weightGoalDate?: string | null; goalDurationDays?: number; goalStartedAt?: string | null; age?: number | null; nutritionGoal?: string | null; nutritionSex?: string | null; activityLevel?: string | null };
type ApiContextValue = { api: ApiClient; user: User | null; sessionLoading: boolean; baseUrl: string; setBaseUrl: (url: string) => void; setSession: (user: User) => void; logout: () => Promise<void> };
const ApiContext = createContext<ApiContextValue | null>(null);
const STORAGE_URL = "laurdo.api.url";

export const ApiProvider = ({ children }: { children: ReactNode }) => {
  const dataRevision = useDataRevision();
  const [user, setUser] = useState<User | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [baseUrl, setBaseUrl] = useState(() => localStorage.getItem(STORAGE_URL) ?? import.meta.env.VITE_API_URL ?? "/api");
  const api = useMemo(() => new ApiClient(baseUrl), [baseUrl]);
  useEffect(() => { localStorage.removeItem("laurdo.session.token"); localStorage.removeItem("laurdo.session.user"); }, []);
  useEffect(() => {
    let active = true;
    api.request<{ data: User }>("/auth/me").then(result => { if (active) setUser(result.data); }).catch((error: ApiError) => {
      if (active && error.status === 401) setUser(null);
    }).finally(() => { if (active) setSessionLoading(false); });
    return () => { active = false; };
  }, [api, dataRevision]);
  const setSession = (nextUser: User) => setUser(nextUser);
  const logout = async () => {
    try {
      await api.request("/auth/logout", { method: "POST" });
      setUser(null);
      notify.clear(); notify.success("You’ve been logged out.");
    } catch { notify.error("Could not log out. Check your connection and try again."); }
  };
  const updateBaseUrl = (url: string) => { const next = url.trim().replace(/\/$/, ""); localStorage.setItem(STORAGE_URL, next); setBaseUrl(next); };
  return <ApiContext.Provider value={{ api, user, sessionLoading, baseUrl, setSession, logout, setBaseUrl: updateBaseUrl }}>{children}</ApiContext.Provider>;
};
export const useApi = () => { const context = useContext(ApiContext); if (!context) throw new Error("useApi must be used within ApiProvider"); return context; };
