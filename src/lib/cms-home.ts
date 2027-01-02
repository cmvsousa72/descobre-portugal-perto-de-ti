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
export const CMS_TEXT_KEYS = ["back", "suggestShort", "districts", "helpHeading", "helpAll", "helpCulture", "helpMembership", "helpAffiliates", "helpVisitors", "helpPrivacy", "helpQr", "tagline", "contact"] as const;
export const CMS_ACTION_KEYS = ["headerQr", "headerJoin", "navExperiences", "navSuggest", "footerSuggest", "footerQr", "footerAffiliates", "footerAmbassadors", "footerCommerce", "footerMunicipalities"] as const;
export const CMS_LINKS = ["/", "/empresas", "/aderir", "/experiencias", "/sugerir", "/kit-qr", "/afiliados", "/embaixadores", "/ajuda", "/roteiro", "/municipios"] as const;
export type CmsTextKey = typeof CMS_TEXT_KEYS[number];
export type CmsActionKey = typeof CMS_ACTION_KEYS[number];
export type CmsLink = typeof CMS_LINKS[number];
const optionalTranslation = z.string().trim().max(120).optional();
const overrides = z.object({ pt: optionalTranslation, en: optionalTranslation, fr: optionalTranslation, es: optionalTranslation, de: optionalTranslation });
const buttonLabel = z.string().trim().max(32).optional();
const buttonOverrides = z.object({ pt: buttonLabel, en: buttonLabel, fr: buttonLabel, es: buttonLabel, de: buttonLabel });
const cmsAction = z.object({ label: buttonOverrides.optional(), href: z.enum(CMS_LINKS).optional(), hidden: z.boolean().optional() });
export const siteLayoutSchema = z.object({
  texts: z.partialRecord(z.enum(CMS_TEXT_KEYS), overrides).optional(),
  actions: z.partialRecord(z.enum(CMS_ACTION_KEYS), cmsAction).optional(),
});
export type SiteLayout = z.infer<typeof siteLayoutSchema>;
export const homeContentSchema = z.object({
  titulo: localized(180),
  subtitulo: localized(500),
  site: siteLayoutSchema.optional(),
});
export type HomeContent = z.infer<typeof homeContentSchema>;
export const DEFAULT_HOME_CONTENT: HomeContent = {
  titulo: { pt: "Descobre Portugal. Começa perto de ti.", en: "Discover Portugal. Start near you." },
  subtitulo: {
    pt: "Praias, aldeias, natureza, património e cultura.",
    en: "Beaches, villages, nature, heritage and culture.",
  },
};
export const CMS_LANGUAGES: readonly Language[] = ["pt", "en", "fr", "es", "de"];
export function parseHomeContent(value: unknown): HomeContent {
  const result = homeContentSchema.safeParse(value);
  if (result.success) return result.data;
  if (typeof value === "object" && value !== null) {
    const { site: _invalid, ...hero } = value as Record<string, unknown>;
    const safeHero = homeContentSchema.safeParse(hero);
    if (safeHero.success) return safeHero.data;
  }
  return DEFAULT_HOME_CONTENT;
}
export function localizeHomeText(value: HomeContent["titulo"], lang: Language): string {
  return value[lang] || (lang === "pt" ? value.pt : value.en) || value.pt;
}

/** Missing overrides leave existing copy, destinations and visibility unchanged. */
export function cmsText(site: SiteLayout | undefined, key: CmsTextKey, lang: Language, original: string): string {
  return site?.texts?.[key]?.[lang]?.trim() || original;
}
export function cmsActionConfig(site: SiteLayout | undefined, key: CmsActionKey, lang: Language, original: string, href: CmsLink) {
  const action = site?.actions?.[key];
  const label=action?.label?.[lang]?.trim();
  const legacyCombined=(key==="headerJoin" && /^(aderir|join)$/i.test(label??"") && (!action?.href || action.href==="/empresas" || action.href==="/aderir")) || (key==="footerAffiliates" && /embaixadores|ambassadors/i.test(label??"")) || (key==="footerCommerce" && /gastronom|food.*local businesses|comércio local|local commerce/i.test(label??""));
  return { label: !legacyCombined && label ? label : original, href: key==="footerAmbassadors" && action?.href==="/afiliados" ? "/embaixadores" : key==="footerAffiliates" && action?.href==="/embaixadores" ? "/afiliados" : action?.href ?? href, visible: !action?.hidden };
}
export function publicationFits(content: HomeContent): boolean {
  // Leave space for PostgreSQL JSONB formatting and UTF-8 accents.
  return new TextEncoder().encode(JSON.stringify(content)).length <= 11000;
}
