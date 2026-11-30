import type { BilingualText } from "@/lib/i18n";
import { ALENTEJO_PLACES } from "@/data/places-alentejo";
import { ALGARVE_PLACES } from "@/data/places-algarve";
import { LISBOA_PLACES } from "@/data/places-lisboa";
import { PORTO_PLACES } from "@/data/places-porto";
import type { CategoryId, DifficultyLevel, DistrictId, Place } from "@/data/place-types";

export type {
  CategoryId,
  DifficultyLevel,
  DistrictId,
  Place,
  PlaceType,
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

export const DIFFICULTY_LABELS: Record<DifficultyLevel, BilingualText> = {
  easy: { pt: "Fácil", en: "Easy" },
  moderate: { pt: "Moderado", en: "Moderate" },
  challenging: { pt: "Exigente", en: "Challenging" },
};

export function getDistrictLabel(districtId: DistrictId): BilingualText {
  return DISTRICTS.find((d) => d.id === districtId)?.label ?? { pt: districtId, en: districtId };
}

export function getCategoryLabel(categoryId: CategoryId): BilingualText {
  return CATEGORIES.find((c) => c.id === categoryId)?.label ?? { pt: categoryId, en: categoryId };
}

export function getDifficultyLabel(level: DifficultyLevel): BilingualText {
  return DIFFICULTY_LABELS[level];
}

export const PLACES: readonly Place[] = [
  ...ALGARVE_PLACES,
  ...PORTO_PLACES,
  ...LISBOA_PLACES,
  ...ALENTEJO_PLACES,
];
