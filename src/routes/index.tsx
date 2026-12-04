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
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import heroPortugal from "@/assets/hero-portugal.jpg";
import { FilterBar } from "@/components/FilterBar";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteHeader } from "@/components/SiteHeader";
import { WeatherTodaySection } from "@/components/WeatherTodaySection";
import { Button } from "@/components/ui/button";
import { DISTRICTS, PLACES, type DistrictId, type Place, type QuickTag } from "@/data/places";
import { fetchActiveEmpresasAsPlaces } from "@/lib/empresas-feed";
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
  const [dbEmpresas, setDbEmpresas] = useState<Place[]>([]);

  useEffect(() => {
    let active = true;
    void fetchActiveEmpresasAsPlaces().then((items) => {
      if (active) setDbEmpresas(items);
    });
    return () => {
      active = false;
    };
  }, []);

  const allPlaces = useMemo(() => [...dbEmpresas, ...PLACES], [dbEmpresas]);
  const lisbonDate = useMemo(() => getLisbonDateInfo(), []);
  const visiblePlaces = useMemo(() => filterPlaces(allPlaces, filters), [allPlaces, filters]);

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
    if (place.id.startsWith("empresa:")) {
      const slug = place.id.replace("empresa:", "");
      void navigate({ to: "/empresas/$slug", params: { slug } });
      return;
    }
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

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={filters.district === "all"}
