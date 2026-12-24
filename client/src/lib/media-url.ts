const mediaOrigin = (import.meta.env.VITE_MEDIA_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "");

/** Resolve public exercise assets against R2 when a media domain is configured. */
export function mediaUrl(path: string): string {
  return mediaOrigin && /^\/(?:exercises|exercise-corrections|movement)\//.test(path)
    ? `${mediaOrigin}${path}`
    : path;
}
