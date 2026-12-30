import { useCmsContent } from "@/lib/cms-context";
import { cmsActionConfig, cmsText } from "@/lib/cms-home";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Compass, Lightbulb, QrCode, Stamp, Store } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { useVisitor } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

export function SiteHeader({
  currentPath = "/",
}: {
  currentPath?: "/" | "/empresas" | "/locais" | "/experiencias" | "/admin/curadoria" | "/kit-qr" | "/afiliados" | "/ajuda";
}) {
  const { lang, setLang, t } = useLanguage();
  const { site } = useCmsContent();
  const qr = cmsActionConfig(site, "headerQr", lang, "QR Grátis", "/kit-qr");
  const join = cmsActionConfig(site, "headerJoin", lang, "Aderir", "/empresas");
  const experiences = cmsActionConfig(site, "navExperiences", lang, t(UI_COPY.navExperiences), "/experiencias");
  const suggest = cmsActionConfig(site, "navSuggest", lang, t(UI_COPY.navSuggestLong), "/sugerir");
  const visitor = useVisitor();
  const visits = visitor.visited.length;
  const level = getVisitorLevel(visits);
  const levelText = t(level.label);

  useEffect(() => {
    if (lang !== "pt") {
      setLang("pt");
    }
  }, [lang, setLang]);

  useEffect(() => {
    const wrapper = document.querySelector(".gtranslate_wrapper");
    if (!wrapper || wrapper.children.length > 0) return;

    (window as unknown as Record<string, unknown>)["gtranslateSettings"] = {
      default_language: "pt",
      native_language_names: true,
      languages: ["pt", "en", "fr", "es", "de"],
      wrapper_selector: ".gtranslate_wrapper",
      flag_size: 18,
      flag_style: "2d",
      switcher_horizontal_position: "inline",
    };

    const existing = document.getElementById("gtranslate-script");
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = "gtranslate-script";
    script.src = ["https", "://cdn.", "gtranslate.", "net/widgets/latest/fc.js"].join("");
    script.defer = true;
    document.body.appendChild(script);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
        <Link to="/" className="shrink-0 transition-opacity hover:opacity-85" aria-label="Portugal365">
          <Logo />
        </Link>

        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          {qr.visible && <Button asChild variant="outline" size="sm" className="h-9 min-w-0 gap-1.5 rounded-full border-free/50 bg-free-soft px-3 text-free hover:bg-free/15 sm:px-3.5">
            <Link to={qr.href} title={qr.label}>
              <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate text-xs font-bold sm:text-sm">{qr.label}</span>
            </Link>
          </Button>}

          {currentPath === "/empresas" ? (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-full px-3 sm:px-4">
              <Link to="/">{cmsText(site, "back", lang, t(UI_COPY.backToGuide))}</Link>
            </Button>
           ) : join.visible ? (
            <Button asChild variant="default" size="sm" className="h-9 min-w-0 gap-1.5 rounded-full px-3.5 sm:px-4">
              <Link to={join.href} title={join.label}>
                <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate text-xs font-semibold sm:text-sm">{join.label}</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="border-t border-border/60 bg-sand/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-1.5 text-xs sm:px-6">
          <div
            aria-label="Idioma / Language"
            className="gtranslate_wrapper notranslate flex min-h-7 shrink-0 items-center gap-1.5 text-[0px] [&>a]:inline-flex [&>a]:shrink-0 [&>a]:items-center [&_img]:h-4 [&_img]:w-4 sm:[&_img]:h-5 sm:[&_img]:w-5"
          />

          <button
            type="button"
            onClick={() => visitor.setPanel("passport")}
            className="order-3 inline-flex w-full cursor-pointer items-center gap-1.5 border-t border-border/40 pt-1 font-medium text-muted-foreground hover:text-primary md:order-1 md:w-auto md:border-0 md:pt-0"
          >
            <Stamp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t(UI_COPY.navLevel)}: <strong className="text-foreground">{levelText}</strong> • {visits}{" "}
              {visits === 1 ? t(UI_COPY.navVisitSingular) : t(UI_COPY.navVisitPlural)}
            </span>
          </button>

          <nav aria-label="Menu" className="order-2 flex min-w-0 flex-wrap items-center gap-3 sm:gap-5">
            {experiences.visible && <Link to={experiences.href} className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:underline">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{experiences.label}</span>
            </Link>}
            {suggest.visible && <Link to={suggest.href} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{cmsText(site, "suggestShort", lang, site?.actions?.navSuggest?.label?.[lang] || t(UI_COPY.navSuggestShort))}</span>
              <span className="hidden sm:inline">{suggest.label}</span>
            </Link>}
          </nav>
        </div>
      </div>
    </header>
  );
}
