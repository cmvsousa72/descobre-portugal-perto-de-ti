import type { BilingualText } from "@/lib/i18n";

export type DistrictId = "porto" | "lisboa" | "algarve" | "alentejo";
export type PlaceType = "free" | "paid";
export type CategoryId = "gardens" | "markets" | "events" | "tours" | "gastronomy";
export type DifficultyLevel = "easy" | "moderate" | "challenging";
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type PlaceTag = "river-beach" | "viewpoint" | "market" | "covered-market";
export type QuickTag = "river-beach" | "viewpoint" | "market";

export interface Place {
  id: string;
  name: BilingualText;
  district: DistrictId;
  municipality: string;
  type: PlaceType;
  outdoors: boolean;
  category: CategoryId;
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
  petFriendly: boolean;
  familyFriendly: boolean;
  whatToBring: { pt: string[]; en: string[] };
  tips: { pt: string[]; en: string[] };
  lat: number;
  lng: number;
  image: string;
  whatsapp?: string;
  website?: string;
}