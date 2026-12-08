import {
  DISTRICTS,
  type DayOfWeek,
  type Place,
  type PlaceCategoryId,
  type PlaceDistrictId,
  type PlaceType,
  type QuickTag,
} from "@/data/places";
import {
  getNationalDistrictForMunicipality,
  NATIONAL_DISTRICTS,
} from "@/data/distritos";
import {
  getLisbonDateInfo,
  isPlaceOpenOnDay,
  isPlaceOpenThisWeekend,
} from "@/lib/lisbon-time";

export interface PlaceFilterState {
  district: PlaceDistrictId | "all";
  municipality: string;
  type: PlaceType | "all";
  outdoorsOnly: boolean;
  quickTag: QuickTag | null;
  category: PlaceCategoryId | "all";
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

export function getMunicipalitiesForDistrict(district: PlaceDistrictId | "all"): string[] {
  if (district === "all") {
    return [...new Set(NATIONAL_DISTRICTS.flatMap((item) => [...item.municipalities]))].sort((a, b) =>
      a.localeCompare(b, "pt"),
    );
  }

  const nationalMatch = NATIONAL_DISTRICTS.find((item) => item.id === district);
  if (nationalMatch) return [...nationalMatch.municipalities];

  const legacyMatch = DISTRICTS.find((item) => item.id === district);
  return legacyMatch ? [...legacyMatch.municipalities] : [];
}

function matchesDistrict(place: Place, selectedDistrict: PlaceDistrictId): boolean {
  const isNationalSelection = NATIONAL_DISTRICTS.some((district) => district.id === selectedDistrict);
  if (isNationalSelection && !place.inventory && DISTRICTS.some((district) => district.id === place.district)) {
    const actualDistrict = getNationalDistrictForMunicipality(place.municipality);
    if (actualDistrict) return actualDistrict === selectedDistrict;
  }
  if (place.district === selectedDistrict) return true;

  // Compatibilidade com os registos editoriais regionais anteriores ao inventário nacional.
  if (selectedDistrict === "faro") return place.district === "algarve";
  if (selectedDistrict === "algarve") return place.district === "faro";

  if (selectedDistrict === "alentejo") {
    if (["beja", "evora", "portalegre"].includes(place.district)) return true;
    return (
      place.district === "setubal" &&
      (getNationalDistrictForMunicipality(place.municipality) === "setubal") &&
      DISTRICTS.find((district) => district.id === "alentejo")?.municipalities.includes(
        place.municipality,
      ) === true
    );
  }

  if (place.district === "alentejo") {
    return getNationalDistrictForMunicipality(place.municipality) === selectedDistrict;
  }

  return false;
}

export function filterPlaces(
  places: readonly Place[],
  filters: PlaceFilterState,
  now?: Date,
): Place[] {
  const todayIndex: DayOfWeek = getLisbonDateInfo(now).dayIndex;

  const matching = places.filter((place) => {
    if (filters.district !== "all" && !matchesDistrict(place, filters.district)) return false;
    if (filters.municipality !== "all" && place.municipality !== filters.municipality) return false;
    if (filters.type !== "all" && place.type !== filters.type) return false;
    if (filters.outdoorsOnly && !place.outdoors) return false;
    if (filters.quickTag !== null) {
      if (filters.quickTag === "market") {
        if (place.category !== "markets" && place.category !== "mercados_feiras" && !place.tags.includes("market")) {
          return false;
        }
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

