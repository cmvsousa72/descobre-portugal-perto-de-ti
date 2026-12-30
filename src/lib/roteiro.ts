import { distanceKm } from "@/lib/place-meta";

/** What the passport and the itinerary keep about a place, so they work on any page. */
export interface SavedPlace {
  id: string;
  name: string;
  municipality: string;
  lat: number;
  lng: number;
  district?: string;
  category?: string;
  /** Day of the itinerary, from 1. Missing means day 1. */
  day?: number;
}

export const MAX_DAYS = 7;
export const MAX_SHARED_STOPS = 40;

export function dayOf(stop: Pick<SavedPlace, "day">): number {
  const day = Math.round(stop.day ?? 1);
  return Number.isFinite(day) ? Math.min(Math.max(day, 1), MAX_DAYS) : 1;
}

/** How many days the stops use. */
export function countDays(stops: readonly SavedPlace[]): number {
  return stops.reduce((max, stop) => Math.max(max, dayOf(stop)), 1);
}

/** The stops of each day, in their saved order; `days` adds empty days at the end. */
export function groupByDay(stops: readonly SavedPlace[], days = 1): SavedPlace[][] {
  const groups: SavedPlace[][] = Array.from({ length: Math.min(Math.max(days, countDays(stops)), MAX_DAYS) }, () => []);
  for (const stop of stops) groups[dayOf(stop) - 1]?.push(stop);
  return groups;
}

/** Shortest hop first: starts at the first stop and always goes to the nearest one left. */
export function orderByProximity(stops: readonly SavedPlace[]): SavedPlace[] {
  const left = [...stops];
  const ordered: SavedPlace[] = [];
  let current = left.shift();
  while (current) {
    ordered.push(current);
    const from = current;
    let best = -1;
    let bestKm = Infinity;
    left.forEach((stop, index) => {
      const km = distanceKm(from, stop);
      if (km < bestKm) {
        bestKm = km;
        best = index;
      }
    });
    current = best >= 0 ? left.splice(best, 1)[0] : undefined;
  }
  return ordered;
}

type Point = { lat: number; lng: number };

function centre(stops: readonly Point[]): Point {
  const total = stops.reduce((sum, stop) => ({ lat: sum.lat + stop.lat, lng: sum.lng + stop.lng }), { lat: 0, lng: 0 });
  return { lat: total.lat / stops.length, lng: total.lng / stops.length };
}

/**
 * Spreads the stops over `days` by geography: places close to each other share a day, and each
 * day is walked nearest-first. Day 1 is the group of the first saved stop.
 */
export function splitByProximity(stops: readonly SavedPlace[], days: number): SavedPlace[] {
  const first = stops[0];
  if (!first) return [];
  const k = Math.min(Math.max(Math.round(days), 1), MAX_DAYS, stops.length);
  // Seeds: the first stop, then the stop farthest from every seed chosen so far.
  let centres: Point[] = [first];
  while (centres.length < k) {
    let pick: SavedPlace = first;
    let far = -1;
    for (const stop of stops) {
      const near = Math.min(...centres.map((seed) => distanceKm(seed, stop)));
      if (near > far) {
        far = near;
        pick = stop;
      }
    }
    centres.push(pick);
  }
  let groups: SavedPlace[][] = [];
  for (let round = 0; round < 8; round += 1) {
    groups = centres.map(() => []);
    for (const stop of stops) {
      let best = 0;
      centres.forEach((seed, index) => {
        const current = centres[best];
        if (current && distanceKm(seed, stop) < distanceKm(current, stop)) best = index;
      });
      groups[best]?.push(stop);
    }
    centres = centres.map((seed, index) => {
      const group = groups[index];
      return group && group.length > 0 ? centre(group) : seed;
    });
  }
  const filled = groups.filter((group) => group.length > 0);
  // Day order: the first stop's group, then always the nearest group left.
  const order: SavedPlace[][] = [];
  let current = filled.find((group) => group.includes(first));
  const left = filled.filter((group) => group !== current);
  while (current) {
    order.push(current);
    const from = centre(current);
    left.sort((a, b) => distanceKm(from, centre(a)) - distanceKm(from, centre(b)));
    current = left.shift();
  }
  return order.flatMap((group, index) => orderByProximity(group).map((stop) => ({ ...stop, day: index + 1 })));
}

