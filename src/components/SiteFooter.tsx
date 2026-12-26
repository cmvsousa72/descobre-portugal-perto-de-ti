import { Link } from "@tanstack/react-router";
import { HelpCircle, Lightbulb, Mail, QrCode, TrendingUp } from "lucide-react";
import { DISTRICT_PAGES } from "@/lib/areas";
import { CONTACT_EMAIL } from "@/lib/contact";
import { UI_COPY, useLanguage } from "@/lib/i18n";

const HELP_TOPICS = [
  { tema: "cultura", pt: "O Projeto e a Nossa Cultura", en: "Project & Our Culture" },
  { tema: "qr", pt: "QR Grátis (Particulares e Espaços)", en: "Free QR (Individuals & Venues)" },
  { tema: "adesoes", pt: "Adesões Comerciais e Destaques", en: "Memberships & Highlights" },
  { tema: "afiliados", pt: "Programa de Afiliados", en: "Affiliate Program" },
  { tema: "visitantes", pt: "Guia para Visitantes", en: "Visitor Guide" },
  { tema: "privacidade", pt: "Curadoria e Privacidade", en: "Curation & Privacy" },
] as const;

export function SiteFooter() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";

  return (
    <footer className="border-t border-border bg-sand/70 py-8">
      <div className="mx-auto max-w-6xl space-y-6 px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
        <nav aria-label={pt ? "Distritos e regiões" : "Districts and regions"}>
          <p className="font-semibold text-foreground">
            {pt ? "O que visitar em cada distrito" : "What to visit in each district"}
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
            {pt ? "Temas & Perguntas Frequentes" : "Topics & Frequently Asked Questions"}
          </p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
            {HELP_TOPICS.map((item) => (
              <li key={item.tema}>
                <Link
                  to="/ajuda"
                  search={{ tema: item.tema }}
                  className="font-medium text-foreground/80 transition-colors hover:text-primary hover:underline"
                >
                  {pt ? item.pt : item.en}
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/ajuda"
                className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {pt ? "Ver Todas as Perguntas" : "See All Questions"}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            to="/sugerir"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/40 bg-card px-4 font-semibold text-primary transition-colors hover:bg-accent"
          >
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
            {pt ? "Sugerir um Local" : "Suggest a Place"}
          </Link>
          <Link
            to="/aderir"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-free/40 bg-card px-4 font-semibold text-free transition-colors hover:bg-free-soft"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {pt ? "Gerar QR GRÁTIS" : "Generate FREE QR"}
          </Link>
          <Link
            to="/afiliados"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 font-semibold text-foreground/85 transition-colors hover:bg-accent"
          >
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            {pt ? "Parcerias" : "Partnerships"}
          </Link>
        </div>

        <div className="space-y-1 pt-1">
          <p>{t(UI_COPY.footerTagline)}</p>
          <p>
            {pt ? "Contacto e suporte" : "Contact and support"}:{" "}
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
