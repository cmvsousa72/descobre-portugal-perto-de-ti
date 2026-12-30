/** Geographic distances in a straight line, not route or walking distances. */
export interface Coordinates {
  lat: number;
  lng: number;
}

export const NEARBY_RADIUS_KM = 25;

export function distanceKm(from: Coordinates, to: Coordinates): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

export function sortByProximity<T extends Coordinates>(places: readonly T[], from: Coordinates): T[] {
  return [...places].sort((a, b) => distanceKm(from, a) - distanceKm(from, b));
}

export function rankWithinRadius<T extends Coordinates & { id: string }>(
  candidates: readonly T[], origin: Coordinates, excludeIds: ReadonlySet<string>,
  radiusKm = NEARBY_RADIUS_KM, limit = 12,
): Array<{ place: T; km: number }> {
  return candidates.filter(place => !excludeIds.has(place.id))
    .map(place => ({ place, km: distanceKm(origin, place) }))
    .filter(item => Number.isFinite(item.km) && item.km <= radiusKm)
    .sort((a, b) => a.km - b.km || a.place.id.localeCompare(b.place.id))
    .slice(0, limit);
}

/** Combine area matches and additional nearby places without breaking absolute GPS order.
 * Explicit area matches stay visible even if outside the supplemental 25 km radius. */
export function mergeNearbyByProximity<T extends Coordinates & { id: string }>(
  primary: readonly T[], supplemental: ReadonlyArray<{ place: T; km: number }>, origin: Coordinates,
): T[] {
  const byId = new Map(primary.map(place => [place.id, place]));
  for (const { place } of rankWithinRadius(supplemental.map(item => item.place), origin, new Set(byId.keys()), NEARBY_RADIUS_KM, Infinity)) {
    if (!byId.has(place.id)) byId.set(place.id, place);
  }
  return sortByProximity([...byId.values()], origin);
}
