import { useCmsContent } from "@/lib/cms-context";
import { cmsActionConfig, cmsText } from "@/lib/cms-home";
import { Link } from "@tanstack/react-router";
import { Building2, HelpCircle, Lightbulb, Mail, QrCode, TrendingUp } from "lucide-react";
import { DISTRICT_PAGES } from "@/lib/areas";
import { CONTACT_EMAIL } from "@/lib/contact";
import { UI_COPY, useLanguage } from "@/lib/i18n";

const HELP_TOPICS = [
  { key: "helpCulture", tema: "cultura", pt: "O Projeto e a Nossa Cultura", en: "Project & Our Culture" },
  { key: "helpMembership", tema: "adesoes", pt: "Adesões Comerciais e Destaques", en: "Memberships & Highlights" },
  { key: "helpAffiliates", tema: "afiliados", pt: "Programa de Afiliados", en: "Affiliate Program" },
  { key: "helpVisitors", tema: "visitantes", pt: "Guia para Visitantes", en: "Visitor Guide" },
  { key: "helpPrivacy", tema: "privacidade", pt: "Curadoria e Privacidade", en: "Curation & Privacy" },
  { key: "helpQr", tema: "qr", pt: "QR Grátis (Particulares e Espaços)", en: "Free QR (Individuals & Venues)" },
] as const;

export function SiteFooter() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const { site } = useCmsContent();
  const suggest = cmsActionConfig(site, "footerSuggest", lang, pt ? "Sugerir um Local" : "Suggest a Place", "/sugerir");
  const qr = cmsActionConfig(site, "footerQr", lang, pt ? "QR Grátis" : "Free QR", "/kit-qr");
  const municipalities = cmsActionConfig(site,"footerMunicipalities",lang,pt?"Municípios":"Municipalities","/municipios");
  const affiliates = cmsActionConfig(site, "footerAffiliates", lang, pt ? "Afiliados" : "Affiliates", "/afiliados");

  return (
    <footer className="border-t border-border bg-sand/70 py-8">
      <div className="mx-auto max-w-6xl space-y-6 px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
        <nav aria-label={pt ? "Distritos e regiões" : "Districts and regions"}>
          <p className="font-semibold text-foreground">
            {cmsText(site, "districts", lang, pt ? "O que visitar em cada distrito" : "What to visit in each district")}
          </p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1.5">
            {DISTRICT_PAGES.map((district) => (
              <li key={district.slug}>
                <Link
                  to="/distrito/$slug"
                  params={{ slug: district.slug }}
                  className="font-medium text-primary hover:underline"
                >
                  {district.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav
          aria-label={pt ? "Temas e perguntas frequentes" : "Topics and frequently asked questions"}
          className="border-t border-border/60 pt-5"
        >
          <p className="font-semibold text-foreground">
            {cmsText(site, "helpHeading", lang, pt ? "Temas & Perguntas Frequentes" : "Topics & Frequently Asked Questions")}
          </p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
            {HELP_TOPICS.map((item) => (
              <li key={item.tema}>
                <Link
                  to="/ajuda"
                  search={{ tema: item.tema }}
                  className="font-medium text-foreground/80 transition-colors hover:text-primary hover:underline"
                >
                  {cmsText(site, item.key, lang, pt ? item.pt : item.en)}
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/ajuda"
                className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {cmsText(site, "helpAll", lang, pt ? "Ver Todas as Perguntas" : "See All Questions")}
              </Link>
            </li>
          </ul>
        </nav>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {suggest.visible && <Link
            to={suggest.href}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/40 bg-card px-4 font-semibold text-primary transition-colors hover:bg-accent"
          >
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
            {suggest.label}
          </Link>}
          {qr.visible && <Link
            to={qr.href}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-free/50 bg-free-soft px-4 font-bold text-free transition-colors hover:bg-free/15"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {qr.label}
          </Link>}
          {affiliates.visible && <Link
            to={affiliates.href}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 font-semibold text-foreground/85 transition-colors hover:bg-accent"
          >
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            {affiliates.label}
          </Link>}
          {municipalities.visible && <Link to={municipalities.href} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 font-semibold text-foreground/85 transition-colors hover:bg-accent"><Building2 className="h-4 w-4" aria-hidden="true"/>{municipalities.label}</Link>}
        </div>

        <div className="space-y-1 pt-1">
          <p>{cmsText(site, "tagline", lang, t(UI_COPY.footerTagline))}</p>
          <p>
            {cmsText(site, "contact", lang, pt ? "Contacto e suporte" : "Contact and support")}:{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
