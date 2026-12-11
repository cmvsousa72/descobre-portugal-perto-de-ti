import data from "@/data/concelho-coords.json";
import type { Coordinates } from "@/lib/place-meta";

const coords = data as unknown as Record<string, [number, number] | undefined>;

/**
 * Town-centre coordinates of a municipality. When it is not in the list, the average position
 * of the places known there is used, so a search around it still works.
 */
export function getMunicipalityCoords(
  municipality: string,
  places: ReadonlyArray<{ municipality: string; lat: number; lng: number }> = [],
): Coordinates | null {
  const known = coords[municipality];
  if (known) return { lat: known[0], lng: known[1] };
  const local = places.filter((place) => place.municipality === municipality);
  if (local.length === 0) return null;
  return {
    lat: local.reduce((sum, place) => sum + place.lat, 0) / local.length,
    lng: local.reduce((sum, place) => sum + place.lng, 0) / local.length,
  };
}
