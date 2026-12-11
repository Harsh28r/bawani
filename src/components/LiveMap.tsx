"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { SURAT } from "@/lib/live";

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  color: string;
  title: string;
  detail: string;
  live?: boolean;
  radius?: number;
}

function FitOnce({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const marker = map as unknown as { __sutraFit?: boolean };
    if (marker.__sutraFit) return;
    marker.__sutraFit = true;
    map.fitBounds(points, { padding: [32, 32], maxZoom: 13 });
  }, [map, points]);
  return null;
}

function FlyTo({ focus }: { focus?: { lat: number; lng: number; token: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus?.token) return;
    map.flyTo([focus.lat, focus.lng], 15, { duration: 0.7 });
  }, [focus, map]);
  return null;
}

export default function LiveMap({
  pins,
  focus,
}: {
  pins: MapPin[];
  focus?: { lat: number; lng: number; token: number } | null;
}) {
  const points = pins.map((pin) => [pin.lat, pin.lng] as [number, number]);
  return (
    <MapContainer
      center={[SURAT.lat, SURAT.lng]}
      zoom={12}
      scrollWheelZoom
      className="leaflet-root"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitOnce points={points} />
      <FlyTo focus={focus} />
      {pins.map((pin) => (
        <CircleMarker
          key={pin.id}
          center={[pin.lat, pin.lng]}
          radius={pin.live ? (pin.radius ?? 10) + 8 : (pin.radius ?? 8)}
          pathOptions={{
            color: pin.color,
            weight: pin.live ? 1 : 0,
            fillColor: pin.color,
            fillOpacity: pin.live ? 0.18 : 0,
          }}
        />
      ))}
      {pins.map((pin) => (
        <CircleMarker
          key={`${pin.id}-core`}
          center={[pin.lat, pin.lng]}
          radius={pin.radius ?? 9}
          pathOptions={{
            color: "#f7f1e7",
            weight: 2,
            fillColor: pin.color,
            fillOpacity: 1,
          }}
        >
          <Popup>
            <div className="popup-card">
              <strong>{pin.title}</strong>
              <span>{pin.detail}</span>
              {pin.live ? <em>Live from a phone</em> : null}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
