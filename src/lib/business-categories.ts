import type { Place } from "@/data/place-types";
import { getPlaceTheme } from "@/data/places";

export const BUSINESS_CATEGORIES = [
  { id: "atividades", label: { pt: "Atividades Turísticas", en: "Tourist Activities" } },
  { id: "gastronomia_comercio", label: { pt: "Gastronomia & Comércio Local", en: "Gastronomy & Local Trade" } },
  { id: "alojamento", label: { pt: "Alojamento", en: "Accommodation" } },
  { id: "mobilidade", label: { pt: "Mobilidade (Táxis e Transfers)", en: "Mobility (Taxis & Transfers)" } },
  { id: "outros", label: { pt: "Outros", en: "Other" } },
] as const;
export type BusinessCategory = typeof BUSINESS_CATEGORIES[number]["id"];
export function isBusinessCategory(value: unknown): value is BusinessCategory {
  return BUSINESS_CATEGORIES.some(category => category.id === value);
}
export function normalizeBusinessText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_-]/g, " ").trim();
}
export function businessCategoryFromText(value: string): BusinessCategory {
  if (isBusinessCategory(value)) return value;
  const text = normalizeBusinessText(value);
  if (/\b(taxis?|transfers?|mobilidade|chauffeur|transportes?|motorista|rent a car)\b/.test(text)) return "mobilidade";
  if (/\b(alojamento|accommodation|hoteis|hotel|hostel|pousada|guesthouse|guest house|turismo rural|resort|campismo)\b/.test(text)) return "alojamento";
  if (/\b(atividades|actividades|tours?|operador turistico|passeios?|excursao|excursões|barcos?|experiencias?|guias?|kayak|caiaque)\b/.test(text)) return "atividades";
  if (/\b(gastronomia|gastronomy|restaurantes?|restauracao|cafes?|pastelarias?|comercio|lojas?|markets?|mercados?|artesanato|mercearia|snack|taverna|vinhos?|food|retail|padarias?)\b/.test(text)) return "gastronomia_comercio";
  return "outros";
}
export function businessCategoryLabel(category: BusinessCategory, lang: "pt" | "en" = "pt") {
  return BUSINESS_CATEGORIES.find(item => item.id === category)!.label[lang];
}
/** Never infer a precise subtype from a generic paid plan; use available business labels and names only. */
export function businessCategoryForPlace(place: Place): BusinessCategory | null {
  const theme = getPlaceTheme(place);
  if (!(place.partner || place.editorial || theme === "atividades" || theme === "comercio" || place.id.startsWith("gyg:"))) return null;
  if (isBusinessCategory(place.businessType)) return place.businessType;
  const type = businessCategoryFromText(place.businessType ?? "");
  if (type !== "outros") return type;
  const name = businessCategoryFromText(place.name.pt);
  if (name !== "outros") return name;
  if (place.businessType && !["markets", "gastronomy", "tours"].includes(place.businessType)) return "outros";
  if (theme === "atividades" || place.id.startsWith("gyg:")) return "atividades";
  if (theme === "comercio") return "gastronomia_comercio";
  return "outros";
}
