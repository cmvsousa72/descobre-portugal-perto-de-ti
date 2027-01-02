import { KIDS_CATEGORIES, OPEN_ACCESS_CATEGORIES, SUBTYPE_LABELS } from "@/data/distritos";
import type { RecursoCategoryId } from "@/data/place-types";
import { getCategoryLabel, getPlaceTheme, type Place } from "@/data/places";
import type { Language } from "@/lib/i18n";
import { getOpenStatus, type OpenStatus } from "@/lib/opening-hours";
import { formatRecursoPrice } from "@/lib/recursos-turisticos";

import { distanceKm, sortByProximity, rankWithinRadius, NEARBY_RADIUS_KM, type Coordinates } from "@/lib/proximity";
export { distanceKm, sortByProximity, NEARBY_RADIUS_KM, type Coordinates } from "@/lib/proximity";

/** Operators, tour partners and local commerce listings. */
export function isPartner(place: Place): boolean {
  return place.partner === true || (place.type === "paid" && !place.inventory);
}

/**
 * Free to visit: an explicit zero price, or a trail, garden, river beach or public fair whose
 * managing body publishes no price (open-air public spaces have no ticket office).
 */
export function isFreeAccess(place: Place): boolean {
  if (place.type === "free") return true;
  if (place.type !== "unknown" || isPartner(place)) return false;
  return OPEN_ACCESS_CATEGORIES.includes(place.category as RecursoCategoryId);
}

export type BadgeTone = "free" | "paid" | "partner" | "neutral";

export interface PriceBadge {
  text: string;
  tone: BadgeTone;
}

/** The price label of a card: the real price when there is one, never an invented one. */
export function getPriceBadge(place: Place, lang: Language): PriceBadge {
  const pt = lang === "pt";
  if (place.editorial) return { text: pt ? "SUGESTÃO EDITORIAL" : "EDITOR'S PICK", tone: "partner" };
  if (place.type === "free") return { text: pt ? "GRÁTIS" : "FREE", tone: "free" };
  if (isFreeAccess(place)) return { text: pt ? "ACESSO LIVRE" : "FREE ACCESS", tone: "free" };
  if (place.inventory) {
    return place.type === "paid"
      ? {
          text: `${pt ? "Entrada" : "Entry"} ${formatRecursoPrice(place.inventory.preco_entrada, lang)}`,
          tone: "paid",
        }
      : { text: pt ? "Preço sob consulta" : "Price on request", tone: "neutral" };
  }
  const kind =
    getPlaceTheme(place) === "comercio"
      ? pt
        ? "COMÉRCIO LOCAL"
        : "LOCAL BUSINESS"
      : pt
        ? "OPERADOR"
        : "OPERATOR";
  const price = place.priceFrom ?? 0;
  if (price <= 0) return { text: kind, tone: "partner" };
  return { text: pt ? `${kind} • desde ${price}€` : `${kind} • from €${price}`, tone: "partner" };
}

/** "Castelo", "Serra / Montanha"...: the kind of monument or viewpoint, when the record states it. */
export function getSubtypeLabel(place: Pick<Place, "category" | "subtype">, lang: Language): string | null {
  if (!place.subtype || (place.category !== "monumentos" && place.category !== "miradouros")) return null;
  return SUBTYPE_LABELS[place.category][place.subtype]?.[lang] ?? null;
}

export const DISCOVERY_KINDS = ["free", "culture", "activities", "commerce", "mobility"] as const;
export type DiscoveryKind = typeof DISCOVERY_KINDS[number];
/** Identify the service itself, not an attraction or a tour that merely includes transport. */
export function isMobilityPlace(place: Place): boolean {
  if (!isPartner(place) || place.inventory) return false;
  const name = plain(place.name.pt);
  const type = plain(place.businessType ?? "").replace(/[_-]/g, " ");
  const service = /\b(?:taxis?|transfers?|transferencias?|tvde|mobilidade|transporte de passageiros)\b/;
  if (place.id.startsWith("gyg:")) {
    // Booking titles may include transfers as part of a tour; only dedicated road transfers count.
    return /(?:^|:\s*)(?:pr\d+\s*[–—-]\s*)?(?:transfers?|transferencias?|taxis?)\b/.test(name) &&
      !/\b(?:transferencias?|transfers?)\s+(?:de|por|em)\s+barco\b/.test(name);
  }
  if (service.test(type) || service.test(name)) return true;
  return /^(?:(?:empresa|servicos?|operador)\s+(?:de|especializada em)\s+)?(?:taxis?|transfers?|transferencias?|tvde|transporte de passageiros)\b/.test(plain(place.description.pt).trim());
}

