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

  const current = LANGUAGES.find((l) => l.code === lang) ?? { code: "pt" as const, label: "PT", name: "Português" };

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
