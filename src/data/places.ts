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
    label: { pt: "Porto", en: "Porto", fr: "Porto", es: "Oporto", de: "Porto" },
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
    label: { pt: "Lisboa", en: "Lisbon", fr: "Lisbonne", es: "Lisboa", de: "Lissabon" },
    municipalities: ["Lisboa", "Oeiras", "Sintra", "Cascais", "Mafra", "Setúbal"],
  },
  {
    id: "algarve",
    label: { pt: "Algarve", en: "Algarve", fr: "Algarve", es: "Algarve", de: "Algarve" },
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
    label: { pt: "Alentejo", en: "Alentejo", fr: "Alentejo", es: "Alentejo", de: "Alentejo" },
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
  { id: "gardens", label: { pt: "Jardins & Natureza", en: "Gardens & Nature", fr: "Jardins & Nature", es: "Jardines y Naturaleza", de: "Gärten & Natur" } },
  { id: "markets", label: { pt: "Feiras & Mercados", en: "Fairs & Markets", fr: "Foires & Marchés", es: "Ferias y Mercados", de: "Messen & Märkte" } },
  { id: "events", label: { pt: "Eventos & Festas", en: "Events & Festivals", fr: "Événements & Fêtes", es: "Eventos y Fiestas", de: "Events & Feste" } },
  { id: "tours", label: { pt: "Tours & Barcos", en: "Tours & Boats", fr: "Visites & Bateaux", es: "Tours y Barcos", de: "Touren & Boote" } },
  { id: "gastronomy", label: { pt: "Gastronomia & Vinhos", en: "Food & Wine", fr: "Gastronomie & Vins", es: "Gastronomía y Vinos", de: "Gastronomie & Weine" } },
];

export const EXPLORER_CATEGORIES: ReadonlyArray<{
  id: PlaceCategoryId;
  label: BilingualText;
}> = [...CATEGORIES, ...RECURSO_CATEGORIES];

const MERGED_FILTER_CATEGORY: Partial<Record<PlaceCategoryId, PlaceCategoryId>> = {
  jardins: "gardens",
  mercados_feiras: "markets",
};

export function getFilterCategory(categoryId: PlaceCategoryId): PlaceCategoryId {
  return MERGED_FILTER_CATEGORY[categoryId] ?? categoryId;
}

export const FILTER_CATEGORIES: ReadonlyArray<{ id: PlaceCategoryId; label: BilingualText }> =
  EXPLORER_CATEGORIES.filter((category) => getFilterCategory(category.id) === category.id);
export const THEMES: ReadonlyArray<{ id: ThemeId; label: BilingualText; hint: BilingualText }> = [
  {
    id: "cultura",
    label: { pt: "Cultura", en: "Culture", fr: "Culture", es: "Cultura", de: "Kultur" },
    hint: {
      pt: "Museus, monumentos e património",
      en: "Museums, monuments and heritage",
      fr: "Musées, monuments et patrimoine",
      es: "Museos, monumentos y patrimonio",
      de: "Museen, Denkmäler und Kulturerbe",
    },
  },
  {
    id: "natureza",
    label: { pt: "Natureza", en: "Nature", fr: "Nature", es: "Naturaleza", de: "Natur" },
    hint: {
      pt: "Jardins, trilhos e miradouros",
      en: "Gardens, trails and viewpoints",
      fr: "Jardins, sentiers et belvédères",
      es: "Jardines, senderos y miradores",
      de: "Gärten, Wanderwege und Aussichtspunkte",
    },
  },
  {
    id: "mercados",
    label: { pt: "Feiras & Mercados", en: "Fairs & Markets", fr: "Foires & Marchés", es: "Ferias y Mercados", de: "Messen & Märkte" },
    hint: {
      pt: "Feiras e mercados municipais",
      en: "Fairs and municipal markets",
      fr: "Foires et marchés municipaux",
      es: "Ferias y mercados municipales",
      de: "Messen und Wochenmärkte",
    },
  },
  {
    id: "atividades",
    label: { pt: "Atividades Turísticas", en: "Tourist Activities", fr: "Activités Touristiques", es: "Actividades Turísticas", de: "Touristische Aktivitäten" },
    hint: {
      pt: "Tours, barcos e provas",
      en: "Tours, boats and tastings",
      fr: "Visites, bateaux et dégustations",
      es: "Tours, barcos y catas",
      de: "Touren, Boote und Verkostungen",
    },
  },
  {
    id: "comercio",
    label: {
      pt: "Gastronomia & Comércio Local",
      en: "Gastronomy & Local Commerce",
      fr: "Gastronomie & Commerce Local",
      es: "Gastronomía y Comercio Local",
      de: "Gastronomie & Lokaler Handel",
    },
    hint: {
      pt: "Restaurantes, cafés, lojas e artesanato",
      en: "Restaurants, cafes, shops and crafts",
      fr: "Restaurants, cafés, boutiques et artisanat",
      es: "Restaurantes, cafés, tiendas y artesanía",
      de: "Restaurants, Cafés, Geschäfte und Handwerk",
    },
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

export function getPlaceTheme(place: Pick<Place, "category" | "theme">): ThemeId {
  return place.theme ?? CATEGORY_THEME[place.category];
}

export function getThemeLabel(theme: ThemeId): BilingualText {
  return THEMES.find((item) => item.id === theme)?.label ?? { pt: theme, en: theme, fr: theme, es: theme, de: theme };
}

export const DIFFICULTY_LABELS: Record<DifficultyLevel, BilingualText> = {
  easy: { pt: "Fácil", en: "Easy", fr: "Facile", es: "Fácil", de: "Leicht" },
  moderate: { pt: "Moderado", en: "Moderate", fr: "Modéré", es: "Moderado", de: "Mittel" },
  challenging: { pt: "Exigente", en: "Challenging", fr: "Exigeant", es: "Exigente", de: "Anspruchsvoll" },
  unspecified: { pt: "Por confirmar", en: "To be confirmed", fr: "À confirmer", es: "Por confirmar", de: "Noch zu bestätigen" },
};

export function getDistrictLabel(districtId: PlaceDistrictId): BilingualText {
  const district = [...DISTRICTS, ...NATIONAL_DISTRICTS].find((d) => d.id === districtId);
  return district?.label ?? { pt: districtId, en: districtId, fr: districtId, es: districtId, de: districtId };
}

export function getCategoryLabel(categoryId: PlaceCategoryId): BilingualText {
  const category = EXPLORER_CATEGORIES.find((c) => c.id === categoryId);
  return category?.label ?? { pt: categoryId, en: categoryId, fr: categoryId, es: categoryId, de: categoryId };
}

export function getDifficultyLabel(level: DifficultyLevel): BilingualText {
  return DIFFICULTY_LABELS[level];
}

export const PLACES: readonly Place[] = rawPlaces as unknown as readonly Place[];

export function getPlaceById(id: string): Place | undefined {
  return PLACES.find((place) => place.id === id);
}
