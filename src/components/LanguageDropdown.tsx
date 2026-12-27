import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useLanguage, type Language } from "@/lib/i18n";

const LANGUAGES: { code: Language; label: string; name: string }[] = [
  { code: "pt", label: "PT", name: "Português" },
  { code: "en", label: "EN", name: "English" },
  { code: "es", label: "ES", name: "Español" },
  { code: "fr", label: "FR", name: "Français" },
  { code: "de", label: "DE", name: "Deutsch" },
];

function FlagIcon({ code }: { code: Language }) {
  if (code === "pt") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 rounded-full shadow-xs" aria-hidden="true">
        <rect width="9" height="24" fill="#006600" />
        <rect x="9" width="15" height="24" fill="#FF0000" />
        <circle cx="9" cy="12" r="3.6" fill="#FFCC00" />
      </svg>
    );
  }
  if (code === "en") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 rounded-full shadow-xs" aria-hidden="true">
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#FFF" strokeWidth="4" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2" />
        <path d="M12 0V24M0 12H24" stroke="#FFF" strokeWidth="6" />
        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.5" />
      </svg>
    );
  }
  if (code === "es") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 rounded-full shadow-xs" aria-hidden="true">
        <rect width="24" height="6" fill="#AA151B" />
        <rect y="6" width="24" height="12" fill="#F1BF00" />
        <rect y="18" width="24" height="6" fill="#AA151B" />
      </svg>
    );
  }
  if (code === "fr") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 rounded-full shadow-xs" aria-hidden="true">
        <rect width="8" height="24" fill="#002395" />
        <rect x="8" width="8" height="24" fill="#FFFFFF" />
        <rect x="16" width="8" height="24" fill="#ED2939" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 rounded-full shadow-xs" aria-hidden="true">
      <rect width="24" height="8" fill="#000000" />
      <rect y="8" width="24" height="8" fill="#DD0000" />
      <rect y="16" width="24" height="8" fill="#FFCE00" />
    </svg>
  );
}
export function LanguageDropdown({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function selectLanguage(code: Language) {
    setLang(code);
    setOpen(false);
    const cookieVal = code === "pt" ? "" : `/pt/${code}`;
    document.cookie = `googtrans=${cookieVal}; path=/`;
    const combo = document.querySelector<HTMLSelectElement>(".goog-te-combo");
    if (combo) {
      combo.value = code;
      combo.dispatchEvent(new Event("change"));
    }
  }

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Selecionar idioma"
        className={`inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/85 font-semibold text-foreground shadow-2xs backdrop-blur-md transition hover:border-primary/40 hover:bg-sand ${
          compact ? "h-7 px-2 text-xs" : "h-9 px-3 text-xs sm:text-sm"
        }`}
      >
        <FlagIcon code={current.code} />
        <span>{current.label}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-40 origin-top-right rounded-2xl border border-border/80 bg-background/95 p-1.5 shadow-xl backdrop-blur-xl">
          {LANGUAGES.map((item) => {
            const active = item.code === current.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => selectLanguage(item.code)}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                  active ? "bg-primary/10 font-bold text-primary" : "text-foreground hover:bg-sand"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FlagIcon code={item.code} />
                  <span>{item.name}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Compass, Lightbulb, QrCode, Stamp, Store } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LanguageDropdown } from "@/components/LanguageDropdown";
import { Button } from "@/components/ui/button";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { useVisitor } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";

export function SiteHeader({
  currentPath = "/",
}: {
  currentPath?: "/" | "/empresas" | "/locais" | "/experiencias" | "/admin/curadoria" | "/kit-qr" | "/afiliados" | "/ajuda";
}) {
  const { t } = useLanguage();
  const visitor = useVisitor();
  const visits = visitor.visited.length;
  const level = getVisitorLevel(visits);
  const levelText = t(level.label);

  useEffect(() => {
    if (document.getElementById("google-translate-script")) return;
    (window as unknown as Record<string, unknown>)["googleTranslateElementInit"] = () => {
      const gt = (window as unknown as { google?: { translate?: { TranslateElement?: new (opts: Record<string, unknown>, id: string) => void } } }).google?.translate?.TranslateElement;
      if (gt) new gt({ pageLanguage: "pt", includedLanguages: "pt,en,es,fr,de", autoDisplay: false }, "google_translate_hidden");
    };
    const script = document.createElement("script");
    script.id = "google-translate-script";
    script.src = ["https", "://translate.google.", "com/translate_a/element.js?cb=googleTranslateElementInit"].join("");
    script.defer = true;
    document.body.appendChild(script);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div id="google_translate_hidden" className="hidden" />
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-6">
        <Link to="/" className="shrink-0 transition-opacity hover:opacity-85" aria-label="Portugal365">
          <Logo />
        </Link>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div className="hidden md:block">
            <LanguageDropdown />
          </div>

          <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 rounded-full border-free/50 bg-free-soft px-3 text-free hover:bg-free/15 sm:px-3.5">
            <Link to="/kit-qr">
              <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold sm:text-sm">QR Grátis</span>
            </Link>
          </Button>

          {currentPath === "/empresas" ? (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-full px-3 sm:px-4">
              <Link to="/">{t(UI_COPY.backToGuide)}</Link>
            </Button>
          ) : (
            <Button asChild variant="default" size="sm" className="h-9 gap-1.5 rounded-full px-3.5 sm:px-4">
              <Link to="/empresas">
                <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold sm:text-sm">Aderir</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="border-t border-border/60 bg-sand/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-1.5 text-xs sm:px-6">
          <div className="md:hidden">
            <LanguageDropdown compact />
          </div>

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

          <nav aria-label="Menu" className="order-2 flex shrink-0 items-center gap-3 sm:gap-5">
            <Link to="/experiencias" className="inline-flex items-center gap-1.5 font-semibold text-amber-800 hover:underline">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(UI_COPY.navExperiences)}</span>
            </Link>
            <Link to="/sugerir" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{t(UI_COPY.navSuggestShort)}</span>
              <span className="hidden sm:inline">{t(UI_COPY.navSuggestLong)}</span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

