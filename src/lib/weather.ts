import type { DayOfWeek, DistrictId, Place } from "@/data/place-types";
import type { BilingualText } from "@/lib/i18n";
import { isPlaceOpenOnDay } from "@/lib/lisbon-time";

export type WeatherKind = "sunny" | "cloudy" | "rainy";
export type RecommendationMode = "outdoors" | "covered-markets";

export interface RegionWeather {
  district: DistrictId;
  cityLabel: BilingualText;
  temperatureC: number;
  tempMaxC: number;
  tempMinC: number;
  weatherCode: number;
  precipitationMm: number;
  precipitationProb: number;
  windSpeedKmh: number;
  kind: WeatherKind;
  conditionLabel: BilingualText;
  recommendationMode: RecommendationMode;
  recommendationCopy: BilingualText;
}

export const WEATHER_REGIONS: ReadonlyArray<{
  district: DistrictId;
  lat: number;
  lng: number;
  cityLabel: BilingualText;
}> = [
  { district: "porto", lat: 41.1579, lng: -8.6291, cityLabel: { pt: "Porto", en: "Porto" } },
  { district: "lisboa", lat: 38.7223, lng: -9.1393, cityLabel: { pt: "Lisboa", en: "Lisbon" } },
  {
    district: "algarve",
    lat: 37.0194,
    lng: -7.9304,
    cityLabel: { pt: "Algarve", en: "Algarve" },
  },
  {
    district: "alentejo",
    lat: 38.5714,
    lng: -7.9093,
    cityLabel: { pt: "Alentejo", en: "Alentejo" },
  },
];

const RAINY_WMO_CODES = new Set([
  51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99,
]);

export function classifyWeather(
  weatherCode: number,
  precipitationMm = 0,
): {
  kind: WeatherKind;
  conditionLabel: BilingualText;
  recommendationMode: RecommendationMode;
  recommendationCopy: BilingualText;
} {
  const isRainy = RAINY_WMO_CODES.has(weatherCode) || precipitationMm >= 0.2;
  if (isRainy) {
    const isStorm = weatherCode >= 95;
    return {
      kind: "rainy",
      conditionLabel: isStorm
        ? { pt: "Trovoada e chuva", en: "Thunderstorm & rain" }
        : { pt: "Chuva / Aguaceiros", en: "Rain / Showers" },
      recommendationMode: "covered-markets",
      recommendationCopy: {
        pt: "Chuva prevista — recomendamos mercados cobertos",
        en: "Rain expected — we recommend covered markets",
      },
    };
  }

  if (weatherCode === 0 || weatherCode === 1) {
    return {
      kind: "sunny",
      conditionLabel:
        weatherCode === 0
          ? { pt: "Céu limpo e sol", en: "Clear & sunny" }
          : { pt: "Maioritariamente sol", en: "Mostly sunny" },
      recommendationMode: "outdoors",
      recommendationCopy: {
        pt: "Sol hoje — ideal para atividades ao ar livre",
        en: "Sunny today — ideal for outdoor activities",
      },
    };
  }

  const isFog = weatherCode === 45 || weatherCode === 48;
  return {
    kind: "cloudy",
    conditionLabel: isFog
      ? { pt: "Nevoeiro ligeiro", en: "Light fog" }
      : { pt: "Parcialmente nublado", en: "Partly cloudy" },
    recommendationMode: "outdoors",
    recommendationCopy: {
      pt: "Tempo seco — ótimo para trilhos e miradouros",
      en: "Dry weather — great for trails & viewpoints",
    },
  };
}

interface OpenMeteoLocationPayload {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    precipitation?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
}

export async function fetchPortugalWeather(): Promise<RegionWeather[]> {
  const latitudes = WEATHER_REGIONS.map((r) => r.lat).join(",");
  const longitudes = WEATHER_REGIONS.map((r) => r.lng).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitudes}&longitude=${longitudes}` +
    `&current=temperature_2m,weather_code,precipitation,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=Europe%2FLisbon&forecast_days=1`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const raw: unknown = await response.json();
  const list: OpenMeteoLocationPayload[] = Array.isArray(raw)
    ? (raw as OpenMeteoLocationPayload[])
    : [raw as OpenMeteoLocationPayload];

  return WEATHER_REGIONS.map((region, idx) => {
    const entry = list[idx];
    const weatherCode = entry?.current?.weather_code ?? 1;
    const precipitationMm = entry?.current?.precipitation ?? 0;
    const temperatureC = Math.round(entry?.current?.temperature_2m ?? 18);
    const tempMaxC = Math.round(entry?.daily?.temperature_2m_max?.[0] ?? temperatureC + 3);
    const tempMinC = Math.round(entry?.daily?.temperature_2m_min?.[0] ?? temperatureC - 4);
    const precipitationProb = Math.round(entry?.daily?.precipitation_probability_max?.[0] ?? 0);
    const windSpeedKmh = Math.round(entry?.current?.wind_speed_10m ?? 10);
    const classified = classifyWeather(weatherCode, precipitationMm);

    return {
      district: region.district,
      cityLabel: region.cityLabel,
      temperatureC,
      tempMaxC,
      tempMinC,
      weatherCode,
      precipitationMm,
      precipitationProb,
      windSpeedKmh,
      ...classified,
    };
  });
}

export function getWeatherRecommendations(
  places: readonly Place[],
  district: DistrictId,
  recommendationMode: RecommendationMode,
  dayIndex: DayOfWeek,
): Place[] {
  const inDistrict = places.filter((p) => p.district === district);

  if (recommendationMode === "covered-markets") {
    const coveredMarkets = inDistrict.filter((p) => p.tags.includes("covered-market"));
    const openCoveredMarkets = coveredMarkets.filter((p) => isPlaceOpenOnDay(p, dayIndex));
    if (openCoveredMarkets.length > 0) return openCoveredMarkets;
    if (coveredMarkets.length > 0) return coveredMarkets;
    const indoorPlaces = inDistrict.filter((p) => !p.outdoors);
    const openIndoor = indoorPlaces.filter((p) => isPlaceOpenOnDay(p, dayIndex));
    return openIndoor.length > 0 ? openIndoor : indoorPlaces;
  }

  const outdoorOpen = inDistrict.filter(
    (p) => p.outdoors && isPlaceOpenOnDay(p, dayIndex),
  );
  const freeOutdoors = outdoorOpen.filter((p) => p.type === "free");
  return freeOutdoors.length > 0 ? freeOutdoors : outdoorOpen;
}