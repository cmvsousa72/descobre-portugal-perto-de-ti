import type { Language } from "@/lib/i18n";
import type { PlaceFilterState } from "@/lib/places-filter";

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
export function discoveryHref(category: DiscoveryCategoryId | "gratis" = "gratis") {
  return `/?categoria=${category}#explorador`;
}
export function categoryFromParam(value: string | null) {
  return DISCOVERY_CATEGORIES.find((category) => category.id === value);
}
export function discoveryFilter(filters: PlaceFilterState, category: string, toggle = false): PlaceFilterState {
  const match = categoryFromParam(category);
  if (!match && category !== "gratis") return filters;
  const clear = !match || (toggle && filters.intent === "free" && filters.theme === match.theme && filters.query === match.query);
  return { ...filters, intent: "free", theme: clear || !match ? "all" : match.theme, query: clear || !match ? "" : match.query, context: null };
}
/** National, free, photographed catalogue count; never invent a count on an unavailable feed. */
export function freeDiscoveryLabel(total: number, lang: Language) {
  const pt = lang === "pt";
  if (!Number.isFinite(total) || total < 1) return pt ? "Descobertas gratuitas em todo o país" : "Free discoveries across Portugal";
  if (total > 1500) return pt ? "Mais de 1500 experiências GRÁTIS" : "Over 1500 FREE experiences";
  if (total === 1) return pt ? "1 experiência GRÁTIS" : "1 FREE experience";
  return pt ? `${total.toLocaleString("pt-PT")} experiências GRÁTIS` : `${total.toLocaleString("en")} FREE experiences`;
}
