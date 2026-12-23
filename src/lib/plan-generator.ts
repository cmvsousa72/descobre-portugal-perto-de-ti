import { FULL_DAY_CATEGORIES } from "@/data/distritos";
import type { Place } from "@/data/place-types";
import { getPlaceTheme } from "@/data/places";
import type { BilingualText, Language } from "@/lib/i18n";
import {
  distanceKm,
  getPlaceCost,
  getPlacePath,
  isPartner,
  isRainyDayPick,
  isShadeAndWaterPick,
  type Coordinates,
} from "@/lib/place-meta";

export type Company = "adults" | "stroller" | "kids" | "pets" | "reduced";
export type Budget = "free" | "free_lunch" | "economy" | "full";
export type Weather = "sun" | "rain" | "heat";

export const COMPANIES: ReadonlyArray<{ id: Company; label: BilingualText }> = [
  { id: "adults", label: { pt: "Sozinho / Casal", en: "Solo / Couple" } },
  { id: "stroller", label: { pt: "Crianças Pequenas / Carrinho", en: "Small Children / Pushchair" } },
  { id: "kids", label: { pt: "Crianças / Jovens", en: "Children / Teens" } },
  { id: "pets", label: { pt: "Pet-Friendly", en: "Pet-Friendly" } },
  { id: "reduced", label: { pt: "Mobilidade Reduzida", en: "Reduced Mobility" } },
];

export const BUDGETS: ReadonlyArray<{ id: Budget; label: BilingualText }> = [
  { id: "free", label: { pt: "100% Grátis", en: "100% Free" } },
  { id: "free_lunch", label: { pt: "Grátis + Almoço Local", en: "Free + Local Lunch" } },
  { id: "economy", label: { pt: "Económico até 15 €", en: "Budget up to €15" } },
  { id: "full", label: { pt: "Dia Completo", en: "Full Day" } },
];

export const WEATHERS: ReadonlyArray<{ id: Weather; label: BilingualText }> = [
  { id: "sun", label: { pt: "Sol", en: "Sunny" } },
  { id: "rain", label: { pt: "Chuva", en: "Rain" } },
  { id: "heat", label: { pt: "Muito Calor", en: "Very Hot" } },
];

/** Entry money per person allowed by "Económico até 15 €". */
export const ECONOMY_LIMIT = 15;
export const PLAN_RADIUS_KM = 25;
const WIDE_RADIUS_KM = 50;
const HTTPS_PREFIX = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
export const SITE_URL = HTTPS_PREFIX + ["portugal365", "pt/"].join(".");

export interface PlanRequest {
  origin: Coordinates;
  /** Municipality/parish name, or "Perto de mim". */
  label: string;
  /** The chosen municipality: its own places come before the ones around it. */
  municipality?: string;
  /** Optional parish inside the chosen municipality: prioritized first. */
  parish?: string;
  company: Company;
  budget: Budget;
  weather: Weather;
  /** Fair rotation: a different seed gives a different eligible plan. */
  seed: number;
}

export type StopKind = "main" | "morning" | "lunch" | "afternoon" | "snack";

export interface PlanStop {
  kind: StopKind;
  start: string;
  end: string | null;
  /** null on a lunch stop with no business: a picnic or a lunch of the visitor's choice. */
  place: Place | null;
}

