import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Briefcase, Compass, Lightbulb, Route as RouteIcon, Stamp } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { useVisitor } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

export function SiteHeader({
  currentPath = "/",
}: {
  currentPath?: "/" | "/empresas" | "/locais" | "/experiencias" | "/admin/curadoria";
}) {
  const { lang, setLang, t } = useLanguage();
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

    (window as unknown as Record<string, unknown>).gtranslateSettings = {
      default_language: "pt",
      native_language_names: true,
      languages: ["pt", "en", "fr", "es", "de"],
      wrapper_selector: ".gtranslate_wrapper",
      flag_size: 20,
      flag_style: "2d",
    };

    const existing = document.getElementById("gtranslate-script");
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.id = "gtranslate-script";
    script.src = ["https://cdn", "gtranslate", "net/widgets/latest/flags.js"].join(".");
    script.defer = true;
    document.body.appendChild(script);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6">
        <Link to="/" className="min-w-0 shrink transition-opacity hover:opacity-85" aria-label="Portugal365">
          <Logo />
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div
            aria-label="Language switcher"
            className="gtranslate_wrapper flex min-h-9 min-w-[145px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-sand px-2.5 [&>a]:inline-flex [&>a]:shrink-0 [&>a]:items-center [&_img]:h-5 [&_img]:w-5"
          />
          {currentPath === "/empresas" ? (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-full px-2.5 sm:px-4">
              <Link to="/">{t(UI_COPY.backToGuide)}</Link>
            </Button>
          ) : (
            <Button asChild variant="default" size="sm" className="h-9 gap-1.5 rounded-full px-2.5 sm:gap-2 sm:px-4">
              <Link to="/empresas">
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden text-xs font-semibold md:inline sm:text-sm">{t(UI_COPY.forBusinesses)}</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="border-t border-border/60 bg-sand/60">
        <div className="mx-auto flex h-9 max-w-6xl items-center justify-between gap-3 px-3 text-xs sm:px-6">
          <button
            type="button"
            onClick={() => visitor.setPanel("passport")}
            className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 font-medium text-muted-foreground hover:text-primary"
          >
            <Stamp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t(UI_COPY.navLevel)}: <strong className="text-foreground">{levelText}</strong> • {visits}{" "}
              {visits === 1 ? t(UI_COPY.navVisitSingular) : t(UI_COPY.navVisitPlural)}
            </span>
          </button>
          <nav aria-label="Menu" className="flex shrink-0 items-center gap-3 sm:gap-5">
            <Link to="/experiencias" className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:underline">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(UI_COPY.navExperiences)}</span>
            </Link>
            <Link to="/sugerir" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{t(UI_COPY.navSuggestShort)}</span>
              <span className="hidden sm:inline">{t(UI_COPY.navSuggestLong)}</span>
            </Link>
            <Link to="/roteiro" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{t(UI_COPY.navItineraryShort)}</span>
              <span className="hidden sm:inline">{t(UI_COPY.navItineraryLong)}</span> ({visitor.itinerary.length})
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
