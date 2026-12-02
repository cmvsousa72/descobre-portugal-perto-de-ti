import { ClientOnly, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Binoculars,
  LayoutGrid,
  Map as MapIcon,
  SearchX,
  Store,
  Tag,
  Trees,
  Waves,
} from "lucide-react";
import { Suspense, lazy, useMemo, useState } from "react";
import heroPortugal from "@/assets/hero-portugal.jpg";
import { FilterBar } from "@/components/FilterBar";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteHeader } from "@/components/SiteHeader";
import { WeatherTodaySection } from "@/components/WeatherTodaySection";
import { Button } from "@/components/ui/button";
import { DISTRICTS, PLACES, type DistrictId, type Place, type QuickTag } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { getLisbonDateInfo, isPlaceOpenOnDay } from "@/lib/lisbon-time";
import { DEFAULT_FILTERS, filterPlaces, type PlaceFilterState } from "@/lib/places-filter";
import type { RecommendationMode } from "@/lib/weather";

const InteractiveMap = lazy(() => import("@/components/InteractiveMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Portugal365 — O Melhor de Portugal Grátis & Operadores Locais" },
      {
        name: "description",
        content:
          "Guia hiperlocal bilingue para descobrir jardins, miradouros, feiras gratuitas e operadores locais sem comissões no Porto, Lisboa, Algarve e Alentejo.",
      },
      {
        property: "og:title",
        content: "Portugal365 — O Melhor de Portugal Grátis & Operadores Locais",
      },
      {
        property: "og:description",
        content:
          "Guia hiperlocal bilingue para descobrir jardins, miradouros, feiras gratuitas e operadores locais sem comissões no Porto, Lisboa, Algarve e Alentejo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<PlaceFilterState>(DEFAULT_FILTERS);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  const lisbonDate = useMemo(() => getLisbonDateInfo(), []);
  const visiblePlaces = useMemo(() => filterPlaces(PLACES, filters), [filters]);

  const resultsLabel =
    visiblePlaces.length === 1
      ? `1 ${t(UI_COPY.resultsSingular)}`
      : `${visiblePlaces.length} ${t(UI_COPY.resultsPlural)}`;

  const toggleQuickTag = (tag: QuickTag) => {
    setFilters((prev) => ({
      ...prev,
      quickTag: prev.quickTag === tag ? null : tag,
      category: tag === "market" ? "all" : prev.category,
    }));
  };

  const handleApplyWeatherFilter = (district: DistrictId, mode: RecommendationMode) => {
    setFilters({
      ...DEFAULT_FILTERS,
      district,
      outdoorsOnly: mode === "outdoors",
      quickTag: mode === "covered-markets" ? "market" : null,
      happeningSoonOnly: true,
    });
    document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSeeAllToday = () => {
    setFilters((prev) => ({ ...prev, happeningSoonOnly: true }));
    document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSelectPlace = (place: Place) => {
    void navigate({ to: "/locais/$placeId", params: { placeId: place.id } });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/" />

      {/* Expressive full-bleed hero */}
      <section className="relative flex min-h-[340px] items-end overflow-hidden sm:min-h-[420px]">
        <img
          src={heroPortugal}
          alt="Costa atlântica portuguesa ao nascer do sol"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="hero-scrim absolute inset-0" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <p className="text-xs font-semibold tracking-[0.2em] text-hero-foreground/90 uppercase">
            {t(UI_COPY.heroEyebrow)}
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] font-bold tracking-tight text-hero-foreground sm:text-6xl">
            {t(UI_COPY.heroTitle)}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-hero-foreground/90 sm:text-lg">
            {t(UI_COPY.heroSubtitle)}
          </p>
        </div>
      </section>

      <FilterBar filters={filters} onChange={setFilters} />

      {/* Listing & Interactive Map */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
        {/* Quick filters at top of listing */}
        <div
          role="region"
          aria-label={t(UI_COPY.quickFiltersAria)}
          className="mb-6 flex flex-col gap-3 rounded-2xl border border-border bg-sand/65 p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={filters.type === "free"}
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  type: prev.type === "free" ? "all" : "free",
                }))
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.type === "free"
                  ? "border-free bg-free text-free-foreground shadow-xs"
                  : "border-free/40 bg-free-soft text-free hover:bg-free/15"
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              {t(UI_COPY.quickFilterFree)}
            </button>

            <button
              type="button"
              aria-pressed={filters.outdoorsOnly}
              onClick={() =>
                setFilters((prev) => ({ ...prev, outdoorsOnly: !prev.outdoorsOnly }))
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.outdoorsOnly
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-outdoors text-outdoors-foreground hover:border-primary/50"
              }`}
            >
              <Trees className="h-3.5 w-3.5" aria-hidden="true" />
              {t(UI_COPY.quickFilterOutdoors)}
            </button>

            <button
              type="button"
              aria-pressed={filters.quickTag === "river-beach"}
              onClick={() => toggleQuickTag("river-beach")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.quickTag === "river-beach"
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              <Waves
                className={`h-3.5 w-3.5 ${filters.quickTag === "river-beach" ? "" : "text-primary"}`}
                aria-hidden="true"
              />
              {t(UI_COPY.quickFilterRiverBeaches)}
            </button>

            <button
              type="button"
              aria-pressed={filters.quickTag === "viewpoint"}
              onClick={() => toggleQuickTag("viewpoint")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.quickTag === "viewpoint"
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              <Binoculars
                className={`h-3.5 w-3.5 ${filters.quickTag === "viewpoint" ? "" : "text-primary"}`}
                aria-hidden="true"
              />
              {t(UI_COPY.quickFilterViewpoints)}
            </button>

            <button
              type="button"
              aria-pressed={filters.quickTag === "market"}
              onClick={() => toggleQuickTag("market")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                filters.quickTag === "market"
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              <Store
                className={`h-3.5 w-3.5 ${filters.quickTag === "market" ? "" : "text-primary"}`}
                aria-hidden="true"
              />
              {t(UI_COPY.quickFilterMarkets)}
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              aria-pressed={filters.district === "all"}
              onClick={() =>
                setFilters((prev) => ({ ...prev, district: "all", municipality: "all" }))
              }
              className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                filters.district === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              {t(UI_COPY.quickFilterAllRegions)}
            </button>
            {DISTRICTS.map((region) => {
              const active = filters.district === region.id;
              return (
                <button
                  key={region.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      district: region.id as DistrictId,
                      municipality: "all",
                    }))
                  }
                  className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {t(region.label)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Automatic Happening Today / This Weekend + Open-Meteo Weather Widget */}
        <WeatherTodaySection
          places={PLACES}
          selectedDistrict={filters.district}
          lisbonDate={lisbonDate}
          onApplyWeatherFilter={handleApplyWeatherFilter}
          onSeeAllToday={handleSeeAllToday}
        />

        <div
          id="explorador"
          className="mb-6 flex flex-col gap-3 scroll-mt-20 sm:flex-row sm:items-center sm:justify-between"
        >
          <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
            {resultsLabel}
          </h2>

          <div
            role="group"
            aria-label="Modo de visualização"
            className="grid h-11 w-full grid-cols-2 rounded-xl border border-border bg-sand p-1 sm:w-auto sm:min-w-[290px]"
          >
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                viewMode === "list"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              {t(UI_COPY.listView)}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "map"}
              onClick={() => setViewMode("map")}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                viewMode === "map"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MapIcon className="h-4 w-4" aria-hidden="true" />
              {t(UI_COPY.mapView)}
            </button>
          </div>
        </div>

        {visiblePlaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-sand/50 px-6 py-14 text-center">
            <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-3 font-display text-xl font-semibold text-foreground">
              {t(UI_COPY.emptyTitle)}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              {t(UI_COPY.emptySubtitle)}
            </p>
            <Button
              type="button"
              variant="default"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="mt-5 h-10 rounded-full px-6"
            >
              {t(UI_COPY.clearFilters)}
            </Button>
          </div>
        ) : viewMode === "list" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {visiblePlaces.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
                isOpenToday={isPlaceOpenOnDay(place, lisbonDate.dayIndex)}
              />
            ))}
          </div>
        ) : (
          <ClientOnly
            fallback={
              <div className="flex h-[480px] items-center justify-center rounded-2xl border border-border bg-sand text-sm text-muted-foreground">
                {t(UI_COPY.mapLoading)}
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="flex h-[480px] items-center justify-center rounded-2xl border border-border bg-sand text-sm text-muted-foreground">
                  {t(UI_COPY.mapLoading)}
                </div>
              }
            >
              <InteractiveMap places={visiblePlaces} onSelectPlace={handleSelectPlace} />
            </Suspense>
          </ClientOnly>
        )}
      </main>

      <footer className="border-t border-border bg-sand/70 py-6">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
          {t(UI_COPY.footerTagline)}
        </div>
      </footer>
    </div>
  );
}