/** Partner is a listing status, not a discovery category. */
export function getDiscoveryKind(place: Place): DiscoveryKind {
  if (isFreeAccess(place)) return "free";
  if (isMobilityPlace(place)) return "mobility";
  const theme = getPlaceTheme(place);
  if (theme === "comercio") return "commerce";
  if (theme === "atividades" || place.id.startsWith("gyg:")) return "activities";
  return "culture";
}
export type PinKind = "free" | "culture" | "partner";

/** Map pin colour: green free, terracotta operators and local commerce, blue paid culture. */
export function getPinKind(place: Place): PinKind {
  if (isPartner(place)) return "partner";
  return isFreeAccess(place) ? "free" : "culture";
}

export function getScheduleText(place: Place): string {
  return place.inventory?.horarios ?? place.schedule.pt;
}

export function getPlaceOpenStatus(place: Place, now: Date): OpenStatus | null {
  return getOpenStatus(getScheduleText(place), place.openDays, now);
}

function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export type ContextChip = "now" | "rain" | "shade" | "kids";

const WATER_WORDS = /praia fluvial|barco|boat|caiaque|kayak|nautic|ria |rio |lagoa|albufeira|cascata|barragem/;

/** "Programa para Chuva": museums, covered markets, cellars and indoor shops. */
export function isRainyDayPick(place: Place): boolean {
  if (place.tags.includes("covered-market")) return true;
  const theme = getPlaceTheme(place);
  if (theme === "comercio" || place.category === "museus") return true;
  return !place.outdoors;
}

/** "Sombra & Água": river beaches, gardens and activities on the water. */
export function isShadeAndWaterPick(place: Place): boolean {
  if (place.tags.includes("river-beach")) return true;
  if (["gardens", "jardins", "praias", "parques_aquaticos"].includes(place.category)) return true;
  return place.category === "tours" && WATER_WORDS.test(plain(`${place.name.pt} ${place.description.pt}`));
}

/**
 * "Parques & Crianças": theme parks, zoos and aquariums, water parks and pools, beaches,
 * playgrounds and educational farms, plus public places marked as good for families.
 */
export function isKidsPick(place: Place): boolean {
  if (KIDS_CATEGORIES.includes(place.category as RecursoCategoryId)) return true;
  if (isPartner(place)) return false;
  return place.tags.includes("river-beach") || place.familyFriendly === true;
}

export function matchesContext(place: Place, chip: ContextChip, now: Date): boolean {
  if (chip === "kids") return isKidsPick(place);
  if (chip === "rain") return isRainyDayPick(place);
  if (chip === "shade") return isShadeAndWaterPick(place);
  return getPlaceOpenStatus(place, now)?.open === true;
}
/** Every word of the query must appear in the place's name, description, area or categories. */
export function matchesQuery(place: Place, query: string): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = plain(
    [
      place.name.pt,
      place.name.en,
      place.description.pt,
      place.municipality,
      String(place.district ?? "").replace(/-/g, " "),
      place.address.pt,
      place.category,
      getCategoryLabel(place.category).pt,
      place.subtype ?? "",
      getSubtypeLabel(place, "pt") ?? "",
      KIDS_CATEGORIES.includes(place.category as RecursoCategoryId) ? "criancas familias parque" : "",
      getPlaceTheme(place),
      place.tags.join(" "),
      place.category === "passadicos" ? "passadiços trilhos" : "",
      place.category === "museus" ? "museus museu" : "",
      place.tags.includes("viewpoint") ? "miradouro" : "",
      place.tags.includes("river-beach") ? "praia fluvial" : "",
      place.editorial || getPlaceTheme(place) === "comercio" ? "comercio local artesanato loja" : "",
    ].join(" "),
  );
  return words.every((word) => haystack.includes(word.replace(/s$/, "")) || haystack.includes(word));
}

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

/**
 * Fair rotation: partners keep the slots they hold in the list, but which partner gets which
 * slot changes with the seed, so no business is always first. Public places do not move.
 */
export function applyFairRotation(places: readonly Place[], seed: number): Place[] {
  const result = [...places];
  const slots = result.flatMap((place, index) => (isPartner(place) ? [index] : []));
  const byId = new Map(slots.map((index) => [result[index]!.id, result[index]!]));
  const rotated = rotationOrder([...byId.keys()], seed);
  slots.forEach((slot, order) => {
    result[slot] = byId.get(rotated[order]!)!;
  });
  return result;
}

