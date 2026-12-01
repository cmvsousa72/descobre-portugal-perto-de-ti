import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarClock,
  CloudRain,
  CloudSun,
  Store,
  Sun,
  Trees,
  Wind,
} from "lucide-react";
import { useMemo, useState } from "react";
import { PlaceCard } from "@/components/PlaceCard";
import { Button } from "@/components/ui/button";
import type { DistrictId, Place } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import {
  isPlaceOpenOnDay,
  isPlaceOpenThisWeekend,
  type LisbonDateInfo,
} from "@/lib/lisbon-time";
import {
  fetchPortugalWeather,
  getWeatherRecommendations,
  type RecommendationMode,
  type WeatherKind,
} from "@/lib/weather";

interface WeatherTodaySectionProps {
  places: readonly Place[];
  selectedDistrict: DistrictId | "all";
  lisbonDate: LisbonDateInfo;
  onApplyWeatherFilter: (district: DistrictId, mode: RecommendationMode) => void;
  onSeeAllToday: () => void;
}

function WeatherIcon({ kind }: { kind: WeatherKind }) {
  if (kind === "rainy") return <CloudRain className="h-5 w-5 text-primary" aria-hidden="true" />;
  if (kind === "sunny") return <Sun className="h-5 w-5 text-paid" aria-hidden="true" />;
  return <CloudSun className="h-5 w-5 text-primary" aria-hidden="true" />;
}