/** Moves a stop one position up or down inside its own day. */
export function moveStop(stops: readonly SavedPlace[], id: string, direction: -1 | 1): SavedPlace[] {
  const index = stops.findIndex((stop) => stop.id === id);
  const stop = stops[index];
  if (!stop) return [...stops];
  let target = index + direction;
  while (true) {
    const candidate = stops[target];
    if (!candidate || dayOf(candidate) === dayOf(stop)) break;
    target += direction;
  }
  const other = stops[target];
  if (!other) return [...stops];
  const next = [...stops];
  next[index] = other;
  next[target] = stop;
  return next;
}

/** Puts a stop at the end of another day. */
export function setStopDay(stops: readonly SavedPlace[], id: string, day: number): SavedPlace[] {
  const stop = stops.find((item) => item.id === id);
  if (!stop) return [...stops];
  return [...stops.filter((item) => item.id !== id), { ...stop, day: dayOf({ day }) }];
}

/** Drops the last day: its stops join the day before. */
export function mergeLastDay(stops: readonly SavedPlace[], days: number): SavedPlace[] {
  return days <= 1 ? [...stops] : stops.map((stop) => (dayOf(stop) >= days ? { ...stop, day: days - 1 } : stop));
}

/** Straight-line length of a day, stop to stop. */
export function dayLengthKm(stops: readonly SavedPlace[]): number {
  return stops.reduce((sum, stop, index) => {
    const previous = stops[index - 1];
    return previous ? sum + distanceKm(previous, stop) : sum;
  }, 0);
}

/** Google Maps directions through the stops of a day, in order. */
export function buildStopsRouteUrl(stops: readonly SavedPlace[]): string | null {
  const points = stops.map((stop) => `${stop.lat},${stop.lng}`);
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  if (points.length === 1) return `https://www.google.com/maps/search/?api=1&query=${first}`;
  const params = new URLSearchParams({ api: "1", origin: first, destination: last, travelmode: "driving" });
  const middle = points.slice(1, -1);
  if (middle.length) params.set("waypoints", middle.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

// ---------------------------------------------------------------------------------------------
// Share link: the whole itinerary travels in the address, nothing is stored on a server.
// ---------------------------------------------------------------------------------------------

function round(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

/** The value of `?r=` in a shared itinerary link. */
export function encodeRoteiro(stops: readonly SavedPlace[]): string {
  const rows = stops
    .slice(0, MAX_SHARED_STOPS)
    .map((stop) => [stop.id, stop.name, stop.municipality, round(stop.lat), round(stop.lng), dayOf(stop)]);
  const bytes = new TextEncoder().encode(JSON.stringify(rows));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The stops of a shared link; null when the value is not an itinerary. */
export function decodeRoteiro(value: string): SavedPlace[] | null {
  try {
    const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const rows: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
    if (!Array.isArray(rows)) return null;
    const stops: SavedPlace[] = [];
    const seen = new Set<string>();
    for (const row of rows.slice(0, MAX_SHARED_STOPS)) {
      if (!Array.isArray(row)) continue;
      const [id, name, municipality, lat, lng, day] = row as unknown[];
      if (typeof id !== "string" || typeof name !== "string" || typeof lat !== "number" || typeof lng !== "number") continue;
      if (!id || !name || seen.has(id) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      seen.add(id);
      stops.push({
        id: id.slice(0, 200),
        name: name.slice(0, 200),
        municipality: typeof municipality === "string" ? municipality.slice(0, 120) : "",
        lat,
        lng,
        day: dayOf({ day: typeof day === "number" ? day : 1 }),
      });
    }
    return stops.length > 0 ? stops : null;
  } catch {
    return null;
  }
}
