import { useCmsContent } from "@/lib/cms-context";
import { cmsActionConfig, cmsText } from "@/lib/cms-home";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Compass, QrCode, Stamp } from "lucide-react";
import { Logo } from "@/components/Logo";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { useVisitor } from "@/lib/visitor";
import { getVisitorLevel } from "@/lib/visitor-level";
import { DISCOVERY_CATEGORIES, discoveryHref } from "@/lib/home-discovery-design";

const navClass = "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-sand hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:px-3";

export function SiteHeader({ currentPath = "/" }: {
  currentPath?: "/" | "/empresas" | "/locais" | "/experiencias" | "/admin/curadoria" | "/kit-qr" | "/afiliados" | "/embaixadores" | "/ajuda";
}) {
  const { lang, setLang, t } = useLanguage();
  const pt = lang === "pt";
  const { site } = useCmsContent();
  const qr = cmsActionConfig(site, "headerQr", lang, pt ? "QR Grátis" : "Free QR", "/kit-qr");
  const join = cmsActionConfig(site, "headerJoin", lang, pt ? "Para empresas" : "For businesses", "/empresas");
  const experiences = cmsActionConfig(site, "navExperiences", lang, t(UI_COPY.navExperiences), "/experiencias");
  const suggest = cmsActionConfig(site, "navSuggest", lang, t(UI_COPY.navSuggestLong), "/sugerir");
  const visitor = useVisitor();
  const visits = visitor.visited.length;
  const levelText = t(getVisitorLevel(visits).label);

  // The existing PT-first GTranslate integration remains responsible for complete-page translation.
  useEffect(() => { if (lang !== "pt") setLang("pt"); }, [lang, setLang]);
  useEffect(() => {
    const wrapper = document.querySelector(".gtranslate_wrapper");
    if (!wrapper || wrapper.children.length > 0) return;
    (window as unknown as Record<string, unknown>)["gtranslateSettings"] = {
      default_language: "pt", native_language_names: true, languages: ["pt", "en", "fr", "es", "de"],
      wrapper_selector: ".gtranslate_wrapper", flag_size: 18, flag_style: "2d", switcher_horizontal_position: "inline",
    };
    document.getElementById("gtranslate-script")?.remove();
    const script = document.createElement("script");
    script.id = "gtranslate-script";
    script.src = ["https", "://cdn.", "gtranslate.", "net/widgets/latest/fc.js"].join("");
    script.defer = true;
    document.body.appendChild(script);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/98 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 px-4 sm:px-7 lg:h-[68px] lg:flex-nowrap lg:gap-6">
        <Link to="/" className="flex h-14 shrink-0 items-center transition-opacity hover:opacity-85 lg:h-auto" aria-label="Portugal365">
          <Logo />
        </Link>
        <nav aria-label={pt ? "Menu principal" : "Main navigation"} className="order-3 flex w-full flex-wrap items-center justify-between gap-x-1 border-t border-border/70 pb-1 pt-1 lg:order-0 lg:w-auto lg:flex-1 lg:justify-start lg:gap-x-1 lg:border-l lg:border-t-0 lg:py-0 lg:pl-5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={navClass}>
                <span>{pt ? "Descobrir" : "Discover"}</span><ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 rounded-xl p-1.5">
              <DropdownMenuItem asChild><Link to="/"><Compass className="h-4 w-4"/>{pt ? "Descobrir Portugal" : "Discover Portugal"}</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              {DISCOVERY_CATEGORIES.map((category) => <DropdownMenuItem key={category.id} asChild><a href={discoveryHref(category.id)}>{pt ? category.pt : category.en}</a></DropdownMenuItem>)}
              <DropdownMenuItem asChild><a href={discoveryHref("comercio")}>{pt ? "Comércio Local" : "Local Commerce"}</a></DropdownMenuItem>
              <DropdownMenuSeparator />
              {experiences.visible && <DropdownMenuItem asChild><Link to={experiences.href}>{experiences.label}</Link></DropdownMenuItem>}
              {suggest.visible && <DropdownMenuItem asChild><Link to={suggest.href}><span className="sm:hidden">{cmsText(site, "suggestShort", lang, site?.actions?.navSuggest?.label?.[lang] || t(UI_COPY.navSuggestShort))}</span><span className="hidden sm:inline">{suggest.label}</span></Link></DropdownMenuItem>}
              {currentPath === "/empresas" ? <DropdownMenuItem asChild><Link to="/">{cmsText(site, "back", lang, t(UI_COPY.backToGuide))}</Link></DropdownMenuItem> : join.visible && <DropdownMenuItem asChild><Link to={join.href}>{join.label}</Link></DropdownMenuItem>}
              <DropdownMenuItem asChild><a href="/embaixadores">{pt ? "Embaixadores" : "Ambassadors"}</a></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/afiliados">{pt ? "Afiliados" : "Affiliates"}</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/municipios">{pt ? "Municípios" : "Municipalities"}</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <a href={discoveryHref()} className={navClass}>{pt ? "Grátis" : "Free"}</a>
          <Link to="/roteiro" className={navClass}>{pt ? "O Meu Roteiro" : "My Itinerary"}</Link>
          <button type="button" className={navClass} onClick={() => visitor.setPanel("passport")} title={`${levelText} • ${visits} ${visits === 1 ? t(UI_COPY.navVisitSingular) : t(UI_COPY.navVisitPlural)}`}>
            <span>{pt ? "Passaporte" : "Passport"}</span>{visits > 0 ? <span className="rounded-full bg-free-soft px-1.5 py-0.5 text-[10px] text-free">{visits}</span> : <Stamp className="hidden h-4 w-4 lg:block" aria-hidden="true"/>}
          </button>
          {qr.visible && <Link to={qr.href} className={`${navClass} text-primary`}><QrCode className="hidden h-4 w-4 lg:block" aria-hidden="true"/>{qr.label}</Link>}
        </nav>
        <details className="relative shrink-0">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden" aria-label="Selecionar idioma / Select language">
            <span className="notranslate">PT</span><ChevronDown className="h-3.5 w-3.5" aria-hidden="true"/>
          </summary>
          <div className="absolute right-0 z-50 mt-1 min-w-40 rounded-xl border bg-card p-3 shadow-lg">
            <div aria-label="Idioma / Language" className="gtranslate_wrapper notranslate flex min-h-7 flex-wrap items-center gap-2 text-[0px] [&>a]:inline-flex [&>a]:items-center [&_img]:h-5 [&_img]:w-5"/>
          </div>
        </details>
      </div>
    </header>
  );
}
