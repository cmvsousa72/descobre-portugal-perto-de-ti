import {
  DISTRICTS,
  type CategoryId,
  type DayOfWeek,
  type DistrictId,
  type Place,
  type PlaceType,
  type QuickTag,
} from "@/data/places";
import {
  getLisbonDateInfo,
  isPlaceOpenOnDay,
  isPlaceOpenThisWeekend,
} from "@/lib/lisbon-time";

export interface PlaceFilterState {
  district: DistrictId | "all";
  municipality: string;
  type: PlaceType | "all";
  outdoorsOnly: boolean;
  quickTag: QuickTag | null;
  category: CategoryId | "all";
  happeningSoonOnly: boolean;
}

export const DEFAULT_FILTERS: PlaceFilterState = {
  district: "all",
  municipality: "all",
  type: "all",
  outdoorsOnly: false,
  quickTag: null,
  category: "all",
  happeningSoonOnly: false,
};

export function getMunicipalitiesForDistrict(district: DistrictId | "all"): string[] {
  if (district === "all") {
    return DISTRICTS.flatMap((d) => [...d.municipalities]);
  }
  const match = DISTRICTS.find((d) => d.id === district);
  return match ? [...match.municipalities] : [];
}

export function filterPlaces(
  places: readonly Place[],
  filters: PlaceFilterState,
  now?: Date,
): Place[] {
  const todayIndex: DayOfWeek = getLisbonDateInfo(now).dayIndex;

  const matching = places.filter((place) => {
    if (filters.district !== "all" && place.district !== filters.district) return false;
    if (filters.municipality !== "all" && place.municipality !== filters.municipality) return false;
    if (filters.type !== "all" && place.type !== filters.type) return false;
    if (filters.outdoorsOnly && !place.outdoors) return false;
    if (filters.quickTag !== null) {
      if (filters.quickTag === "market") {
        if (place.category !== "markets" && !place.tags.includes("market")) return false;
      } else if (!place.tags.includes(filters.quickTag)) {
        return false;
      }
    }
    if (filters.category !== "all" && place.category !== filters.category) return false;
    if (filters.happeningSoonOnly) {
      const openToday = isPlaceOpenOnDay(place, todayIndex);
      const openWeekend = isPlaceOpenThisWeekend(place);
      if (!openToday && !openWeekend) return false;
    }
    return true;
  });

  // Sponsored/featured paid operators always appear at the top.
  return [...matching].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
}