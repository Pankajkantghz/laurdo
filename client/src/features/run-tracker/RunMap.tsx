import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, Circle, Polyline, Marker, TileLayer, Pane, Rectangle, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { RoutePoint } from "./types";
import { offlineMapAttribution, readOfflineMap, type OfflineMap } from "./offline-map";

type Position = Pick<RoutePoint, "latitude" | "longitude" | "accuracy">;
const locationIcon = L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border:4px solid white;border-radius:50%;background:#ff694f"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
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
export function RunMap({ points, position, focusKey = 0, history = false, plain = false, downloadedMap }: {
  points: RoutePoint[]; position: Position | null; focusKey?: number; history?: boolean; plain?: boolean;
  downloadedMap?: OfflineMap | null;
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
  const center: [number, number] = position ? [position.latitude, position.longitude] : [20, 0];
  const offlineMap = !online && !plain ? (downloadedMap === undefined ? savedMap : downloadedMap) : null;
  return <MapContainer center={center} zoom={position ? 16 : 2} className="run-map-surface h-full w-full" zoomControl={false} attributionControl preferCanvas>
    {!plain && online && <TileLayer
      className="run-street-tiles"
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    />}
    {offlineMap && <OfflineStreetLayer area={offlineMap} centerOnArea={!position && !history} />}
    <MapAttribution />
    {position && <Circle center={center} radius={position.accuracy} pathOptions={{ color: "#ffffff", weight: 1, fillOpacity: 0.08 }} />}
    <MapFocus position={position} focusKey={focusKey} fit={history} />
    {history && <FitRoute points={points} />}
    {segments.map((segment, index) => <Polyline key={index} positions={segment} pathOptions={{ color: history ? "#ff694f" : "#ffffff", weight: 5, opacity: 1 }} />)}
    {position && <Marker position={center} icon={locationIcon} />}
  </MapContainer>;
}
function OfflineStreetLayer({ area, centerOnArea }: { area: OfflineMap; centerOnArea: boolean }) {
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
      pathOptions={{ color: "#202121", stroke: false, fillOpacity: 1, interactive: false }} />
    <Polyline positions={linesByKind.water} pathOptions={{ color: "#40525a", weight: 1.5, interactive: false }} />
    <Polyline positions={linesByKind.road} pathOptions={{ color: "#565656", weight: 2.5, interactive: false }} />
    <Polyline positions={linesByKind.path} pathOptions={{ color: "#626260", weight: 1.5, dashArray: "3 4", interactive: false }} />
  </Pane>;
}
function MapAttribution() {
  const map = useMap();
  useEffect(() => { map.attributionControl.setPrefix(false); }, [map]);
  return null;
}
function FitRoute({ points }: { points: RoutePoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points.map(p => [p.latitude, p.longitude] as [number, number])), { padding: [24, 24], maxZoom: 17 });
  }, [map, points]);
  return null;
}
