import { Link } from "@tanstack/react-router";
import { Lightbulb, Mail } from "lucide-react";
import { DISTRICT_PAGES } from "@/lib/areas";
import { CONTACT_EMAIL } from "@/lib/contact";
import { UI_COPY, useLanguage } from "@/lib/i18n";

export function SiteFooter() {
  const { lang, t } = useLanguage();
  return (
    <footer className="border-t border-border bg-sand/70 py-6">
      <div className="mx-auto max-w-6xl space-y-2 px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
        <nav aria-label={lang === "pt" ? "Distritos e regiões" : "Districts and regions"}>
          <p className="font-semibold text-foreground">{lang === "pt" ? "O que visitar em cada distrito" : "What to visit in each district"}</p>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1.5">
            {DISTRICT_PAGES.map((district) => (
              <li key={district.slug}>
                <Link to="/distrito/$slug" params={{ slug: district.slug }} className="font-medium text-primary hover:underline">
                  {district.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="pt-2">
          <Link
            to="/sugerir"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/40 bg-card px-4 font-semibold text-primary transition-colors hover:bg-accent"
          >
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
            {lang === "pt" ? "Sugerir um Local" : "Suggest a Place"}
          </Link>
        </p>
        <p className="pt-1">{t(UI_COPY.footerTagline)}</p>
        <p>
          {lang === "pt" ? "Contacto e suporte" : "Contact and support"}:{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </footer>
  );
}