/** The order the partner slots are handed out in for one visit; the same ids and seed give the same order. */
export function rotationOrder(ids: readonly string[], seed: number): string[] {
  return [...ids].sort((a, b) => hash(`${seed}:${a}`) - hash(`${seed}:${b}`) || a.localeCompare(b));
}

/** Two listings with the same key describe the same place in the same municipality. */
export function duplicateKey(place: Pick<Place, "name" | "municipality">): string {
  const name = plain(place.name.pt)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(de|do|da|dos|das|e|em|no|na|o|a|os|as)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return `${name}|${plain(place.municipality)}`;
}

/**
 * One card per place: when the guide and the national inventory describe the same place in
 * the same municipality, the first one listed stays and takes the inventory facts of the other.
 */
export function mergeDuplicatePlaces(places: readonly Place[]): Place[] {
  const byKey = new Map<string, number>();
  const result: Place[] = [];
  for (const place of places) {
    const key = duplicateKey(place);
    const existingIndex = byKey.get(key);
    const existing = existingIndex === undefined ? undefined : result[existingIndex];
    if (existingIndex === undefined || !existing) {
      byKey.set(key, result.length);
      result.push(place);
      continue;
    }
    // The first record stays; it takes the inventory facts and the photo it lacks from its duplicate.
    const inventory = !existing.inventory && place.inventory ? { inventory: place.inventory } : null;
    const image = !existing.image && place.image ? { image: place.image } : null;
    if (inventory || image) result[existingIndex] = { ...existing, ...inventory, ...image };
  }
  return result;
}

/** Up to `limit` partners near a free place: same municipality first, then same district. */
export function getNearbyPartners(
  place: Place,
  candidates: readonly Place[],
  seed: number,
  limit = 2,
): Place[] {
  const partners = applyFairRotation(
    candidates.filter((item) => isPartner(item) && item.id !== place.id),
    seed,
  );
  const sameMunicipality = partners.filter((item) => item.municipality === place.municipality);
  const origin = { lat: place.lat, lng: place.lng };
  const rest = sortByProximity(
    partners.filter((item) => item.municipality !== place.municipality && distanceKm(origin, item) <= 60),
    origin,
  );
  return [...sameMunicipality, ...rest].slice(0, limit);
}

/** Site path of a place's own page. */
export function getPlacePath(place: Pick<Place, "id">): string {
  if (place.id.startsWith("empresa:")) return `/empresas/${encodeURIComponent(place.id.replace("empresa:", ""))}`;
  const slug = getLocalSlug(place.id);
  return slug ? `/local/${encodeURIComponent(slug)}` : `/locais/${encodeURIComponent(place.id)}`;
}

const LOCAL_PREFIXES = ["recurso:", "monumento:", "miradouro:"];

/** Slug of the `/local/<slug>` page of an inventory place (resource, monument or viewpoint); null for the others. */
export function getLocalSlug(placeId: string): string | null {
  const prefix = LOCAL_PREFIXES.find((value) => placeId.startsWith(value));
  return prefix && placeId.length > prefix.length ? placeId.slice(prefix.length) : null;
}

/** What "É o proprietário? Ative a sua ficha" carries to Para Empresas. */
export function getOwnerClaimSearch(place: Pick<Place, "name" | "municipality">): {
  negocio: string;
  concelho: string;
  plano: "comercio_local";
  periodo: "anual";
} {
  return { negocio: place.name.pt, concelho: place.municipality, plano: "comercio_local", periodo: "anual" };
}

/** A municipality with fewer results than this also shows what is around it. */
export const SPARSE_RESULTS = 4;

export interface NearbyPlace {
  place: Place;
  km: number;
}

/** Real places around a point, nearest first, leaving out the ones already listed. */
export function getPlacesWithinRadius(
  candidates: readonly Place[],
  origin: Coordinates,
  excludeIds: ReadonlySet<string>,
  radiusKm = NEARBY_RADIUS_KM,
  limit = 12,
): NearbyPlace[] {
  return rankWithinRadius(candidates, origin, excludeIds, radiusKm, limit);
}

/** Entry cost per person: 0 when free, null when no price is published. */
export function getPlaceCost(place: Place): number | null {
  if (isFreeAccess(place)) return 0;
  if (place.inventory) return place.inventory.preco_entrada;
  const price = place.priceFrom ?? 0;
  return price > 0 ? price : null;
}
