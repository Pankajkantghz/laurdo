import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, Circle, Polyline, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { RoutePoint } from "./types";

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
export function RunMap({ points, position, focusKey = 0, history = false, plain = false }: { points: RoutePoint[]; position: Position | null; focusKey?: number; history?: boolean; plain?: boolean }) {
  const [online, setOnline] = useState(() => navigator.onLine);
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
  return <MapContainer center={center} zoom={position ? 16 : 2} className="run-map-surface h-full w-full" zoomControl={false} attributionControl>
    {!plain && online && <TileLayer
      className="run-street-tiles"
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    />}
    <MapAttribution />
    {position && <Circle center={center} radius={position.accuracy} pathOptions={{ color: "#ffffff", weight: 1, fillOpacity: 0.08 }} />}
    <MapFocus position={position} focusKey={focusKey} fit={history} />
    {history && <FitRoute points={points} />}
    {segments.map((segment, index) => <Polyline key={index} positions={segment} pathOptions={{ color: history ? "#ff694f" : "#ffffff", weight: 5, opacity: 1 }} />)}
    {position && <Marker position={center} icon={locationIcon} />}
  </MapContainer>;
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
