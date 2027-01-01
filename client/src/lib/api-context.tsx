import { isLocale, useLanguage, type Locale } from "./language";
import type { HomeEquipment, TrainingPreferences } from "../features/workouts/programs/program-recommendations";
export type { HomeEquipment } from "../features/workouts/programs/program-recommendations";
import type { OnboardingSetup } from "../features/auth/onboarding-options";
import { notify } from "./notifications";
import { useDataRevision } from "./data-sync";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiClient, type ApiError } from "./api";
import { clearOfflineTrackerOwner, readOfflineTrackerOwner } from "./offline-tracker";

export type OnboardingPreferences = { completed: true; goal: "muscle" | "strength" | "lose" | "maintain" | "fitness" | "running" | "mobility" | "habit"; units: { weight: "kg" | "lb"; height: "cm" | "ft"; distance: "km" | "mi" }; training: "gym" | "running" | "both" | "home" | "nutrition" | "activities"; equipment?: "full" | "barbell" | "dumbbells" | "machines" | "home" | "none" | "kettlebells" | "bands" | "pullup"; homeEquipment?: HomeEquipment[]; runningLevel?: "new" | "2-3" | "5" | "10" | "half"; trainingDays: number; setup?: OnboardingSetup };
export type User = { onboardingPreferences?: OnboardingPreferences | null; dailyStepGoal?: number | null; preferredLanguage?: string | null; trainingPreferences?: TrainingPreferences | null; id: string; email: string; name: string; avatarId?: string; heightCm?: number | null; weightKg?: number | null; targetWeightKg?: number | null; goalStartWeightKg?: number | null; weightGoalDate?: string | null; goalDurationDays?: number; goalStartedAt?: string | null; age?: number | null; nutritionGoal?: string | null; nutritionSex?: string | null; activityLevel?: string | null };
type ApiContextValue = { api: ApiClient; user: User | null; offlineRunOwner: string | null; sessionLoading: boolean; baseUrl: string; setBaseUrl: (url: string) => void; setSession: (user: User) => void; logout: () => Promise<void>; saveLanguage: (locale: Locale) => void };
const ApiContext = createContext<ApiContextValue | null>(null);
const STORAGE_URL = "laurdo.api.url";

export const ApiProvider = ({ children }: { children: ReactNode }) => {
  const dataRevision = useDataRevision();
  const { locale, setLocale } = useLanguage();
  const lastUserId = useRef<string | null>(null);
  const languageQueue = useRef<Promise<void>>(Promise.resolve());
  const [user, setUser] = useState<User | null>(null);
  const [offlineRunOwner, setOfflineRunOwner] = useState(() => navigator.onLine ? null : readOfflineTrackerOwner());
  const activeUserId = useRef<string | null>(null);
  activeUserId.current = user?.id ?? null;
  const [sessionLoading, setSessionLoading] = useState(true);
  const [baseUrl, setBaseUrl] = useState(() => localStorage.getItem(STORAGE_URL) ?? import.meta.env.VITE_API_URL ?? "/api");
  const api = useMemo(() => new ApiClient(baseUrl), [baseUrl]);
  useEffect(() => { localStorage.removeItem("laurdo.session.token"); localStorage.removeItem("laurdo.session.user"); }, []);
  useEffect(() => {
    let active = true;
    const refreshSession = async () => {
      if (!navigator.onLine) {
        setOfflineRunOwner(readOfflineTrackerOwner());
        setSessionLoading(false);
        return;
      }
      try {
        const { data } = await api.request<{ data: User }>("/auth/me");
        if (active) setSession(data);
      } catch (error) {
        if (!active) return;
        const status = (error as ApiError).status;
        if (status === 401 || status === 403) {
          clearOfflineTrackerOwner();
          setOfflineRunOwner(null);
          setUser(null);
        } else if (status === undefined) {
          setOfflineRunOwner(readOfflineTrackerOwner());
        }
      } finally {
        if (active) setSessionLoading(false);
      }
    };
    void refreshSession();
    window.addEventListener("online", refreshSession);
    return () => {
      active = false;
      window.removeEventListener("online", refreshSession);
    };
  }, [api, dataRevision]);
  useEffect(() => {
    if (!user) { lastUserId.current = null; return; }
    if (lastUserId.current === user.id) return;
    lastUserId.current = user.id;
    if (isLocale(user.preferredLanguage ?? null)) setLocale(user.preferredLanguage as Locale);
    else if (user.preferredLanguage == null) saveLanguage(locale);
  }, [user, setLocale]);
  const saveLanguage = (locale: Locale) => {
    if (!user) return;
    const userId = user.id;
    languageQueue.current = languageQueue.current.catch(() => {}).then(async () => {
      if (activeUserId.current !== userId) return;
      await api.request("/auth/me/language", { method: "PATCH", body: JSON.stringify({ preferredLanguage: locale }) });
      setUser(current => current?.id === userId ? { ...current, preferredLanguage: locale } : current);
    }).catch(() => notify.error("Language was saved on this device, but could not be synced to your account."));
  };
  const setSession = (nextUser: User) => {
    if (readOfflineTrackerOwner() !== nextUser.id) clearOfflineTrackerOwner();
    setOfflineRunOwner(null);
    setUser(nextUser);
  };
  const logout = async () => {
    try {
      await api.request("/auth/logout", { method: "POST" });
      activeUserId.current = null;
      clearOfflineTrackerOwner();
      setOfflineRunOwner(null);
      setUser(null);
      notify.clear(); notify.success("You’ve been logged out.");
    } catch { notify.error("Could not log out. Check your connection and try again."); }
  };
  const updateBaseUrl = (url: string) => {
    const next = url.trim().replace(/\/$/, "");
    if (next !== baseUrl) {
      clearOfflineTrackerOwner();
      setOfflineRunOwner(null);
    }
    localStorage.setItem(STORAGE_URL, next);
    setBaseUrl(next);
  };
  return <ApiContext.Provider value={{ api, user, offlineRunOwner, sessionLoading, baseUrl, setSession, logout, saveLanguage, setBaseUrl: updateBaseUrl }}>{children}</ApiContext.Provider>;
};
export const useApi = () => { const context = useContext(ApiContext); if (!context) throw new Error("useApi must be used within ApiProvider"); return context; };
