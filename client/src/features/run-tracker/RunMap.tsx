import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, Circle, CircleMarker, Polyline, Marker, TileLayer, Pane, Rectangle, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { RoutePoint } from "./types";
import { offlineMapAttribution, readOfflineMap, type OfflineMap } from "./offline-map";

type Position = Pick<RoutePoint, "latitude" | "longitude" | "accuracy">;
const mapAccent = "var(--accent)";
const locationIcon = L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border:4px solid white;border-radius:50%;background:var(--accent)"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
function MapFocus({ position, focusKey, fit }: { position: Position | null; focusKey: number; fit: boolean }) {
  const map = useMap();
  const lat = position?.latitude;
  const lon = position?.longitude;
  const lastFocus = useRef<number | null>(null);
  const following = useRef(true);
  useEffect(() => {
    const stopFollowing = () => { following.current = false; };
    map.on("dragstart", stopFollowing);
    return () => { map.off("dragstart", stopFollowing); };
  }, [map]);
  useEffect(() => {
    if (lastFocus.current !== focusKey) { following.current = true; lastFocus.current = focusKey; }
    if (lat != null && lon != null && !fit && following.current) {
      if (map.getZoom() < 16) map.setView([lat, lon], 16);
      else map.panTo([lat, lon], { animate: false });
    }
  }, [map, focusKey, lat, lon, fit]);
  useEffect(() => { const observer = new ResizeObserver(() => map.invalidateSize()); observer.observe(map.getContainer()); return () => observer.disconnect(); }, [map]);
  return null;
}
export function RunMap({ points, position, focusKey = 0, history = false, preview = false, staticMap = false, plain = false, downloadedMap, routeColor }: {
  points: RoutePoint[]; position: Position | null; focusKey?: number; history?: boolean; plain?: boolean;
  preview?: boolean; staticMap?: boolean;
  downloadedMap?: OfflineMap | null;
  routeColor?: string;
}) {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [savedMap, setSavedMap] = useState<OfflineMap | null>(null);
  useEffect(() => {
    if (downloadedMap !== undefined) return;
    let active = true;
    void readOfflineMap().then(map => { if (active) setSavedMap(map); });
    return () => { active = false; };
  }, [downloadedMap]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  const segments: [number, number][][] = [];
  let lastSegment: number | undefined;
  for (const point of points) {
    if (point.segment !== lastSegment) { segments.push([]); lastSegment = point.segment; }
    segments[segments.length - 1].push([point.latitude, point.longitude]);
  }
  const start = points[0];
  const finish = points.at(-1);
  const center: [number, number] = position ? [position.latitude, position.longitude]
    : preview && finish ? [finish.latitude, finish.longitude] : [20, 0];
  const offlineMap = !online && !plain ? (downloadedMap === undefined ? savedMap : downloadedMap) : null;
  return <MapContainer center={center} zoom={position || preview ? 16 : 2} className="run-map-surface h-full w-full"
    zoomControl={false} attributionControl preferCanvas zoomSnap={preview ? 0 : 1}
    dragging={!preview && !staticMap} scrollWheelZoom={!preview && !staticMap} doubleClickZoom={!preview && !staticMap}
    touchZoom={!preview && !staticMap} boxZoom={!preview && !staticMap} keyboard={!preview && !staticMap}>
    {!plain && online && <TileLayer
      className={preview ? undefined : "run-street-tiles"}
      maxNativeZoom={19}
      maxZoom={preview || history ? 23 : 19}
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    />}
    {offlineMap && <OfflineStreetLayer area={offlineMap} centerOnArea={!position && !history && !preview} light={preview} />}
    <MapAttribution />
    {position && <Circle center={center} radius={position.accuracy} pathOptions={{ color: "#ffffff", weight: 1, fillOpacity: 0.08 }} />}
    {!preview && <MapFocus position={position} focusKey={focusKey} fit={history} />}
    {(history || preview) && <FitRoute points={points} preview={preview} />}
    {preview && <Polyline positions={segments} pathOptions={{ color: "#202121", weight: 8, opacity: 0.85, interactive: false }} />}
    <Polyline positions={segments} pathOptions={{ color: routeColor ?? (history && !preview ? mapAccent : "#ffffff"), weight: 5, opacity: 1, interactive: false }} />
    {position && <Marker position={center} icon={locationIcon} />}
    {preview && start && <CircleMarker center={[start.latitude, start.longitude]} radius={4}
      pathOptions={{ color: "#202121", weight: 2, fillColor: "#fff", fillOpacity: 1, interactive: false }} />}
    {preview && finish && <CircleMarker center={[finish.latitude, finish.longitude]} radius={5}
      pathOptions={{ color: "#fff", weight: 2, fillColor: mapAccent, fillOpacity: 1, interactive: false }} />}
  </MapContainer>;
}
function OfflineStreetLayer({ area, centerOnArea, light }: { area: OfflineMap; centerOnArea: boolean; light: boolean }) {
  const map = useMap();
  const linesByKind = useMemo(() => {
    const lines = { water: [], road: [], path: [] } as Record<OfflineMap["streets"][number]["kind"], [number, number][][]>;
    for (const street of area.streets) lines[street.kind].push(street.points);
    return lines;
  }, [area]);
  useEffect(() => {
    map.attributionControl.addAttribution(offlineMapAttribution);
    return () => { map.attributionControl.removeAttribution(offlineMapAttribution); };
  }, [map]);
  useEffect(() => {
    if (centerOnArea && map.getZoom() < 12) {
      map.setView([area.center.latitude, area.center.longitude], 15);
    }
  }, [area, centerOnArea, map]);

  const [south, west, north, east] = area.bounds;
  return <Pane name="downloaded-streets" style={{ zIndex: 250 }}>
    <Rectangle bounds={[[south, west], [north, east]]}
      pathOptions={{ color: light ? "#efede5" : "#202121", stroke: false, fillOpacity: 1, interactive: false }} />
    <Polyline positions={linesByKind.water} pathOptions={{ color: light ? "#76b5d0" : "#40525a", weight: 1.5, interactive: false }} />
    <Polyline positions={linesByKind.road} pathOptions={{ color: light ? "#aaa69d" : "#565656", weight: 2.5, interactive: false }} />
    <Polyline positions={linesByKind.path} pathOptions={{ color: light ? "#8b877b" : "#626260", weight: 1.5, dashArray: "3 4", interactive: false }} />
  </Pane>;
}
function MapAttribution() {
  const map = useMap();
  useEffect(() => { map.attributionControl.setPrefix(false); }, [map]);
  return null;
}
function FitRoute({ points, preview }: { points: RoutePoint[]; preview: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const bounds = L.latLngBounds(points.map(p => [p.latitude, p.longitude] as [number, number]));
    const fit = () => map.fitBounds(bounds, { padding: [24, 24], maxZoom: preview ? 23 : 20, animate: false });
    fit();
    if (!preview) return;
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      fit();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, points, preview]);
  return null;
}
