import { Mail } from "lucide-react";
import { CONTACT_EMAIL } from "@/lib/contact";
import { UI_COPY, useLanguage } from "@/lib/i18n";

export function SiteFooter() {
  const { lang, t } = useLanguage();
  return (
    <footer className="border-t border-border bg-sand/70 py-6">
      <div className="mx-auto max-w-6xl space-y-2 px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
        <p>{t(UI_COPY.footerTagline)}</p>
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
