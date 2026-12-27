import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  LayoutGrid,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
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
import { type Place, type ThemeId } from "@/data/places";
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
    captionPt: "Costa Atlântica & Falésias • Portugal",
    captionEn: "Atlantic Coast & Cliffs • Portugal",
  },
] as const;

export const Route = createFileRoute("/")({
  loader: async (): Promise<HomeStart> => getHomeStart().catch(() => EMPTY_HOME_START),
  head: () => ({
    meta: [
      { title: "Portugal365 (PT365) — O Melhor de Portugal Grátis & Operadores Locais" },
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
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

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

  const visiblePlaces = feed.places.filter(hasValidPhoto);
  const shownTotal = Math.max(visiblePlaces.length, feed.total - (feed.places.length - visiblePlaces.length));
  const { sparse } = feed;
  const nearby = feed.nearby.filter((item) => hasValidPhoto(item.place));
  const mapPlaces = [...feed.mapPlaces, ...nearby.map((item) => item.place)];
  const municipalities = getMunicipalitiesForDistrict(filters.district);
  const mapFrame = getMapFrameForDistrict(filters.district);
  const hasActiveFilters =
    filters.query.trim() !== "" ||
    filters.district !== "all" ||
    filters.municipality !== "all" ||
    filters.parish !== "all" ||
    filters.intent !== "free" ||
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
        : userCoords
          ? pt
            ? "Perto de Ti"
            : "Near You"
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
    (userCoords !== null ||
      filters.intent === "partners" ||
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
    <div className="flex min-h-screen flex-col bg-[#F6F2EA] text-foreground">
      <SiteHeader currentPath="/" />
      <section className="relative w-full border-b border-border bg-[#EAE2D3]">
        <div className="relative h-[340px] w-full overflow-hidden sm:h-[430px]">
          {slides.map((slide, idx) => {
            const active = idx === slideIndex % slides.length;
            return (
              <div
                key={`${slide.src}-${idx}`}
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />

          <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hostName || socialMsg ? (
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/30 bg-white/95 px-4 py-2 text-foreground shadow-lg backdrop-blur-xs">
                  <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="text-xs sm:text-sm">
                    {socialMsg ? (
                      <p className="font-display font-bold">
                        “{socialMsg}”
                        {hostName ? <span className="ml-2 font-extrabold text-primary">— {hostName}</span> : null}
                      </p>
                    ) : (
                      <p className="font-display font-bold">
                        {pt ? "Oferecido por " : "Offered by "}
                        <span className="text-base font-extrabold text-primary">{hostName}</span>
                        {hostLocal ? <span className="ml-1.5 font-medium text-muted-foreground">• {hostLocal}</span> : null}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-black/45 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                  {pt ? activeSlide.captionPt : activeSlide.captionEn}
                </span>
              )}

              <div className="flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1.5 backdrop-blur-xs" aria-hidden="true">
                {slides.map((slide, idx) => (
                  <span
                    key={`${slide.src}-dot-${idx}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIndex % slides.length ? "w-6 bg-white" : "w-1.5 bg-white/55"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="pb-10 text-white sm:pb-12">
              <h1 className="max-w-2xl font-display text-3xl leading-[1.1] font-bold tracking-tight drop-shadow-md sm:text-5xl">
                {pt ? "O melhor de Portugal ao teu redor." : "The best of Portugal around you."}
              </h1>
              <p className="mt-2 max-w-xl text-sm font-medium text-white/90 drop-shadow-xs sm:text-base">
                {pt
                  ? "Tesouros grátis, trilhos, cultura e operadores locais perto de ti."
                  : "Free treasures, trails, culture and local operators near you."}
              </p>
            </div>
          </div>
        </div>
        <div className="relative z-20 mx-auto -mt-12 w-full max-w-6xl px-4 pb-6 sm:-mt-14 sm:px-6">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border/90 bg-white p-3.5 shadow-xl sm:grid-cols-12 sm:p-4"
          >
            <div className="relative flex items-center sm:col-span-12">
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
                    ? "O que queres explorar hoje? (ex: praias, passadiços, museus, artesanato...)"
                    : "What do you want to explore today? (e.g. beaches, boardwalks, museums...)"
                }
                className="h-11 w-full rounded-xl border border-input bg-[#FAF8F5] pr-28 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              />
              <Button type="submit" size="sm" className="absolute right-1.5 h-8 rounded-lg px-4 text-xs font-semibold">
                {pt ? "Pesquisar" : "Search"}
              </Button>
            </div>

            <div className="sm:col-span-3">
              <Select
                value={filters.district}
                onValueChange={(value) =>
                  setFilters((prev) => ({ ...prev, district: value as NationalDistrictId | "all", municipality: "all", parish: "all" }))
                }
              >
                <SelectTrigger aria-label={pt ? "Distrito" : "District"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
                  <SelectValue>
                    {filters.district === "all" ? (pt ? "Distrito: todos" : "District: all") : selectedDistrictLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{pt ? "Distrito: todos" : "District: all"}</SelectItem>
                  {NATIONAL_DISTRICTS.map((district) => (
                    <SelectItem key={district.id} value={district.id}>
                      {t(district.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Select
                value={filters.municipality}
                onValueChange={(municipality) => setFilters((prev) => ({ ...prev, municipality, parish: "all" }))}
              >
                <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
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
            </div>
            <div className="sm:col-span-3">
              <Select value={filters.parish} onValueChange={(parish) => setFilters((prev) => ({ ...prev, parish }))}>
                <SelectTrigger aria-label={pt ? "Freguesia" : "Parish"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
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
            </div>

            <div className="sm:col-span-3">
              <Button
                type="button"
                variant="free"
                aria-pressed={userCoords !== null}
                onClick={handleNearMe}
                disabled={locating}
                className="h-11 w-full gap-2 rounded-xl px-4 text-sm font-bold shadow-xs"
              >
                <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
                {locating
                  ? pt ? "A localizar..." : "Locating..."
                  : userCoords
                    ? pt ? "Perto de Mim ✓" : "Near Me ✓"
                    : pt ? "Perto de Mim" : "Near Me"}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section aria-label={pt ? "Filtros" : "Filters"} className="border-b border-border bg-[#EFE9DD] py-5">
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
                  className={`cursor-pointer rounded-2xl border-2 px-4 py-3.5 text-left transition-colors ${active ? intent.active : intent.idle}`}
                >
                  <span className="block font-display text-lg leading-tight font-bold">{t(intent.title)}</span>
                  <span className="mt-1 block text-xs leading-snug opacity-90">{t(intent.subtitle)}</span>
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
            {SERVICE_PILLS.map((pill) => {
              const isTheme = "themeId" in pill;
              const isQuery = "query" in pill;
              const active = isTheme
                ? filters.theme === pill.themeId
                : isQuery
                  ? filters.query.toLowerCase() === pill.query.toLowerCase()
                  : false;

              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (isTheme) {
                      toggleTheme(pill.themeId);
                    } else if (isQuery) {
                      setFilters((prev) => ({
                        ...prev,
                        intent: prev.query.toLowerCase() === pill.query.toLowerCase() ? "free" : "partners",
                        query: prev.query.toLowerCase() === pill.query.toLowerCase() ? "" : pill.query,
                      }));
                    }
                  }}
                  className={`min-h-11 shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "border-paid bg-paid text-paid-foreground"
                      : "border-paid/50 bg-paid-soft text-paid-ink hover:bg-paid/15"
                  }`}
                >
                  {t(pill.label)}
                </button>
              );
            })}
          </div>
          {filters.theme === "cultura" && !HIDDEN_HOME_THEMES.has("none") ? (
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
                    : "border-primary/40 bg-white text-primary hover:bg-primary/10"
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
            className="mb-8 rounded-2xl border border-primary/25 bg-white/90 p-4 shadow-xs sm:p-6"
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
            <GygWidget query={gygSearchQuery} cmp="portugal365-home-top" items={3} coords={userCoords} />
          </section>
        ) : null}

        <div id="explorador" className="mb-5 flex scroll-mt-28 flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{resultsLabel}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              {userCoords
                ? pt
                  ? "Ordenado por Proximidade"
                  : "Sorted by Proximity"
                : pt
                  ? "Ordenado por Proximidade & Rotação Justa"
                  : "Sorted by Proximity & Fair Rotation"}
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => setFilters({ ...DEFAULT_FILTERS, intent: "free" })}
                  className="ml-3 inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t(UI_COPY.clearFilters)}
                </button>
              ) : null}
            </p>
          </div>
