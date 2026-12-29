import { useEffect, useRef } from "react";
import L from "leaflet";
import { MapContainer, Circle, Polyline, Marker, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { RoutePoint } from "./types";

type Position = Pick<RoutePoint, "latitude" | "longitude" | "accuracy">;
const locationIcon = L.divIcon({ className: "", html: '<div style="width:18px;height:18px;border:3px solid white;border-radius:50%;background:#d9cdff;box-shadow:0 1px 6px #2228"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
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
export function RunMap({ points, position, focusKey = 0, history = false }: { points: RoutePoint[]; position: Position | null; focusKey?: number; history?: boolean }) {
  const segments: [number, number][][] = [];
  let lastSegment: number | undefined;
  for (const point of points) {
    if (point.segment !== lastSegment) { segments.push([]); lastSegment = point.segment; }
    segments[segments.length - 1].push([point.latitude, point.longitude]);
  }
  const center: [number, number] = position ? [position.latitude, position.longitude] : [20, 0];
  return <MapContainer center={center} zoom={position ? 16 : 2} className="h-full w-full !bg-[#34323b] [background-image:linear-gradient(#ffffff14_1px,transparent_1px),linear-gradient(90deg,#ffffff14_1px,transparent_1px)] [background-size:32px_32px]" zoomControl={false} attributionControl={false}>
    {position && <Circle center={center} radius={position.accuracy} pathOptions={{ color: "#d9cdff", weight: 1, fillOpacity: 0.15 }} />}
    <MapFocus position={position} focusKey={focusKey} fit={history} />
    {history && <FitRoute points={points} />}
    {segments.map((segment, index) => <Polyline key={index} positions={segment} pathOptions={{ color: "#ff8855", weight: 7, opacity: 0.95 }} />)}
    {position && <Marker position={center} icon={locationIcon} />}
  </MapContainer>;
}
function FitRoute({ points }: { points: RoutePoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points.map(p => [p.latitude, p.longitude] as [number, number])), { padding: [24, 24], maxZoom: 17 });
  }, [map, points]);
  return null;
}
