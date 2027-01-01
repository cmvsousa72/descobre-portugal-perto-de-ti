import type { Language } from "@/lib/i18n";
import { DEFAULT_FILTERS, filterPlaces, type PlaceFilterState } from "@/lib/places-filter";
import type { Place } from "@/data/places";
import { isFreeAccess, rotationOrder } from "@/lib/place-meta";
import { ownPhoto, coverSources } from "@/lib/place-cover";

type Category = { id: string; pt: string; en: string; theme: PlaceFilterState["theme"]; query: string };
/** A single source of truth for home, navigation and footer; no new DB categories. */
export const DISCOVERY_CATEGORIES = [
  { id: "praias", pt: "Praias", en: "Beaches", theme: "natureza", query: "praia" },
  { id: "aldeias", pt: "Aldeias", en: "Villages", theme: "all", query: "aldeia" },
  { id: "natureza", pt: "Natureza", en: "Nature", theme: "natureza", query: "" },
  { id: "patrimonio", pt: "Património", en: "Heritage", theme: "cultura", query: "monumento" },
  { id: "miradouros", pt: "Miradouros", en: "Viewpoints", theme: "natureza", query: "miradouro" },
  { id: "cultura", pt: "Cultura", en: "Culture", theme: "cultura", query: "" },
  { id: "trilhos", pt: "Trilhos", en: "Trails", theme: "natureza", query: "trilho" },
  { id: "mercados", pt: "Feiras e mercados", en: "Fairs and markets", theme: "mercados", query: "" },
] as const satisfies readonly Category[];
export type DiscoveryCategoryId = typeof DISCOVERY_CATEGORIES[number]["id"];
export function discoveryHref(category: DiscoveryCategoryId | "gratis" | "comercio" = "gratis") {
  return `/?categoria=${category}#explorador`;
}
export function categoryFromParam(value: string | null) {
  return DISCOVERY_CATEGORIES.find((category) => category.id === value);
}
export function discoveryFilter(filters: PlaceFilterState, category: string, toggle = false): PlaceFilterState {
  if (category === "comercio") {
    const clear = toggle && filters.intent === "all" && filters.theme === "comercio";
    return { ...filters, kinds: undefined, intent: "all", theme: clear ? "all" : "comercio", query: "", context: null };
  }
  const match = categoryFromParam(category);
  if (!match && category !== "gratis") return filters;
  const clear = !match || (toggle && filters.intent === "free" && filters.theme === match.theme && filters.query === match.query);
  return { ...filters, kinds: undefined, intent: "free", theme: clear || !match ? "all" : match.theme, query: clear || !match ? "" : match.query, context: null };
}
/** National, free, photographed catalogue count; never invent a count on an unavailable feed. */
export function freeDiscoveryLabel(total: number, lang: Language) {
  const pt = lang === "pt";
  if (!Number.isFinite(total) || total < 1) return pt ? "Descobertas gratuitas em todo o país" : "Free discoveries across Portugal";
  if (total > 1500) return pt ? "Mais de 1500 experiências GRÁTIS" : "Over 1500 FREE experiences";
  if (total === 1) return pt ? "1 experiência GRÁTIS" : "1 FREE experience";
  return pt ? `${total.toLocaleString("pt-PT")} experiências GRÁTIS` : `${total.toLocaleString("en")} FREE experiences`;
}

/** Use the already-loaded real map inventory, not extra queries or invented picture cards.
 * Cover several categories and districts without changing the order of the normal list.
 */
export function selectNationalHighlights(candidates: readonly Place[], seed: number, limit = 8): Place[] {
  const available = new Map(candidates.filter(p => p.image && isFreeAccess(p)).map(p => [p.id, p]));
  const pool = rotationOrder([...available.keys()], seed).map(id => available.get(id)!);
  const picked: Place[] = [];
  const used = new Set<string>();
  const districts = new Set<string>();
  const add = (place: Place) => { picked.push(place); used.add(place.id); districts.add(place.district); };
  for (const category of DISCOVERY_CATEGORIES) {
    if (picked.length >= limit) break;
    const matches = filterPlaces(pool, discoveryFilter(DEFAULT_FILTERS, category.id)).filter(p => !used.has(p.id));
    const island = category.id === "natureza" ? "madeira" : category.id === "miradouros" ? "acores" : null;
    const candidate = (island ? matches.find(p => p.district === island && !districts.has(p.district)) : undefined)
      ?? matches.find(p => !districts.has(p.district)) ?? matches[0];
    if (candidate) add(candidate);
  }
  for (const place of pool) {
    if (picked.length >= limit) break;
    if (!used.has(place.id) && !districts.has(place.district)) add(place);
  }
  for (const place of pool) {
    if (picked.length >= limit) break;
    if (!used.has(place.id)) add(place);
  }
  return picked;
}


export type HeroSlide = { src: string; fallback: string; caption: string };
/** Reuses the real filtered catalogue, with no new API calls. Distinct photos only. */
export function selectHeroSlides(places: readonly Place[], lang: Language, limit = 4): HeroSlide[] {
  if (limit <= 0) return [];
  const seen = new Set<string>();
  const result: HeroSlide[] = [];
  for (const place of places) {
    const url = ownPhoto(place.image);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const [src = url] = coverSources(url, 1280);
    const name = lang === "pt" ? place.name.pt : place.name.en || place.name.pt;
    result.push({src, fallback:url, caption:`${name} · ${place.municipality}`});
    if (result.length >= limit) break;
  }
  return result;
}
