import type { Person, Ping, RouteStop } from "./types";
import { kmBetween } from "./format";

export const SURAT = { lat: 21.19, lng: 72.83 };
const SEGMENT_MS = 24000;

export function stillPing(person: Person): Ping {
  const here = person.route[0];
  return {
    salesId: person.id,
    lat: here?.lat ?? SURAT.lat,
    lng: here?.lng ?? SURAT.lng,
    mode: here?.mode ?? "idle",
    place: here?.place ?? person.area,
    at: 0,
  };
}

function phaseOffset(id: string, span: number) {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return hash % span;
}

export function pingAt(person: Person, now: number): Ping {
  const route = person.route;
  if (!route.length) return { ...stillPing(person), at: now };
  const span = route.length * SEGMENT_MS;
  const shifted = now + phaseOffset(person.id, span);
  const t = ((shifted % span) + span) % span;
  const index = Math.floor(t / SEGMENT_MS);
  const fraction = (t % SEGMENT_MS) / SEGMENT_MS;
  const here = route[index];
  const next = route[(index + 1) % route.length];
  if (fraction < 0.55) {
    return {
      salesId: person.id,
      lat: here.lat,
      lng: here.lng,
      mode: here.mode,
      place: here.place,
      at: now,
    };
  }
  const u = (fraction - 0.55) / 0.45;
  return {
    salesId: person.id,
    lat: here.lat + (next.lat - here.lat) * u,
    lng: here.lng + (next.lng - here.lng) * u,
    mode: "moving",
    place: `Toward ${next.place}`,
    at: now,
  };
}

export function nearestPlace(person: Person, lat: number, lng: number) {
  let best = person.area || "Live location";
  let bestKm = 2;
  for (const stop of person.route) {
    const distance = kmBetween(stop, { lat, lng });
    if (distance < bestKm) {
      bestKm = distance;
      best = stop.place;
    }
  }
  return bestKm < 2 ? best : "Live location";
}

export function freshRoute(area: string): RouteStop[] {
  const lat = 21.17 + Math.random() * 0.07;
  const lng = 72.79 + Math.random() * 0.08;
  const place = area.trim() || "Surat";
  return [
    { lat, lng, place, mode: "visit" },
    { lat: lat + 0.011, lng: lng + 0.012, place: "Next shop", mode: "visit" },
    { lat: lat - 0.008, lng: lng + 0.004, place: "Return", mode: "idle" },
  ];
}
