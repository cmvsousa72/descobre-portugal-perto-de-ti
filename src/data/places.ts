import type { BilingualText } from "@/lib/i18n";
import rawPlaces from "@/data/places.json";
import { NATIONAL_DISTRICTS, RECURSO_CATEGORIES } from "@/data/distritos";
import type {
  CategoryId,
  DifficultyLevel,
  DistrictId,
  Place,
  PlaceCategoryId,
  PlaceDistrictId,
  ThemeId,
} from "@/data/place-types";

export type {
  ThemeId,
  CategoryId,
  DayOfWeek,
  DifficultyLevel,
  DistrictId,
  NationalDistrictId,
  Place,
  PlaceCategoryId,
  PlaceDistrictId,
  PlaceTag,
  RecursoCategoryId,
  PlaceType,
  QuickTag,
} from "@/data/place-types";

export const DISTRICTS: ReadonlyArray<{
  id: DistrictId;
  label: BilingualText;
  municipalities: readonly string[];
}> = [
  {
    id: "porto",
    label: { pt: "Porto", en: "Porto" },
    municipalities: [
      "Porto",
      "Vila Nova de Gaia",
      "Matosinhos",
      "Valongo",
      "Gondomar",
      "Vila do Conde",
      "Amarante",
    ],
  },
  {
    id: "lisboa",
    label: { pt: "Lisboa", en: "Lisbon" },
    municipalities: ["Lisboa", "Oeiras", "Sintra", "Cascais", "Mafra", "Setúbal"],
  },
  {
    id: "algarve",
    label: { pt: "Algarve", en: "Algarve" },
    municipalities: [
      "Lagoa",
      "Albufeira",
      "Lagos",
      "Portimão",
      "Monchique",
      "Vila do Bispo",
      "Silves",
      "Loulé",
      "Faro",
      "Olhão",
      "Tavira",
      "Alcoutim",
      "Vila Real de Santo António",
    ],
  },
  {
    id: "alentejo",
    label: { pt: "Alentejo", en: "Alentejo" },
    municipalities: [
      "Évora",
      "Reguengos de Monsaraz",
      "Redondo",
      "Estremoz",
      "Elvas",
      "Portalegre",
      "Marvão",
      "Gavião",
      "Mora",
      "Beja",
      "Sines",
      "Grândola",
    ],
  },
];

export const CATEGORIES: ReadonlyArray<{ id: CategoryId; label: BilingualText }> = [
  { id: "gardens", label: { pt: "Jardins & Natureza", en: "Gardens & Nature" } },
  { id: "markets", label: { pt: "Feiras & Mercados", en: "Fairs & Markets" } },
  { id: "events", label: { pt: "Eventos & Festas", en: "Events & Festivals" } },
  { id: "tours", label: { pt: "Tours & Barcos", en: "Tours & Boats" } },
  { id: "gastronomy", label: { pt: "Gastronomia & Vinhos", en: "Food & Wine" } },
];

export const EXPLORER_CATEGORIES: ReadonlyArray<{
  id: PlaceCategoryId;
  label: BilingualText;
}> = [...CATEGORIES, ...RECURSO_CATEGORIES];

/**
 * Inventory categories that share one filter with an editorial category, so the filter bar
 * shows a single "Jardins & Natureza" and a single "Feiras & Mercados".
 */
const MERGED_FILTER_CATEGORY: Partial<Record<PlaceCategoryId, PlaceCategoryId>> = {
  jardins: "gardens",
  mercados_feiras: "markets",
};

/** The filter a category belongs to (itself, unless it is merged into another one). */
export function getFilterCategory(categoryId: PlaceCategoryId): PlaceCategoryId {
  return MERGED_FILTER_CATEGORY[categoryId] ?? categoryId;
}

/** Categories offered as filters: one entry per filter, without merged duplicates. */
export const FILTER_CATEGORIES: ReadonlyArray<{ id: PlaceCategoryId; label: BilingualText }> =
  EXPLORER_CATEGORIES.filter((category) => getFilterCategory(category.id) === category.id);

export const THEMES: ReadonlyArray<{ id: ThemeId; label: BilingualText; hint: BilingualText }> = [
  {
    id: "cultura",
    label: { pt: "Cultura", en: "Culture" },
    hint: { pt: "Museus, monumentos e património", en: "Museums, monuments and heritage" },
  },
  {
    id: "natureza",
    label: { pt: "Natureza", en: "Nature" },
    hint: { pt: "Jardins, trilhos e miradouros", en: "Gardens, trails and viewpoints" },
  },
  {
    id: "mercados",
    label: { pt: "Feiras & Mercados", en: "Fairs & Markets" },
    hint: { pt: "Feiras e mercados municipais", en: "Fairs and municipal markets" },
  },
  {
    id: "atividades",
    label: { pt: "Atividades Turísticas", en: "Tourist Activities" },
    hint: { pt: "Tours, barcos e provas", en: "Tours, boats and tastings" },
  },
  {
    id: "comercio",
    label: { pt: "Comércio Local", en: "Local Commerce" },
    hint: { pt: "Lojas, artesanato e restauração", en: "Shops, crafts and restaurants" },
  },
];

const CATEGORY_THEME: Record<PlaceCategoryId, ThemeId> = {
  museus: "cultura",
  events: "cultura",
  gardens: "natureza",
  jardins: "natureza",
  passadicos: "natureza",
  markets: "mercados",
  mercados_feiras: "mercados",
  tours: "atividades",
  gastronomy: "atividades",
  parques_tematicos: "atividades",
  zoos_aquarios: "atividades",
  parques_aquaticos: "atividades",
  quintas_pedagogicas: "atividades",
  praias: "natureza",
  parques_infantis: "natureza",
  monumentos: "cultura",
  miradouros: "natureza",
};

/** The thematic category a place is filed under: its own override, else its category's. */
export function getPlaceTheme(place: Pick<Place, "category" | "theme">): ThemeId {
  return place.theme ?? CATEGORY_THEME[place.category];
}

export function getThemeLabel(theme: ThemeId): BilingualText {
  return THEMES.find((item) => item.id === theme)?.label ?? { pt: theme, en: theme };
}

export const DIFFICULTY_LABELS: Record<DifficultyLevel, BilingualText> = {
  easy: { pt: "Fácil", en: "Easy" },
  moderate: { pt: "Moderado", en: "Moderate" },
  challenging: { pt: "Exigente", en: "Challenging" },
  unspecified: { pt: "Por confirmar", en: "To be confirmed" },
};

export function getDistrictLabel(districtId: PlaceDistrictId): BilingualText {
  const district = [...DISTRICTS, ...NATIONAL_DISTRICTS].find((d) => d.id === districtId);
  return district?.label ?? { pt: districtId, en: districtId };
}

export function getCategoryLabel(categoryId: PlaceCategoryId): BilingualText {
  const category = EXPLORER_CATEGORIES.find((c) => c.id === categoryId);
  return category?.label ?? { pt: categoryId, en: categoryId };
}

export function getDifficultyLabel(level: DifficultyLevel): BilingualText {
  return DIFFICULTY_LABELS[level];
}

export const PLACES: readonly Place[] = rawPlaces as unknown as readonly Place[];

export function getPlaceById(id: string): Place | undefined {
  return PLACES.find((place) => place.id === id);
}
