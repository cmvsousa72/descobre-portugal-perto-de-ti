import { useCmsContent } from "@/lib/cms-context";
import { cmsActionConfig, cmsText } from "@/lib/cms-home";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Mail } from "lucide-react";
import { DISTRICT_PAGES } from "@/lib/areas";
import { CONTACT_EMAIL } from "@/lib/contact";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { Logo } from "@/components/Logo";
import { DISCOVERY_CATEGORIES, discoveryHref } from "@/lib/home-discovery-design";

const HELP_TOPICS = [
  { key: "helpCulture", tema: "embaixadores", pt: "Embaixadores", en: "Ambassadors" },
  { key: "helpCulture", tema: "municipios", pt: "Municípios", en: "Municipalities" },
  { key: "helpCulture", tema: "cultura", pt: "O Projeto e a Nossa Cultura", en: "Project & Our Culture" },
  { key: "helpMembership", tema: "adesoes", pt: "Adesões Comerciais e Destaques", en: "Memberships & Highlights" },
  { key: "helpAffiliates", tema: "afiliados", pt: "Programa de Afiliados", en: "Affiliate Program" },
  { key: "helpVisitors", tema: "visitantes", pt: "Guia para Visitantes", en: "Visitor Guide" },
  { key: "helpPrivacy", tema: "privacidade", pt: "Curadoria e Privacidade", en: "Curation & Privacy" },
  { key: "helpQr", tema: "qr", pt: "QR Grátis (Particulares e Espaços)", en: "Free QR (Individuals & Venues)" },
] as const;

const footerLink = "text-[#f6f3eb] decoration-white/60 underline-offset-4 transition hover:underline focus-visible:underline";
const heading = "font-display text-lg font-bold text-white";

export function SiteFooter() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const { site } = useCmsContent();
  const suggest = cmsActionConfig(site, "footerSuggest", lang, pt ? "Sugerir um Local" : "Suggest a Place", "/sugerir");
  const qr = cmsActionConfig(site, "footerQr", lang, pt ? "QR Grátis" : "Free QR", "/kit-qr");
  const municipalities = cmsActionConfig(site, "footerMunicipalities", lang, pt ? "Municípios" : "Municipalities", "/municipios");
  const ambassadors=cmsActionConfig(site,"footerAmbassadors",lang,pt?"Embaixadores":"Ambassadors","/embaixadores");
  const commerce=cmsActionConfig(site,"footerCommerce",lang,pt?"Para empresas":"For businesses","/empresas");
  const affiliates = cmsActionConfig(site, "footerAffiliates", lang, pt ? "Afiliados" : "Affiliates", "/afiliados");

  return (
    <footer className="pt365-footer border-t border-white/10 bg-[#0b3023] text-[#eeeae0]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-7 lg:py-10">
        <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1.15fr_1.2fr] lg:gap-0">
          <div className="space-y-3 lg:pr-8">
            <Link to="/" aria-label="Portugal365" className="inline-flex"><Logo inverted /></Link>
            <p className="max-w-[230px] text-sm leading-6 text-[#eeeae0]">{cmsText(site, "tagline", lang, t(UI_COPY.footerTagline))}</p>
          </div>
          <nav aria-label={pt ? "Descobrir Portugal" : "Discover Portugal"} className="lg:border-l lg:border-white/20 lg:px-6">
            <h2 className={heading}>{pt ? "Descobrir Portugal" : "Discover Portugal"}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {DISCOVERY_CATEGORIES.map(category => <li key={category.id}><a href={discoveryHref(category.id)} className={footerLink}>{pt ? category.pt : category.en}</a></li>)}
              <li><a href={discoveryHref("comercio")} className={footerLink}>{pt ? "Comércio Local" : "Local Commerce"}</a></li>
            </ul>
          </nav>
          <nav aria-label={pt ? "Participar" : "Participate"} className="lg:border-l lg:border-white/20 lg:px-6">
            <h2 className={heading}>{pt ? "Participar" : "Participate"}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {qr.visible && <li><Link to={qr.href} className={footerLink}>{qr.label}</Link></li>}
              {ambassadors.visible&&<li><a href={ambassadors.href} className={footerLink}>{ambassadors.label}</a></li>}
              {affiliates.visible && <li><Link to={affiliates.href} className={footerLink}>{affiliates.label}</Link></li>}
              {commerce.visible&&<li><Link to={commerce.href} className={footerLink}>{commerce.label}</Link></li>}
              {municipalities.visible && <li><Link to={municipalities.href} className={footerLink}>{municipalities.label}</Link></li>}
              {suggest.visible && <li><Link to={suggest.href} className={footerLink}>{suggest.label}</Link></li>}
              <li><Link to="/experiencias" className={footerLink}>{pt ? "Experiências e atividades" : "Experiences & activities"}</Link></li>
            </ul>
          </nav>
          <nav aria-label={pt ? "Informações" : "Information"} className="lg:border-l lg:border-white/20 lg:pl-6">
            <h2 className={heading}>{pt ? "Informações" : "Information"}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/ajuda" search={{ tema: "cultura" }} className={footerLink}>{cmsText(site, "helpCulture", lang, pt ? "O Projeto e a Nossa Cultura" : "Project & Our Culture")}</Link></li>
              <li><Link to="/ajuda" search={{ tema: "visitantes" }} className={footerLink}>{cmsText(site, "helpVisitors", lang, pt ? "Guia para Visitantes" : "Visitor Guide")}</Link></li>
              <li><Link to="/ajuda" search={{ tema: "privacidade" }} className={footerLink}>{cmsText(site, "helpPrivacy", lang, pt ? "Curadoria e Privacidade" : "Curation & Privacy")}</Link></li>
              <li><Link to="/ajuda" className={footerLink}>{cmsText(site, "helpAll", lang, pt ? "Ver Todas as Perguntas" : "See All Questions")}</Link></li>
              <li className="pt-1"><span className="block text-xs text-[#d3dad4]">{cmsText(site, "contact", lang, pt ? "Contacto e suporte" : "Contact and support")}</span><a href={`mailto:${CONTACT_EMAIL}`} className={`mt-1 inline-flex items-center gap-2 break-all ${footerLink}`}><Mail className="h-4 w-4 shrink-0"/>{CONTACT_EMAIL}</a></li>
            </ul>
          </nav>
        </div>
        <div className="mt-7 space-y-1 border-t border-white/20 pt-3">
          <details>
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-white focus-visible:underline [&::-webkit-details-marker]:hidden">{cmsText(site, "districts", lang, pt ? "O que visitar em cada distrito" : "What to visit in each district")}<ChevronDown className="h-4 w-4"/></summary>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 pb-3 text-sm">{DISTRICT_PAGES.map(district => <li key={district.slug}><Link to="/distrito/$slug" params={{ slug: district.slug }} className={footerLink}>{district.name}</Link></li>)}</ul>
          </details>
          <details>
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-white focus-visible:underline [&::-webkit-details-marker]:hidden">{cmsText(site, "helpHeading", lang, pt ? "Temas & Perguntas Frequentes" : "Topics & Frequently Asked Questions")}<ChevronDown className="h-4 w-4"/></summary>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 pb-3 text-sm">{HELP_TOPICS.map(item => <li key={item.tema}><Link to="/ajuda" search={{ tema: item.tema }} className={footerLink}>{item.tema==="embaixadores"||item.tema==="municipios"?(pt?item.pt:item.en):cmsText(site, item.key, lang, pt ? item.pt : item.en)}</Link></li>)}</ul>
          </details>
        </div>
      </div>
    </footer>
  );
}
