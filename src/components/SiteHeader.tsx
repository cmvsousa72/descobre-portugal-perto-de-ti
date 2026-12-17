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
  currentPath?: "/" | "/empresas" | "/locais" | "/experiencias";
}) {
  const { lang, setLang, t } = useLanguage();
  const visitor = useVisitor();
  const pt = lang === "pt";
  const visits = visitor.visited.length;
  const level = getVisitorLevel(visits);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6">
        <Link to="/" className="min-w-0 shrink transition-opacity hover:opacity-85" aria-label="Portugal365">
          <Logo />
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex h-9 items-center rounded-full border border-border bg-sand p-0.5"
          >
            {(["pt", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`h-8 cursor-pointer rounded-full px-2 text-xs font-semibold transition-colors sm:px-3 ${
                  lang === code
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          {currentPath === "/empresas" ? (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-full px-2.5 sm:px-4">
              <Link to="/">{t(UI_COPY.backToGuide)}</Link>
            </Button>
          ) : (
            <Button asChild variant="default" size="sm" className="h-9 gap-1.5 rounded-full px-2.5 sm:gap-2 sm:px-4">
              <Link to="/empresas">
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-xs font-semibold sm:text-sm">{t(UI_COPY.forBusinesses)}</span>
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
              {pt ? "Nível" : "Level"}: <strong className="text-foreground">{level.label[lang]}</strong> • {visits}{" "}
              {pt ? (visits === 1 ? "visita" : "visitas") : visits === 1 ? "visit" : "visits"}
            </span>
          </button>
          <nav aria-label={pt ? "Menu" : "Menu"} className="flex shrink-0 items-center gap-3 sm:gap-5">
            <Link to="/experiencias" className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:underline">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pt ? "Experiências" : "Experiences"}</span>
            </Link>
            <Link to="/sugerir" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{pt ? "Sugerir" : "Suggest"}</span>
              <span className="hidden sm:inline">{pt ? "Sugerir um Local" : "Suggest a Place"}</span>
            </Link>
            <Link to="/roteiro" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{pt ? "Roteiro" : "Itinerary"}</span>
              <span className="hidden sm:inline">{pt ? "O Meu Roteiro" : "My Itinerary"}</span> ({visitor.itinerary.length})
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
