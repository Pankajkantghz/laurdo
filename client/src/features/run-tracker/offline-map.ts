type Coordinate = { latitude: number; longitude: number };
type Street = { points: [number, number][]; kind: "road" | "path" | "water" };
export type OfflineMap = {
  center: Coordinate;
  bounds: [south: number, west: number, north: number, east: number];
  streets: Street[];
};

const cacheName = "laurdo-offline-map-v1";
const cacheKey = "/offline-map/downloaded-area";
const attribution = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export { attribution as offlineMapAttribution };

export async function readOfflineMap(): Promise<OfflineMap | null> {
  try {
    const response = await (await caches.open(cacheName)).match(cacheKey);
    return response ? await response.json() : null;
  } catch {
    return null;
  }
}

export function locateMapCenter(): Promise<Coordinate> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is unavailable on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      fix => resolve(fix.coords),
      () => reject(new Error("Couldn’t get your location. Allow location access and try again.")),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 15_000 },
    );
  });
}

export async function downloadOfflineMap(location: Coordinate, signal: AbortSignal): Promise<OfflineMap> {
  const center = { latitude: location.latitude, longitude: location.longitude };
  const degrees = 2 / 111;
  const longitudeDegrees = degrees / Math.max(0.1, Math.cos(center.latitude * Math.PI / 180));
  const bounds: OfflineMap["bounds"] = [
    Math.max(-85, center.latitude - degrees),
    Math.max(-180, center.longitude - longitudeDegrees),
    Math.min(85, center.latitude + degrees),
    Math.min(180, center.longitude + longitudeDegrees),
  ];
  if (bounds[0] >= bounds[2]) throw new Error("This location is outside the supported map area.");

  const box = bounds.map(value => value.toFixed(5)).join(",");
  const query = `[out:json][timeout:25];(way["highway"]["highway"!~"^(proposed|construction)$"](${box});way["waterway"~"^(river|canal|stream)$"](${box}););out tags geom;`;
  const endpoint = new URL(import.meta.env.VITE_OVERPASS_URL || "https://overpass.private.coffee/api/interpreter");
  endpoint.searchParams.set("data", query);
  const res = await fetch(endpoint, { signal });
  if (!res.ok) throw new Error("Map download is unavailable right now. Try again in a moment.");
  const data = await res.json() as {
    remark?: string;
    elements?: { tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }[];
  };
  if (data.remark || !Array.isArray(data.elements)) {
    throw new Error("The map provider couldn’t finish this download. Try again in a moment.");
  }

  const streets = data.elements.flatMap<Street>(({ tags, geometry }) => {
    if (!geometry || geometry.length < 2) return [];
    const kind = tags?.waterway ? "water"
      : /^(path|footway|cycleway|track|steps|bridleway)$/.test(tags?.highway ?? "") ? "path" : "road";
    return [{ kind, points: geometry.map(({ lat, lon }) => [lat, lon]) }];
  });
  if (!streets.some(street => street.kind !== "water")) throw new Error("No streets or paths were found in this area.");

  const map = { center, bounds, streets };
  try {
    await (await caches.open(cacheName)).put(cacheKey, new Response(JSON.stringify(map)));
  } catch {
    throw new Error("Couldn’t save the map on this device. Check available storage and try again.");
  }
  return map;
}
