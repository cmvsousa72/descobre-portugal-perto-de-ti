import type { BilingualText } from "@/lib/i18n";

export type DistrictId = "porto" | "lisboa" | "algarve" | "alentejo";
export type PlaceType = "free" | "paid";
export type CategoryId = "gardens" | "markets" | "events" | "tours" | "gastronomy";
export type DifficultyLevel = "easy" | "moderate" | "challenging";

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

export const PORTUGAL_PHOTOS = {
  algarveCliffs:
    "https://images.unsplash.com/photo-1764077299247-bcf2cc7e4539?auto=format&fit=crop&w=900&q=80",
  atlanticBeach:
    "https://images.unsplash.com/photo-1508054850129-e74a603b18b9?auto=format&fit=crop&w=900&q=80",
  portoGarden:
    "https://images.unsplash.com/photo-1733596104045-acebdabccfbf?auto=format&fit=crop&w=900&q=80",
  portoRibeira:
    "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&w=900&q=80",
  douroBoat:
    "https://images.unsplash.com/photo-1678364496064-1dbdd08056b0?auto=format&fit=crop&w=900&q=80",
  wineCellar:
    "https://images.unsplash.com/photo-1714658588658-e0d5f4454f96?auto=format&fit=crop&w=900&q=80",
  fleaMarket:
    "https://images.unsplash.com/photo-1602426762942-6d43cf6ebd11?auto=format&fit=crop&w=900&q=80",
  lisbonView:
    "https://images.unsplash.com/photo-1640810223685-c90c84726df5?auto=format&fit=crop&w=900&q=80",
  lisbonSunset:
    "https://images.unsplash.com/photo-1590941761838-60179f0ed248?auto=format&fit=crop&w=900&q=80",
  alfamaStreet:
    "https://images.unsplash.com/photo-1773489425197-4ab5f8375058?auto=format&fit=crop&w=900&q=80",
  tejoBoat:
    "https://images.unsplash.com/photo-1603788911909-f04a959b297d?auto=format&fit=crop&w=900&q=80",
  cascaisCoast:
    "https://images.unsplash.com/photo-1576851932540-c6fe66d1e5e0?auto=format&fit=crop&w=900&q=80",
  sintraPalace:
    "https://images.unsplash.com/photo-1561405387-c791112f49e5?auto=format&fit=crop&w=900&q=80",
  greenPark:
    "https://images.unsplash.com/photo-1550324446-b1d3971d26af?auto=format&fit=crop&w=900&q=80",
  citrusMarket:
    "https://images.unsplash.com/photo-1629245476290-df54ace878fb?auto=format&fit=crop&w=900&q=80",
  plantsMarket:
    "https://images.unsplash.com/photo-1673530967119-c175760dc9db?auto=format&fit=crop&w=900&q=80",
} as const;