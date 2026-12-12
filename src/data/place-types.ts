import type { BilingualText } from "@/lib/i18n";
import type { RecursoTuristicoRow } from "@/lib/recursos-turisticos";

export type DistrictId = "porto" | "lisboa" | "algarve" | "alentejo";
export type NationalDistrictId =
  | "aveiro"
  | "beja"
  | "braga"
  | "braganca"
  | "castelo_branco"
  | "coimbra"
  | "evora"
  | "faro"
  | "guarda"
  | "leiria"
  | "lisboa"
  | "portalegre"
  | "porto"
  | "santarem"
  | "setubal"
  | "viana_do_castelo"
  | "vila_real"
  | "viseu"
  | "madeira"
  | "acores";
export type PlaceDistrictId = DistrictId | NationalDistrictId;
export type PlaceType = "free" | "paid" | "unknown";
export type CategoryId = "gardens" | "markets" | "events" | "tours" | "gastronomy";
export type RecursoCategoryId =
  | "passadicos"
  | "museus"
  | "jardins"
  | "mercados_feiras"
  | "parques_tematicos"
  | "zoos_aquarios"
  | "parques_aquaticos"
  | "praias"
  | "parques_infantis"
  | "quintas_pedagogicas"
  | "monumentos"
  | "miradouros";
export type PlaceCategoryId = CategoryId | RecursoCategoryId;
export type DifficultyLevel = "easy" | "moderate" | "challenging" | "unspecified";
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type PlaceTag = "river-beach" | "viewpoint" | "market" | "covered-market";
export type QuickTag = "viewpoint" | "market";
/** The five thematic categories shown as filters on the home page. */
export type ThemeId = "cultura" | "natureza" | "mercados" | "atividades" | "comercio";

export interface Place {
  id: string;
  name: BilingualText;
  district: PlaceDistrictId;
  municipality: string;
  type: PlaceType;
  outdoors: boolean;
  category: PlaceCategoryId;
  priceFrom?: number;
  featured?: boolean;
  happeningSoon: boolean;
  openDays: readonly DayOfWeek[];
  tags: readonly PlaceTag[];
  schedule: BilingualText;
  description: BilingualText;
  address: BilingualText;
  distanceKm: number;
  duration: BilingualText;
  difficulty: DifficultyLevel;
  bestTime: BilingualText;
  freeParkingTip: BilingualText;
  petFriendly: boolean | null;
  familyFriendly: boolean | null;
  whatToBring: { pt: string[]; en: string[] };
  tips: { pt: string[]; en: string[] };
  lat: number;
  lng: number;
  image: string;
  whatsapp?: string;
  website?: string;
  inventory?: RecursoTuristicoRow;
  /** Explicit theme, when the category alone does not decide it. */
  theme?: ThemeId;
  /** Operator or local business (registered or editorial), as opposed to a public place. */
  partner?: boolean;
  /** Editorial suggestion of a local business that has not registered yet. */
  editorial?: boolean;
  /** Kind of monument or viewpoint (castelos, serra_montanha...), when the record states it. */
  subtype?: string;
  /** Kind of local business (restaurante, pastelaria, artesanato...), when known. */
  businessType?: string;
  /** Page the editorial information was taken from. */
  source?: string;
  /** Pushchair access and public toilets, only when the record states them. */
  strollerFriendly?: boolean | null;
  toilets?: boolean | null;
}