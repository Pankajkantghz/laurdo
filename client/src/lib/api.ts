import { localDateKey } from "./dates";
import { notify } from "./notifications";
import { publishDataChange } from "./data-sync";
export type ApiError = Error & { status?: number };

export class ApiClient {
  private csrfPromise: Promise<string> | null = null;
  constructor(public baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  private csrf(): Promise<string> {
    if (!this.csrfPromise) this.csrfPromise = fetch(`${this.baseUrl}/auth/csrf`, { credentials: "include", cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("Could not establish a secure session.");
      return (await response.json() as { csrfToken: string }).csrfToken;
    }).catch(error => { this.csrfPromise = null; throw error; });
    return this.csrfPromise;
  }

  async request<T>(path: string, options: RequestInit = {}, notifyOnError = true): Promise<T> {
    const mutation = ["POST", "PUT", "PATCH", "DELETE"].includes((options.method ?? "GET").toUpperCase());
    const reportFailure = notifyOnError && mutation && !["/auth/login", "/auth/register", "/auth/logout"].includes(path.split("?")[0]);
    const [pathname, query = ""] = path.split("?");
    const params = new URLSearchParams(query);
    if (/^\/reports\/(progress|steps(?:\/history)?|nutrition(?:\/history)?)$/.test(pathname) && !params.has("date")) {
      params.set("date", todayKey());
      path = `${pathname}?${params}`;
    }
    const headers = new Headers(options.headers);
    headers.set("X-Time-Zone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    let response: Response;
    try {
      if (mutation) headers.set("X-CSRF-Token", await this.csrf());
      response = await fetch(`${this.baseUrl}${path}`, { ...options, headers, credentials: "include" });
      if (mutation && response.status === 403 && (await response.clone().json().catch(() => null))?.message === "Invalid CSRF token") {
        this.csrfPromise = null;
        headers.set("X-CSRF-Token", await this.csrf());
        response = await fetch(`${this.baseUrl}${path}`, { ...options, headers, credentials: "include" });
      }
    } catch {
      if (reportFailure && !options.signal?.aborted) notify.error("Could not save your changes. Check your connection and try again.");
      throw new Error(`Could not connect to ${this.baseUrl}. Check that the server is running and CORS allows the client origin.`);
    }
    const text = await response.text();
    let payload: unknown;
    try { payload = text ? JSON.parse(text) : undefined; } catch { payload = text; }
    if (!response.ok) {
      const body = payload as { message?: string } | undefined;
      const error = new Error(body?.message ?? `Request failed (${response.status})`) as ApiError;
      error.status = response.status;
      if (reportFailure) notify.error(error.message);
      throw error;
    }
    // Changing the interface language does not change workout data. Broadcasting
    // it as a data update would reload open forms and could discard edits.
    if (mutation && !["/analytics/visit", "/auth/me/language"].includes(pathname)) publishDataChange();
    return payload as T;
  }
}

export const apiUrl = (endpoint: string): string => endpoint.startsWith("/") ? endpoint : `/${endpoint}`;

export const todayKey = (): string => localDateKey();

export const prettyDate = (value?: string | Date): string => {
  if (!value) return "—";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(typeof document === "undefined" ? "en" : document.documentElement.lang || "en", { month: "short", day: "numeric", year: "numeric" }).format(date);
};
