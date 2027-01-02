import {
  DISTRICTS,
  getPlaceTheme,
  type Place,
  type PlaceDistrictId,
  type ThemeId,
} from "@/data/places";
import { getNationalDistrictForMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import {
  getDiscoveryKind,
  type DiscoveryKind,
  isFreeAccess,
  isPartner,
  matchesContext,
  matchesQuery,
  type ContextChip,
} from "@/lib/place-meta";

export type IntentFilter = "all" | "free" | "partners";

export interface PlaceFilterState {
  query: string;
  district: PlaceDistrictId | "all";
  municipality: string;
  parish: string;
  intent: IntentFilter;
  theme: ThemeId | "all";
  context: ContextChip | null;
  kinds?: readonly DiscoveryKind[] | undefined;
}

export const DEFAULT_FILTERS: PlaceFilterState = {
  query: "",
  district: "all",
  municipality: "all",
  parish: "all",
  intent: "all",
  theme: "all",
  context: null,
};

/** A single map theme; explicit "Todos" has no selected theme. */
export function selectedDiscoveryKind(filters: PlaceFilterState): DiscoveryKind | null {
  if (filters.intent === "free") return "free";
  if (filters.kinds?.length === 1) return filters.kinds[0] ?? null;
  if (filters.theme === "comercio") return "commerce";
  if (filters.theme === "atividades") return "activities";
  return null;
}

/** Selecting one topic replaces the preceding topic/search and keeps the selected territory. */
export function selectDiscoveryKind(filters: PlaceFilterState, kind: DiscoveryKind, toggle = true): PlaceFilterState {
  const next = toggle && selectedDiscoveryKind(filters) === kind ? "free" : kind;
  if (next === "free") return { ...filters, intent: "free", theme: "all", kinds: undefined, query: "", context: null };
  return {
    ...filters, intent: "all",
    theme: next === "commerce" ? "comercio" : next === "activities" ? "atividades" : "all",
    kinds: [next], query: "", context: null,
  };
}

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

  if (selectedDistrict === "faro") return place.district === "algarve";
  if (selectedDistrict === "algarve") return place.district === "faro";

  if (selectedDistrict === "alentejo") {
    if (["beja", "evora", "portalegre"].includes(place.district)) return true;
    return (
      place.district === "setubal" &&
      getNationalDistrictForMunicipality(place.municipality) === "setubal" &&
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

/** Filters only; the caller orders the result (proximity or fair rotation). */
export function filterPlaces(
  places: readonly Place[],
  filters: PlaceFilterState,
  now: Date = new Date(),
): Place[] {
  return places.filter((place) => {
    if (filters.district !== "all" && !matchesDistrict(place, filters.district)) return false;
    if (filters.municipality !== "all" && place.municipality !== filters.municipality) return false;
    const placeParish = (place.parish ?? place.inventory?.freguesia ?? "").trim();
    if (filters.parish !== "all" && placeParish !== filters.parish) return false;
    if (filters.intent === "free" && !isFreeAccess(place)) return false;
    if (filters.intent === "partners" && !isPartner(place)) return false;
    if (filters.kinds && !filters.kinds.includes(getDiscoveryKind(place))) return false;
    if (filters.theme !== "all" && getPlaceTheme(place) !== filters.theme) return false;
    if (filters.context !== null && !matchesContext(place, filters.context, now)) return false;
    return matchesQuery(place, filters.query);
  });
}
