import { Link } from "@tanstack/react-router";
import { Briefcase, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UI_COPY, useLanguage } from "@/lib/i18n";

export function SiteHeader({
  currentPath = "/",
}: {
  currentPath?: "/" | "/empresas" | "/locais";
}) {
  const { lang, setLang, t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6">
        <Link
          to="/"
          className="flex min-w-0 shrink items-center gap-1.5 text-foreground transition-opacity hover:opacity-85 sm:gap-2"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:h-9 sm:w-9">
            <Compass className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="truncate font-display text-base font-bold tracking-tight sm:text-xl">
            Portugal<span className="text-primary">365</span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex h-9 items-center rounded-full border border-border bg-sand p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang("pt")}
              aria-pressed={lang === "pt"}
              className={`h-8 rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer sm:px-3 ${
                lang === "pt"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`h-8 rounded-full px-2 text-xs font-semibold transition-colors cursor-pointer sm:px-3 ${
                lang === "en"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              EN
            </button>
          </div>

          {currentPath === "/empresas" ? (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-full px-2.5 sm:px-4">
              <Link to="/">{t(UI_COPY.backToGuide)}</Link>
            </Button>
          ) : (
            <Button
              asChild
              variant="default"
              size="sm"
              className="h-9 gap-1.5 rounded-full px-2.5 sm:gap-2 sm:px-4"
            >
              <Link to="/empresas">
                <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-xs font-semibold sm:text-sm">{t(UI_COPY.forBusinesses)}</span>
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
