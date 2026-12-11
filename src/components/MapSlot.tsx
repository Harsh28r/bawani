"use client";

import dynamic from "next/dynamic";
import type { MapPin } from "./LiveMap";

const LiveMap = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => <div className="map-loading">Unfolding Surat…</div>,
});

export function MapSlot({
  pins,
  focus,
  tall,
}: {
  pins: MapPin[];
  focus?: { lat: number; lng: number; token: number } | null;
  tall?: boolean;
}) {
  return (
    <div className={tall ? "map-frame tall" : "map-frame"}>
      <LiveMap pins={pins} focus={focus} />
    </div>
  );
}

export type { MapPin };