export function WeatherTodaySection({
  places,
  selectedDistrict,
  lisbonDate,
  onApplyWeatherFilter,
  onSeeAllToday,
}: WeatherTodaySectionProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"today" | "weekend">("today");

  const {
    data: weatherList,
    isLoading: weatherLoading,
    isError: weatherError,
  } = useQuery({
    queryKey: ["portugal-weather-open-meteo"],
    queryFn: fetchPortugalWeather,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  const scopedPlaces = useMemo(
    () =>
      selectedDistrict === "all"
        ? places
        : places.filter((p) => p.district === selectedDistrict),
    [places, selectedDistrict],
  );

  const matchingTodayOrWeekend = useMemo(() => {
    const filtered = scopedPlaces.filter((place) =>
      tab === "today"
        ? isPlaceOpenOnDay(place, lisbonDate.dayIndex)
        : isPlaceOpenThisWeekend(place),
    );

    // Prioritize day-specific events/markets (fewer than 7 open days) and featured picks
    return [...filtered].sort((a, b) => {
      const aSpecific = a.openDays.length < 7 ? 1 : 0;
      const bSpecific = b.openDays.length < 7 ? 1 : 0;
      if (bSpecific !== aSpecific) return bSpecific - aSpecific;
      const aFeatured = a.featured ? 1 : 0;
      const bFeatured = b.featured ? 1 : 0;
      if (bFeatured !== aFeatured) return bFeatured - aFeatured;
      return a.type === "free" && b.type !== "free" ? -1 : 0;
    });
  }, [scopedPlaces, tab, lisbonDate.dayIndex]);

  const previewPlaces = matchingTodayOrWeekend.slice(0, 6);

  return (
    <section
      aria-labelledby="today-section-heading"
      className="mb-10 rounded-2xl border border-border bg-sand/60 p-4 sm:p-6"
    >
      {/* Header & Europe/Lisbon sync pill */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-free/30 bg-free-soft px-3 py-1 text-xs font-semibold text-free">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t(lisbonDate.dateLabel)} • {lisbonDate.timezone}
            </span>
          </div>
          <h2
            id="today-section-heading"
            className="mt-2.5 font-display text-2xl font-bold text-foreground sm:text-3xl"
          >
            {t(UI_COPY.todaySectionTitle)}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {t(UI_COPY.todaySectionSubtitle)}
          </p>
        </div>

        <div
          role="group"
          aria-label={t(UI_COPY.todaySectionTitle)}
          className="inline-grid h-10 w-full grid-cols-2 rounded-xl border border-border bg-card p-1 sm:w-auto sm:min-w-[270px]"
        >
          <button
            type="button"
            aria-pressed={tab === "today"}
            onClick={() => setTab("today")}
            className={`rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              tab === "today"
                ? "bg-free text-free-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(UI_COPY.todayTabToday)}
          </button>
          <button
            type="button"
            aria-pressed={tab === "weekend"}
            onClick={() => setTab("weekend")}
            className={`rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              tab === "weekend"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(UI_COPY.todayTabWeekend)}
          </button>
        </div>
      </div>

      {/* Open-Meteo Weather Widget (Porto, Lisboa, Algarve, Alentejo) */}
      <div className="mt-5 rounded-xl border border-border bg-card p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-foreground sm:text-lg">
            {t(UI_COPY.weatherTitle)}
          </h3>
          <span className="text-[11px] font-medium text-muted-foreground">
            {t(UI_COPY.weatherSource)}
          </span>
        </div>

        {weatherLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-32 animate-pulse rounded-xl border border-border bg-sand/70 p-3"
                aria-label={t(UI_COPY.weatherLoading)}
              />
            ))}
          </div>
        ) : weatherError || !weatherList ? (
          <p className="rounded-lg bg-sand/70 px-3.5 py-2.5 text-xs text-muted-foreground">
            {t(UI_COPY.weatherError)}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {weatherList.map((weather) => {
              const isSelected = selectedDistrict === weather.district;
              const isRain = weather.recommendationMode === "covered-markets";
              const suggestions = getWeatherRecommendations(
                places,
                weather.district,
                weather.recommendationMode,
                lisbonDate.dayIndex,
              );
              const topPick = suggestions[0];

              return (
                <div
                  key={weather.district}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                    isSelected
                      ? "border-primary bg-accent/40"
                      : "border-border bg-background/80"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold text-foreground">
                          {t(weather.cityLabel)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t(weather.conditionLabel)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <WeatherIcon kind={weather.kind} />
                        <span className="font-display text-xl font-bold text-foreground tabular-nums">
                          {weather.temperatureC}°
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-2.5 text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {weather.tempMinC}° / {weather.tempMaxC}°C
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Wind className="h-3 w-3" aria-hidden="true" />
                        {weather.windSpeedKmh} km/h
                      </span>
                    </div>

                    <p
                      className={`mt-2.5 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] leading-snug font-medium ${
                        isRain
                          ? "bg-paid-soft text-paid-foreground"
                          : "bg-free-soft text-free"
                      }`}
                    >
                      {isRain ? (
                        <Store className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Trees className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{t(weather.recommendationCopy)}</span>
                    </p>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-border/60 pt-2.5">
                    {topPick ? (
                      <Link
                        to="/locais/$placeId"
                        params={{ placeId: topPick.id }}
                        className="block truncate text-xs font-semibold text-foreground hover:text-primary"
                      >
                        <span className="text-muted-foreground font-normal">
                          {t(UI_COPY.weatherSuggestedSpot)}:{" "}
                        </span>
                        {t(topPick.name)}
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        onApplyWeatherFilter(weather.district, weather.recommendationMode)
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <span>
                        {isRain
                          ? t(UI_COPY.weatherApplyMarkets)
                          : t(UI_COPY.weatherApplyOutdoors)}
                      </span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Automatic Today / Weekend Open Spots Preview */}
      {previewPlaces.length > 0 ? (
        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {previewPlaces.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
                isOpenToday={isPlaceOpenOnDay(place, lisbonDate.dayIndex)}
              />
            ))}
          </div>

          {matchingTodayOrWeekend.length > previewPlaces.length ? (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={onSeeAllToday}
                className="h-10 rounded-full px-5 text-xs font-semibold sm:text-sm"
              >
                {t(UI_COPY.todaySeeAll)} ({matchingTodayOrWeekend.length})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}