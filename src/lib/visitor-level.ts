import type { BilingualText } from "@/lib/i18n";

export interface VisitorLevel {
  id: "explorador" | "curioso" | "viajante" | "descobridor" | "embaixador";
  label: BilingualText;
  /** Visits needed for the next level, or null at the top. */
  nextAt: number | null;
}

/** Passport level from the number of places marked "Estive Aqui". */
export function getVisitorLevel(visits: number): VisitorLevel {
  if (visits >= 30) {
    return { id: "embaixador", label: { pt: "Embaixador de Portugal", en: "Ambassador of Portugal" }, nextAt: null };
  }
  if (visits >= 15) {
    return { id: "descobridor", label: { pt: "Descobridor Local", en: "Local Discoverer" }, nextAt: 30 };
  }
  if (visits >= 5) {
    return { id: "viajante", label: { pt: "Viajante Portugal365", en: "Portugal365 Traveller" }, nextAt: 15 };
  }
  if (visits >= 1) {
    return { id: "curioso", label: { pt: "Explorador Curioso", en: "Curious Explorer" }, nextAt: 5 };
  }
  return { id: "explorador", label: { pt: "Explorador", en: "Explorer" }, nextAt: 1 };
}

export const RECOMMENDATION_SEALS = [
  { id: "vista", emoji: "📸", label: { pt: "Vista Incrível", en: "Amazing View" } },
  { id: "familias", emoji: "👨‍👩‍👧‍👦", label: { pt: "Ótimo para Famílias", en: "Great for Families" } },
  { id: "joia", emoji: "💎", label: { pt: "Joia Escondida", en: "Hidden Gem" } },
] as const;

export type SealId = (typeof RECOMMENDATION_SEALS)[number]["id"];

export function isSealId(value: unknown): value is SealId {
  return RECOMMENDATION_SEALS.some((seal) => seal.id === value);
}
