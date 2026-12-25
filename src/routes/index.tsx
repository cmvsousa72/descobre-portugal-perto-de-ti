import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  LayoutGrid,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import heroPortugal from "@/assets/hero-portugal.jpg";
import { GygWidget } from "@/components/GygWidget";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SuggestPlaceDialog } from "@/components/SuggestPlaceDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { THEMES, type Place, type ThemeId } from "@/data/places";
import { getMapFrameForDistrict, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { NationalDistrictId } from "@/data/place-types";
import { useHomeFeed } from "@/hooks/use-home-feed";
import {
  EMPTY_HOME_START,
  getHomeStart,
  getParishesForArea,
  type HomeStart,
} from "@/lib/home-feed.functions";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { NEARBY_RADIUS_KM, distanceKm, getLocalSlug, type Coordinates } from "@/lib/place-meta";
import {
  DEFAULT_FILTERS,
  getMunicipalitiesForDistrict,
  type IntentFilter,
  type PlaceFilterState,
} from "@/lib/places-filter";
import { useNow } from "@/lib/visitor";

const InteractiveMap = lazy(() => import("@/components/InteractiveMap"));

const HERO_SLIDES = [
  {
    src: heroPortugal,
    alt: "Costa atlântica portuguesa ao nascer do sol",
    captionPt: "Costa Atlântica & Falésias",
    captionEn: "Atlantic Coast & Cliffs",
  },
  {
    src: "https://supabase.co",
    alt: "Aldeia Histórica de Linhares da Beira",
    captionPt: "Aldeias Históricas & Serra",
    captionEn: "Historic Villages & Mountains",
  },
  {
    src: "https://supabase.co",
    alt: "Aldeia do Xisto do Talasnal",
    captionPt: "Aldeias do Xisto & Natureza",
    captionEn: "Schist Villages & Nature",
  },
] as const;

export const Route = createFileRoute("/")({
  loader: async (): Promise<HomeStart> => getHomeStart().catch(() => EMPTY_HOME_START),
  head: () => ({
    meta: [
      { title: "Portugal365 — O Melhor de Portugal Grátis & Operadores Locais" },
      {
        name: "description",
        content:
          "Guia bilingue para descobrir cultura, natureza, feiras e mercados gratuitos, operadores turísticos e comércio local sem comissões em Portugal Continental, Madeira e Açores.",
      },
      { property: "og:title", content: "Portugal365 — Inventário Turístico de Portugal" },
      {
        property: "og:description",
        content:
          "Descobre locais, museus, passadiços, jardins, mercados e comércio local nos 18 distritos de Portugal Continental, na Madeira e nos Açores.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const INTENTS: ReadonlyArray<{
  id: IntentFilter;
  title: { pt: string; en: string };
  subtitle: { pt: string; en: string };
  active: string;
  idle: string;
}> = [
  {
    id: "all",
    title: { pt: "Todos", en: "All" },
    subtitle: { pt: "Todas as descobertas", en: "Every discovery" },
    active: "border-foreground bg-foreground text-background",
    idle: "border-border bg-card text-foreground hover:border-foreground/40",
  },
  {
    id: "free",
    title: { pt: "Grátis", en: "Free" },
    subtitle: { pt: "Acesso livre e tesouros públicos", en: "Free access and public treasures" },
    active: "border-free bg-free text-free-foreground",
    idle: "border-free/40 bg-free-soft text-free hover:bg-free/15",
  },
  {
    id: "partners",
    title: { pt: "Operadores & Parceiros", en: "Operators & Partners" },
    subtitle: { pt: "Tours e experiências", en: "Tours and experiences" },
    active: "border-primary bg-primary text-primary-foreground",
    idle: "border-primary/30 bg-accent text-primary hover:bg-primary/10",
  },
];
function HomePage() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const navigate = useNavigate();
  const now = useNow();
  const [filters, setFilters] = useState<PlaceFilterState>(DEFAULT_FILTERS);
  const [parishes, setParishes] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [hostName, setHostName] = useState<string | null>(null);
  const initial = Route.useLoaderData();
  const [seed, setSeed] = useState(initial.seed);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawHost = params.get("anfitriao")?.trim();
    if (rawHost) setHostName(rawHost.slice(0, 60));

    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (seed === 0) setSeed(Math.floor(Math.random() * 1_000_000) + 1);
  }, [seed]);

  useEffect(() => {
    let active = true;
    getParishesForArea({ data: { district: filters.district, municipality: filters.municipality } })
      .then((list) => {
        if (active) setParishes(list);
      })
      .catch(() => {
        if (active) setParishes([]);
      });
    return () => {
      active = false;
    };
  }, [filters.district, filters.municipality]);

  const feed = useHomeFeed({ initial, filters, seed, coords: userCoords, now, mapOpen: viewMode === "map" });
  const [brokenPhotos, setBrokenPhotos] = useState<ReadonlySet<string>>(() => new Set());
  const hidePhotoless = useCallback((id: string) => {
    setBrokenPhotos((current) => (current.has(id) ? current : new Set(current).add(id)));
  }, []);
  const visiblePlaces = feed.places.filter((place) => !brokenPhotos.has(place.id));
  const shownTotal = Math.max(visiblePlaces.length, feed.total - (feed.places.length - visiblePlaces.length));
  const { sparse } = feed;
  const nearby = feed.nearby.filter((item) => !brokenPhotos.has(item.place.id));
  const mapPlaces = [...feed.mapPlaces, ...nearby.map((item) => item.place)];

  const municipalities = getMunicipalitiesForDistrict(filters.district);
  const mapFrame = getMapFrameForDistrict(filters.district);
  const hasActiveFilters =
    filters.query.trim() !== "" ||
    filters.district !== "all" ||
    filters.municipality !== "all" ||
    filters.parish !== "all" ||
    filters.intent !== "all" ||
    filters.theme !== "all" ||
    filters.context !== null;

  const selectedDistrictLabel =
    filters.district !== "all"
      ? t(NATIONAL_DISTRICTS.find((d) => d.id === filters.district)?.label ?? { pt: "Portugal", en: "Portugal" })
      : "Portugal";

  const activeZoneLabel =
    filters.parish !== "all"
      ? filters.parish
      : filters.municipality !== "all"
        ? filters.municipality
        : selectedDistrictLabel;

  const gygSearchQuery =
    filters.query.trim() ||
    (filters.municipality !== "all"
      ? filters.municipality
      : filters.district !== "all"
        ? selectedDistrictLabel
        : "Portugal");

  const showGygTop =
    filters.intent !== "free" &&
    (filters.intent === "partners" ||
      filters.district !== "all" ||
      filters.municipality !== "all" ||
      filters.parish !== "all" ||
      filters.query.trim() !== "");

  const resultsLabel =
    filters.intent === "partners"
      ? pt
        ? `Experiências & Operadores em ${activeZoneLabel}`
        : `Experiences & Operators in ${activeZoneLabel}`
      : feed.pending
        ? pt
          ? "A carregar descobertas…"
          : "Loading discoveries…"
        : shownTotal === 1
          ? `1 ${t(UI_COPY.resultsSingular)}`
          : `${shownTotal} ${t(UI_COPY.resultsPlural)}`;

  const handleNearMe = () => {
    if (userCoords) {
      setUserCoords(null);
      return;
    }
    if (!("geolocation" in navigator)) {
      toast.error(pt ? "O teu navegador não permite obter a localização." : "Your browser cannot share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setUserCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error(
          pt
            ? "Não foi possível obter a tua localização. Verifica a permissão no navegador."
            : "Could not get your location. Check the browser permission.",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const handleSelectPlace = (place: Place) => {
    if (place.id.startsWith("empresa:")) {
      const slug = place.id.replace("empresa:", "");
      void navigate({ to: "/empresas/$slug", params: { slug } });
      return;
    }
    const localSlug = getLocalSlug(place.id);
    if (localSlug) {
      void navigate({ to: "/local/$slug", params: { slug: localSlug } });
      return;
    }
    void navigate({ to: "/locais/$placeId", params: { placeId: place.id } });
  };

  const toggleTheme = (theme: ThemeId) =>
    setFilters((prev) => ({ ...prev, theme: prev.theme === theme ? "all" : theme }));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/" />
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-[#FAF6EE] via-[#F4ECE0] to-[#EAE0D0]">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07] text-foreground"
          viewBox="0 0 1200 600"
          fill="none"
        >
          <path d="M-80 120 C 220 40, 480 240, 820 140 C 1020 80, 1150 180, 1300 130" stroke="currentColor" strokeWidth="2" />
          <path d="M-80 240 C 260 150, 520 350, 860 250 C 1060 190, 1180 290, 1300 240" stroke="currentColor" strokeWidth="1.5" />
          <path d="M-80 380 C 240 290, 500 480, 840 380 C 1040 320, 1160 420, 1300 370" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          {hostName ? (
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/90 px-4 py-1.5 text-xs font-semibold text-foreground shadow-xs backdrop-blur-xs sm:text-sm">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                {pt ? "Guia local oferecido por " : "Local guide offered by "}
                <strong className="text-primary">{hostName}</strong>
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/85 px-3.5 py-1 text-xs font-bold tracking-wide text-primary uppercase shadow-2xs">
                <span>PORTUGAL 365</span>
                <span aria-hidden="true">•</span>
                <span className="font-semibold text-muted-foreground">
                  {pt ? "Joias Grátis & Operadores Locais" : "Free Gems & Local Operators"}
                </span>
              </div>

              <h1 className="mt-3.5 font-display text-3xl leading-[1.12] font-bold tracking-tight text-foreground sm:text-5xl">
                {pt
                  ? "O melhor de Portugal todos os dias: tesouros grátis ao teu redor e experiências locais autênticas."
                  : "The best of Portugal every day: free treasures around you and authentic local experiences."}
              </h1>

              <form
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="mt-6 grid grid-cols-1 gap-2.5 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-md backdrop-blur-xs sm:grid-cols-3"
              >
                <div className="relative flex items-center sm:col-span-3">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label={pt ? "Pesquisar" : "Search"}
                    value={filters.query}
                    onChange={(event) => setFilters((prev) => ({ ...prev, query: event.target.value }))}
                    placeholder={
                      pt
                        ? "O que queres explorar hoje? (ex: passadiços, museus, artesanato...)"
                        : "What do you want to explore today? (e.g. boardwalks, museums, crafts...)"
                    }
                    className="h-12 w-full rounded-xl border border-input bg-background pr-28 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                  />
                  <Button type="submit" size="sm" className="absolute right-1.5 h-9 rounded-lg px-4 text-xs font-semibold sm:text-sm">
                    {pt ? "Pesquisar" : "Search"}
                  </Button>
                </div>

                <Select
                  value={filters.district}
                  onValueChange={(value) =>
                    setFilters((prev) => ({ ...prev, district: value as NationalDistrictId | "all", municipality: "all", parish: "all" }))
                  }
                >
                  <SelectTrigger aria-label={pt ? "Distrito" : "District"} className="h-12 rounded-xl bg-background text-sm font-medium">
                    <SelectValue>
                      {filters.district === "all" ? (pt ? "Distrito ou região: todos" : "District or region: all") : selectedDistrictLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{pt ? "Distrito ou região: todos" : "District or region: all"}</SelectItem>
                    {NATIONAL_DISTRICTS.map((district) => (
                      <SelectItem key={district.id} value={district.id}>
                        {t(district.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={filters.municipality}
                  onValueChange={(municipality) => setFilters((prev) => ({ ...prev, municipality, parish: "all" }))}
                >
                  <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"} className="h-12 rounded-xl bg-background text-sm font-medium">
                    <SelectValue>
                      {filters.municipality === "all" ? (pt ? "Concelho: todos" : "Municipality: all") : filters.municipality}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{pt ? "Concelho: todos" : "Municipality: all"}</SelectItem>
                    {municipalities.map((municipality) => (
                      <SelectItem key={municipality} value={municipality}>
                        {municipality}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filters.parish} onValueChange={(parish) => setFilters((prev) => ({ ...prev, parish }))}>
                  <SelectTrigger aria-label={pt ? "Freguesia" : "Parish"} className="h-12 rounded-xl bg-background text-sm font-medium">
                    <SelectValue>{filters.parish === "all" ? (pt ? "Freguesia: todas" : "Parish: all") : filters.parish}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{pt ? "Freguesia: todas" : "Parish: all"}</SelectItem>
                    {parishes.map((parish) => (
                      <SelectItem key={parish} value={parish}>
                        {parish}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </form>

              <div className="mt-3.5">
                <Button
                  type="button"
                  variant="free"
                  aria-pressed={userCoords !== null}
                  onClick={handleNearMe}
                  disabled={locating}
                  className="h-13 w-full gap-2.5 rounded-2xl px-6 text-base font-bold shadow-md sm:w-auto sm:min-w-[280px]"
                >
                  <LocateFixed className="h-5 w-5" aria-hidden="true" />
                  {locating
                    ? pt ? "A localizar..." : "Locating..."
                    : userCoords
                      ? pt ? "Perto de Mim ✓ (Ativo)" : "Near Me ✓ (Active)"
                      : pt ? "Perto de Mim — Descobrir ao meu redor" : "Near Me — Discover around me"}
                </Button>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border-4 border-card bg-sand shadow-xl">
                {HERO_SLIDES.map((slide, idx) => {
                  const active = idx === slideIndex;
                  return (
                    <div
                      key={slide.src}
                      aria-hidden={!active}
                      className={`absolute inset-0 transition-opacity duration-1000 ${
                        active ? "opacity-100" : "pointer-events-none opacity-0"
                      }`}
                    >
                      <img
                        src={slide.src}
                        alt={slide.alt}
                        fetchPriority={idx === 0 ? "high" : "auto"}
                        className={`h-full w-full object-cover object-center transition-transform duration-[7000ms] ease-out ${
                          active ? "scale-105" : "scale-100"
                        }`}
                      />
                    </div>
                  );
                })}

                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/65 via-black/25 to-transparent px-4 pt-8 pb-3.5 text-white">
                  <span className="text-xs font-semibold tracking-wide drop-shadow-xs sm:text-sm">
                    {pt ? HERO_SLIDES[slideIndex].captionPt : HERO_SLIDES[slideIndex].captionEn}
                  </span>
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {HERO_SLIDES.map((slide, idx) => (
                      <span
                        key={slide.src}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === slideIndex ? "w-5 bg-white" : "w-1.5 bg-white/55"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label={pt ? "Filtros" : "Filters"} className="border-b border-border bg-sand/70 py-5">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {INTENTS.map((intent) => {
              const active = filters.intent === intent.id;
              return (
                <button
                  key={intent.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilters((prev) => ({ ...prev, intent: intent.id }))}
                  className={`cursor-pointer rounded-2xl border-2 px-4 py-3 text-left transition-colors ${active ? intent.active : intent.idle}`}
                >
                  <span className="block font-display text-lg leading-tight font-bold">{t(intent.title)}</span>
                  <span className="block text-xs opacity-85">{t(intent.subtitle)}</span>
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {THEMES.map((theme) => {
              const active = filters.theme === theme.id;
              const terracotta = theme.id === "comercio";
              return (
                <button
                  key={theme.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTheme(theme.id)}
                  className={`min-h-11 shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? terracotta
                        ? "border-paid bg-paid text-paid-foreground"
                        : "border-primary bg-primary text-primary-foreground"
                      : terracotta
                        ? "border-paid/50 bg-paid-soft text-paid-ink hover:bg-paid/15"
                        : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {t(theme.label)}
                </button>
              );
            })}
          </div>

          {filters.theme === "cultura" ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-muted-foreground">
                {pt ? "Coleções:" : "Collections:"}
              </span>
              <button
                type="button"
                aria-pressed={filters.query === "GR22"}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    query: prev.query === "GR22" ? "" : "GR22",
                  }))
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filters.query === "GR22"
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-primary/40 bg-card text-primary hover:bg-primary/10"
                }`}
              >
                <span>🏰</span>
                <span>{pt ? "12 Aldeias Históricas de Portugal (GR22)" : "12 Historic Villages of Portugal (GR22)"}</span>
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
        {showGygTop ? (
          <section
            aria-labelledby="gyg-top-heading"
            className="mb-8 rounded-2xl border border-primary/25 bg-accent/40 p-4 sm:p-6"
          >
            <div className="mb-4">
              <h2 id="gyg-top-heading" className="font-display text-xl font-bold text-foreground sm:text-2xl">
                {pt
                  ? `Experiências & Atividades em ${activeZoneLabel}`
                  : `Experiences & Activities in ${activeZoneLabel}`}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {pt
                  ? "Passeios guiados, cruzeiros e entradas com reserva imediata."
                  : "Guided tours, cruises and tickets with instant booking."}
              </p>
            </div>
            <GygWidget query={gygSearchQuery} cmp="portugal365-home-top" items={3} />
          </section>
        ) : null}