export interface DayPlan {
  stops: PlanStop[];
  radiusKm: number;
}
const TIMES: Record<"full" | "short", Partial<Record<StopKind, [string, string | null]>>> = {
  full: { main: ["10:00", "16:30"], snack: ["17:00", null] },
  short: {
    morning: ["10:00", "12:30"],
    lunch: ["13:00", "14:30"],
    afternoon: ["15:00", "17:00"],
    snack: ["17:30", null],
  },
};

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function shuffle(places: readonly Place[], seed: number, salt: string): Place[] {
  return [...places].sort(
    (a, b) => hash(`${seed}:${salt}:${a.id}`) - hash(`${seed}:${salt}:${b.id}`) || a.id.localeCompare(b.id),
  );
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function matchesParish(place: Place, parish: string | undefined): boolean {
  if (!parish) return false;
  const target = normalizeText(parish);
  if (!target) return false;
  const placeParish = normalizeText(place.parish ?? place.inventory?.freguesia);
  return placeParish === target;
}

/** Theme parks, zoos, water parks and anything that takes five hours or more. */
export function isFullDayAttraction(place: Place): boolean {
  const row = place.inventory;
  if (!row) return false;
  return FULL_DAY_CATEGORIES.includes(row.categoria) || row.duracao_estimada >= 300;
}

export function isMealSpot(place: Place): boolean {
  if (place.businessType === "restaurante") return true;
  return isPartner(place) && place.category === "gastronomy" && getPlaceTheme(place) === "comercio";
}

/** The late-afternoon stop: a viewpoint or a pastry shop. */
export function isSnackSpot(place: Place): boolean {
  return place.businessType === "pastelaria" || place.tags.includes("viewpoint");
}

function isTrail(place: Place): boolean {
  return (
    place.category === "passadicos" ||
    place.difficulty === "moderate" ||
    place.difficulty === "challenging" ||
    place.distanceKm > 3
  );
}

export function fitsCompany(place: Place, company: Company): boolean {
  switch (company) {
    case "adults":
      return true;
    case "stroller":
      if (place.strollerFriendly === true) return true;
      return place.strollerFriendly !== false && place.familyFriendly !== false && !isTrail(place);
    case "kids":
      return place.familyFriendly !== false && place.difficulty !== "challenging";
    case "pets":
      if (place.petFriendly !== null) return place.petFriendly;
      return ["passadicos", "jardins", "gardens"].includes(place.category);
    case "reduced":
      if (place.difficulty === "moderate" || place.difficulty === "challenging") return false;
      return place.category !== "passadicos" || place.difficulty === "easy";
  }
}

function fitsBudget(place: Place, budget: Budget): boolean {
  if (budget === "full") return true;
  const cost = getPlaceCost(place);
  if (budget === "economy") return cost !== null && cost <= ECONOMY_LIMIT;
  return cost === 0 && !isPartner(place);
}

function fitsWeather(place: Place, weather: Weather): boolean {
  if (weather === "rain") return isRainyDayPick(place);
  if (weather === "heat") return isShadeAndWaterPick(place) || !place.outdoors;
  return true;
}
interface Pool {
  radiusKm: number;
  activities: Place[];
  meals: Place[];
  snacks: Place[];
}

function buildPool(places: readonly Place[], request: PlanRequest): Pool {
  const pick = (radiusKm: number): Pool => {
    const near = places.filter((place) => distanceKm(request.origin, place) <= radiusKm);
    const activities = near.filter(
      (place) =>
        getPlaceTheme(place) !== "comercio" &&
        fitsCompany(place, request.company) &&
        fitsBudget(place, request.budget) &&
        fitsWeather(place, request.weather),
    );
    const sunny = request.weather === "sun";
    // Priority: 1) chosen parish, 2) chosen municipality, 3) surrounding places within radius.
    const localFirst = (list: Place[]) => {
      if (!request.municipality) return list;
      const inParish = request.parish
        ? list.filter((place) => place.municipality === request.municipality && matchesParish(place, request.parish))
        : [];
      const inParishIds = new Set(inParish.map((p) => p.id));
      const inMunicipality = list.filter(
        (place) => place.municipality === request.municipality && !inParishIds.has(place.id),
      );
      const outside = list.filter((place) => place.municipality !== request.municipality);
      return [...inParish, ...inMunicipality, ...outside];
    };
    const ordered = localFirst(shuffle(activities, request.seed, "activity"));
    return {
      radiusKm,
      activities: sunny ? [...ordered.filter((p) => p.outdoors), ...ordered.filter((p) => !p.outdoors)] : ordered,
      meals: request.budget === "free" ? [] : localFirst(shuffle(near.filter(isMealSpot), request.seed, "meal")),
      snacks: localFirst(shuffle(
        near.filter(
          (place) =>
            isSnackSpot(place) &&
            (place.businessType === "pastelaria"
              ? request.budget !== "free"
              : fitsBudget(place, request.budget) && fitsCompany(place, request.company)),
        ),
        request.seed,
        "snack",
      )),
    };
  };
  const close = pick(PLAN_RADIUS_KM);
  return close.activities.length >= 2 ? close : pick(WIDE_RADIUS_KM);
}

function stop(shape: "full" | "short", kind: StopKind, place: Place | null): PlanStop {
  const [start, end] = TIMES[shape][kind] ?? ["10:00", null];
  return { kind, start, end, place };
}

function candidatesFor(pool: Pool, request: PlanRequest, plan: DayPlan, index: number): Place[] {
  const target = plan.stops[index];
  if (!target) return [];
  const usedElsewhere = new Set(
    plan.stops.flatMap((item, position) => (position !== index && item.place ? [item.place.id] : [])),
  );
  const free = (list: readonly Place[]) => list.filter((place) => !usedElsewhere.has(place.id));
  if (target.kind === "lunch") return free(pool.meals);
  if (target.kind === "snack") return free(pool.snacks);
  if (target.kind === "main") return free(pool.activities.filter(isFullDayAttraction));
  const other = plan.stops.find((item, position) => position !== index && ["morning", "afternoon"].includes(item.kind));
  const spent = other?.place ? (getPlaceCost(other.place) ?? 0) : 0;
  return free(pool.activities).filter(
    (place) =>
      !isFullDayAttraction(place) &&
      (request.budget !== "economy" || spent + (getPlaceCost(place) ?? 0) <= ECONOMY_LIMIT),
  );
}

export function generatePlan(places: readonly Place[], request: PlanRequest): DayPlan {
  const pool = buildPool(places, request);
  const first = pool.activities[0];
  if (!first) return { stops: [], radiusKm: pool.radiusKm };

  const plan: DayPlan = { stops: [], radiusKm: pool.radiusKm };
  if (isFullDayAttraction(first)) {
    plan.stops.push(stop("full", "main", first));
    const snack = pool.snacks.find((place) => place.id !== first.id);
    if (snack) plan.stops.push(stop("full", "snack", snack));
    return plan;
  }

  plan.stops.push(stop("short", "morning", first), stop("short", "lunch", null));
  const nearFirst = pool.meals.find((place) => distanceKm(first, place) <= 15);
  plan.stops[1] = stop("short", "lunch", nearFirst ?? pool.meals[0] ?? null);
  plan.stops.push(stop("short", "afternoon", null));
  const afternoon = candidatesFor(pool, request, plan, 2)[0];
  if (afternoon) plan.stops[2] = stop("short", "afternoon", afternoon);
  else plan.stops.pop();
  const used = new Set(plan.stops.flatMap((item) => (item.place ? [item.place.id] : [])));
  const snack = pool.snacks.find((place) => !used.has(place.id));
  if (snack) plan.stops.push(stop("short", "snack", snack));
  return plan;
}

export function swapStop(places: readonly Place[], request: PlanRequest, plan: DayPlan, index: number): DayPlan {
  const target = plan.stops[index];
  if (!target) return plan;
  const candidates = candidatesFor(buildPool(places, request), request, plan, index);
  const current = target.place ? candidates.findIndex((place) => place.id === target.place?.id) : -1;
  const next = candidates[(current + 1) % (candidates.length || 1)];
  if (!next || next.id === target.place?.id) return plan;
  return { ...plan, stops: plan.stops.map((item, position) => (position === index ? { ...item, place: next } : item)) };
}

export const STOP_LABELS: Record<StopKind, BilingualText> = {
  main: { pt: "Dia inteiro", en: "All day" },
  morning: { pt: "Manhã", en: "Morning" },
  lunch: { pt: "Almoço Local", en: "Local Lunch" },
  afternoon: { pt: "Tarde", en: "Afternoon" },
  snack: { pt: "Lanche", en: "Snack" },
};

export const FREE_LUNCH_LABEL: BilingualText = {
  pt: "Almoço livre ou piquenique",
  en: "Picnic or lunch of your choice",
};

export function formatStopTime(item: PlanStop): string {
  return item.end ? `${item.start} – ${item.end}` : item.start;
}

export function buildRouteUrl(plan: DayPlan): string | null {
  const points = plan.stops.flatMap((item) => (item.place ? [`${item.place.lat},${item.place.lng}`] : []));
  const last = points[points.length - 1];
  const first = points[0];
  if (!first || !last) return null;
  const mapsBase = HTTPS_PREFIX + ["www", "google", "com"].join(".") + "/maps/";
  if (points.length === 1) return `${mapsBase}search/?api=1&query=${first}`;
  const params = new URLSearchParams({ api: "1", origin: first, destination: last, travelmode: "driving" });
  const middle = points.slice(1, -1);
  if (middle.length) params.set("waypoints", middle.join("|"));
  return `${mapsBase}dir/?${params.toString()}`;
}

export function buildPlanShareText(plan: DayPlan, label: string, lang: Language): string {
  const pt = lang === "pt";
  const lines = [pt ? `O meu plano Portugal365 — ${label}` : `My Portugal365 plan — ${label}`, ""];
  for (const item of plan.stops) {
    const title = `${formatStopTime(item)} · ${STOP_LABELS[item.kind][lang]}`;
    if (!item.place) {
      lines.push(`${title}: ${FREE_LUNCH_LABEL[lang]}`);
      continue;
    }
    lines.push(`${title}: ${item.place.name[lang]} (${item.place.municipality})`);
    lines.push(`${SITE_URL.replace(/\/$/, "")}${getPlacePath(item.place)}`);
  }
  const route = buildRouteUrl(plan);
  if (route) lines.push("", `${pt ? "Rota completa no Google Maps" : "Full route on Google Maps"}: ${route}`);
  lines.push(
    "",
    pt
      ? `Abre o Portugal365 para ver estacionamento, mapas e detalhes: ${SITE_URL}`
      : `Open Portugal365 for parking, maps and details: ${SITE_URL}`,
  );
  return lines.join("\n");
}
