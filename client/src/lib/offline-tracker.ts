const ownerKey = "laurdo.offline-tracker.owner";

export function readOfflineTrackerOwner(): string | null {
  try { return localStorage.getItem(ownerKey); } catch { return null; }
}

export function clearOfflineTrackerOwner(): void {
  try { localStorage.removeItem(ownerKey); } catch { /* Storage may be blocked. */ }
}

export async function enableOfflineTracker(userId: string): Promise<void> {
  if (!import.meta.env.PROD || !navigator.serviceWorker) {
    throw new Error("Reopening offline requires a production build and browser support.");
  }
  let timer: number | undefined;
  try {
    await Promise.race([
      navigator.serviceWorker.register("/tracker-worker.js").then(() => navigator.serviceWorker.ready),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("The tracker download timed out. Try again while connected.")), 25_000);
      }),
    ]);
    localStorage.setItem(ownerKey, userId);
  } finally {
    window.clearTimeout(timer);
  }
}
