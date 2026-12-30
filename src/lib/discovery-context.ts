import { NATIONAL_DISTRICTS, canonicalMunicipality } from "@/data/distritos";
import type { NationalDistrictId } from "@/data/place-types";

export interface DiscoveryArea { district: NationalDistrictId; municipality: string }
export const DISCOVERY_AREAS: DiscoveryArea[] = NATIONAL_DISTRICTS.flatMap((district) => district.municipalities.map((municipality) => ({ district: district.id, municipality })));
export function normalizeArea(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," "); }
export function areaKey(area: DiscoveryArea): string { return `${area.district}|${area.municipality}`; }

export function municipalityPagePath(area: DiscoveryArea): string {
  const slug = (name: string) => normalizeArea(name.replace(/\s*\([^)]*\)$/, "")).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const name = slug(area.municipality);
  const shared = DISCOVERY_AREAS.filter(item => slug(item.municipality) === name).length > 1;
  const district = NATIONAL_DISTRICTS.find(item => item.id === area.district);
  return "/concelho/" + name + (shared ? "-" + slug(district?.label.pt ?? area.district) : "");
}

export function areaByKey(key: string): DiscoveryArea | null {
  return DISCOVERY_AREAS.find((area) => areaKey(area) === key) ?? null;
}
/** Legacy QR labels are accepted only when they identify a single real municipality. */
export function resolveDiscoveryArea(local: string | null | undefined, district?: string | null): DiscoveryArea | null {
  if (!local?.trim()) return null;
  const normalized = normalizeArea(local);
  const matches = DISCOVERY_AREAS.filter((area) => {
    if (district && area.district !== district) return false;
    const canonical = canonicalMunicipality(area.district, local.trim());
    return normalizeArea(area.municipality) === normalized || normalizeArea(area.municipality) === normalizeArea(canonical) ||
      (normalizeArea(area.municipality.replace(/\s*\([^)]*\)$/,"")) === normalized);
  });
  return matches.length === 1 ? matches[0]! : null;
}

export function readDiscoveryContext(search: URLSearchParams) {
  const local = search.get("local");
  const area = resolveDiscoveryArea(search.get("concelho") || local, search.get("distrito"));
  const fromQr = search.get("qr") === "1" || Boolean(search.get("anfitriao") || search.get("msg"));
  return { area, fromQr };
}

export function setDiscoveryParams(params: URLSearchParams, area: DiscoveryArea | null) {
  if (area) {
    params.set("distrito", area.district);
    params.set("concelho", area.municipality);
  }
  return params;
}

export function openTodayPlanner(area?: DiscoveryArea | null) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("open-portugal365-planner", { detail: area ?? null }));
}
