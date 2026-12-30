import type { Language } from "@/lib/i18n";
import { z } from "zod";

export const CMS_HOME_KEY = "home_hero";
const localized = (max: number) => z.object({
  pt: z.string().trim().min(1).max(max),
  en: z.string().trim().min(1).max(max),
  fr: z.string().trim().max(max).optional(),
  es: z.string().trim().max(max).optional(),
  de: z.string().trim().max(max).optional(),
});
export const homeContentSchema = z.object({
  titulo: localized(180),
  subtitulo: localized(500),
});
export type HomeContent = z.infer<typeof homeContentSchema>;
export const DEFAULT_HOME_CONTENT: HomeContent = {
  titulo: { pt: "O melhor de Portugal ao teu redor.", en: "The best of Portugal around you." },
  subtitulo: {
    pt: "Tesouros grátis, trilhos, cultura e operadores locais perto de ti.",
    en: "Free treasures, trails, culture and local operators near you.",
  },
};
export const CMS_LANGUAGES: readonly Language[] = ["pt", "en", "fr", "es", "de"];
export function parseHomeContent(value: unknown): HomeContent {
  const result = homeContentSchema.safeParse(value);
  return result.success ? result.data : DEFAULT_HOME_CONTENT;
}
export function localizeHomeText(value: HomeContent["titulo"], lang: Language): string {
  return value[lang] || (lang === "pt" ? value.pt : value.en) || value.pt;
}
