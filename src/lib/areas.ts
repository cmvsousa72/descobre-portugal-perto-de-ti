import { DISTRICT_ALIASES, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { Place } from "@/data/place-types";
import { FEED_PAGE_SIZE, hydratePoints, supabaseFeedSource } from "@/lib/home-feed";
import { PONTOS_VIEW } from "@/lib/pontos-interesse";
import { fetchRecursoTuristicoBySlug } from "@/lib/recursos-turisticos";
import { supabase } from "@/lib/supabase";

/** SEO views: one row per district / municipality with its counters. */
export const SEO_DISTRITOS_VIEW = "vw_seo_distritos";
export const SEO_CONCELHOS_VIEW = "vw_seo_concelhos";
export const AREA_PAGE_SIZE = FEED_PAGE_SIZE;

type RawRow = Record<string, unknown>;

export function slugifyArea(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The 20 district and region pages, in the order of the region filter. */
export const DISTRICT_PAGES: ReadonlyArray<{ id: string; name: string; slug: string }> = NATIONAL_DISTRICTS.map(
  (district) => ({ id: district.id, name: district.label.pt, slug: slugifyArea(district.label.pt) }),
);

function findDistrictPage(value: string): (typeof DISTRICT_PAGES)[number] | null {
  const cleanSlug = slugifyArea(value);
  const alias = DISTRICT_ALIASES[cleanSlug.replace(/-/g, "_")];
  return DISTRICT_PAGES.find((district) => district.slug === cleanSlug || district.id === cleanSlug || district.id === alias) ?? null;
}

export function getDistrictPage(districtId: string): { name: string; slug: string } | null {
  const page = findDistrictPage(districtId);
  return page ? { name: page.name, slug: page.slug } : null;
}

export interface SeoDistrito {
  name: string;
  slug: string;
  total: number;
  free: number;
  municipalities: number;
}

export interface SeoConcelho {
  name: string;
  slug: string;
  district: string;
  districtSlug: string;
  total: number;
  free: number;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function count(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

export function toSeoDistrito(raw: RawRow): SeoDistrito | null {
  const name = text(raw["distrito"]);
  const slug = text(raw["distrito_slug"]);
  if (!name || !slug) return null;
  return {
    name,
    slug,
    total: count(raw["total_locais"]),
    free: count(raw["total_gratuitos"]),
    municipalities: count(raw["total_concelhos"]),
  };
}

export function concelhoPageSlug(concelhoSlug: string, districtSlug: string, shared: boolean): string {
  return shared ? `${concelhoSlug}-${districtSlug}` : concelhoSlug;
}

/** Aggregate aliases of the same administrative area before detecting homonyms. */
export function toSeoConcelhos(rows: readonly RawRow[], sharedSlugs?: ReadonlySet<string>): SeoConcelho[] {
  const merged = new Map<string, { name: string; slug: string; district: string; districtSlug: string; total: number; free: number }>();
  for (const raw of rows) {
    const name = text(raw["concelho"]);
    const slug = slugifyArea(text(raw["concelho_slug"]));
    const district = findDistrictPage(text(raw["distrito_slug"])) ?? findDistrictPage(text(raw["distrito"]));
    if (!name || !slug || !district) continue;
    const key = district.slug + "|" + slug;
    const previous = merged.get(key);
    merged.set(key, {
      name: previous?.name ?? name, slug, district: district.name, districtSlug: district.slug,
      total: (previous?.total ?? 0) + count(raw["total_locais"]),
      free: (previous?.free ?? 0) + count(raw["total_gratuitos"]),
    });
  }
  const districtsBySlug = new Map<string, Set<string>>();
  for (const area of merged.values()) {
    const set = districtsBySlug.get(area.slug) ?? new Set<string>();
    set.add(area.districtSlug);
    districtsBySlug.set(area.slug, set);
  }
  return [...merged.values()].map(area => ({ ...area, slug: concelhoPageSlug(area.slug, area.districtSlug,
    Boolean(sharedSlugs?.has(area.slug) || (districtsBySlug.get(area.slug)?.size ?? 0) > 1)) }));
}

function places(total: number): string {
  return total === 1 ? "1 local" : `${total} locais`;
}

function freeOnes(free: number): string {
  return free === 1 ? "1 gratuito" : `${free} gratuitos`;
}

export function inArea(slug: string, name: string): string {
  if (slug === "madeira") return "na Madeira";
  if (slug === "acores") return "nos Açores";
  return `em ${name}`;
}

export interface AreaSeo {
  title: string;
  description: string;
}

export function buildDistritoSeo(area: SeoDistrito): AreaSeo {
  const where = inArea(area.slug, area.name);
  const region = area.slug === "madeira" || area.slug === "acores" ? where : `no distrito de ${area.name}`;
  return {
    title: `O que visitar ${where}: ${places(area.total)}, ${freeOnes(area.free)} | Portugal365`,
    description: `Descobre ${places(area.total)} para visitar ${region}, ${freeOnes(area.free)}, em ${area.municipalities} concelhos: museus, monumentos, miradouros, praias, jardins e passadiços com horários, preços e mapa.`,
  };
}

export function buildConcelhoSeo(area: SeoConcelho): AreaSeo {
  return {
    title: `O que visitar em ${area.name}: ${places(area.total)}, ${freeOnes(area.free)} | Portugal365`,
    description: `Descobre ${places(area.total)} para visitar em ${area.name} (${area.district}), ${freeOnes(area.free)}: museus, monumentos, miradouros, praias, jardins e passadiços com horários, preços e mapa.`,
  };
}

export function clip(value: string, max = 158): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).replace(/[,;:.\s]+$/, "")}…`;
}

export function districtQueryValues(district: string): string[] {
  const known = findDistrictPage(district);
  const slug = known?.slug ?? slugifyArea(district);
  const values = [district, known?.name, known?.id, known?.slug, slug];
  if (slug === "madeira") {
    values.push("Madeira", "madeira", "Região Autónoma da Madeira", "Ilha da Madeira", "Porto Santo");
  }
  if (slug === "acores") {
    values.push("Açores", "acores", "Acores", "Região Autónoma dos Açores");
  }
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

/** Official municipality links when vw_seo_concelhos has no rows for a known district. */
export function fallbackDistrictConcelhos(districtId: string): SeoConcelho[] {
  const rows = NATIONAL_DISTRICTS.flatMap((district) =>
    district.municipalities.map((name) => ({
      distrito: district.label.pt,
      distrito_slug: slugifyArea(district.label.pt),
      concelho: name,
      concelho_slug: slugifyArea(name.replace(/\s*\([^)]*\)$/, "")),
      total_locais: 0,
      total_gratuitos: 0,
    })),
  );
  const district = findDistrictPage(districtId);
  return district ? toSeoConcelhos(rows).filter((row) => row.districtSlug === district.slug) : [];
}

async function seoRows(view: string, filters: ReadonlyArray<[string, string]>, order: string): Promise<RawRow[]> {
  if (!supabase) return [];
  let query = supabase.from(view).select("*");
  for (const [column, value] of filters) query = query.eq(column, value);
  const { data, error } = await query.order(order, { ascending: true }).limit(1000).returns<RawRow[]>();
  if (error) return [];
  return data ?? [];
}

export interface AreaPlacesPage {
  items: Place[];
  total: number;
}

export async function fetchAreaPlaces(district: string, municipality: string | null, offset: number): Promise<AreaPlacesPage> {
  if (!supabase) return { items: [], total: 0 };
  const districtValues = districtQueryValues(district);
  let query = supabase.from(PONTOS_VIEW).select("*", { count: "exact" }).in("distrito", districtValues);
  if (municipality) {
    const areaName = municipality.replace(/\s*\([^)]*\)$/, "");
    // Names come from the national register/view. Match capitalization aliases without mixing districts.
    const candidates = [...new Set([municipality, areaName])];
    query = candidates.length === 1 ? query.ilike("concelho", areaName) : query.or(candidates.map(name => `concelho.ilike."${name.replace(/["\\]/g, "")}"`).join(","));
  }
  const { data, error, count: total } = await query
    .order("nome", { ascending: true })
    .order("id", { ascending: true })
    .range(offset, offset + AREA_PAGE_SIZE - 1)
    .returns<RawRow[]>();
  if (error) return { items: [], total: 0 };
  const rows = data ?? [];
  return { items: await hydratePoints(rows, supabaseFeedSource), total: total ?? rows.length };
}
export interface DistritoPageData {
  area: SeoDistrito;
  concelhos: SeoConcelho[];
  page: AreaPlacesPage;
}

export async function fetchDistritoPage(slug: string): Promise<DistritoPageData | null> {
  const cleanSlug = slugifyArea(slug);
  const knownDistrict = findDistrictPage(cleanSlug);
  const fromView = (await seoRows(SEO_DISTRITOS_VIEW, [["distrito_slug", cleanSlug]], "distrito")).map(toSeoDistrito)[0];

  if (!fromView && !knownDistrict) return null;

  const districtName = fromView?.name ?? knownDistrict!.name;
  const [rows, page] = await Promise.all([
    seoRows(SEO_CONCELHOS_VIEW, [["distrito_slug", cleanSlug]], "concelho"),
    fetchAreaPlaces(districtName, null, 0),
  ]);

  const actual = toSeoConcelhos(rows, await sharedSlugsOf(rows));
  const known = knownDistrict ? fallbackDistrictConcelhos(knownDistrict.id) : [];
  const concelhos = [...actual, ...known.filter(item => !actual.some(row => row.slug === item.slug ||
    slugifyArea(row.name.replace(/\s*\([^)]*\)$/, "")) === slugifyArea(item.name.replace(/\s*\([^)]*\)$/, ""))))]
    .sort((a,b) => a.name.localeCompare(b.name, "pt"));
  const area: SeoDistrito = fromView ?? {
    name: districtName,
    slug: cleanSlug,
    total: page.total,
    free: page.items.filter((p) => p.type === "free").length,
    municipalities: concelhos.length,
  };

  return { area, concelhos, page };
}

async function sharedSlugsOf(rows: readonly RawRow[]): Promise<Set<string>> {
  const slugs = [...new Set(rows.map((row) => text(row["concelho_slug"])).filter(Boolean))];
  const shared = new Set<string>();
  if (!supabase || slugs.length === 0) return shared;
  const { data } = await supabase.from(SEO_CONCELHOS_VIEW).select("concelho_slug,distrito_slug").in("concelho_slug", slugs).returns<RawRow[]>();
  const seen = new Map<string, string>();
  for (const row of data ?? []) {
    const slug = text(row["concelho_slug"]);
    const district = findDistrictPage(text(row["distrito_slug"]))?.slug ?? text(row["distrito_slug"]);
    if (seen.has(slug) && seen.get(slug) !== district) shared.add(slug);
    seen.set(slug, district);
  }
  return shared;
}

export interface ConcelhoPageData {
  area: SeoConcelho | null;
  options: SeoConcelho[];
  page: AreaPlacesPage;
}

const NO_PLACES: AreaPlacesPage = { items: [], total: 0 };

export async function fetchConcelhoPage(slug: string): Promise<ConcelhoPageData | null> {
  let matches = toSeoConcelhos(await seoRows(SEO_CONCELHOS_VIEW, [["concelho_slug", slug]], "distrito"));
  if (matches.length === 0) {
    for (const district of DISTRICT_PAGES) {
      if (!slug.endsWith(`-${district.slug}`)) continue;
      const base = slug.slice(0, -district.slug.length - 1);
      const found = toSeoConcelhos(await seoRows(SEO_CONCELHOS_VIEW, [["concelho_slug", base]], "distrito"));
      matches = found.filter((row) => row.districtSlug === district.slug).map(row=>({...row,slug}));
      if (matches.length > 0) break;
    }
  }
  if (matches.length === 0) {
    matches = DISTRICT_PAGES.flatMap((district) => fallbackDistrictConcelhos(district.id)).filter((area) => area.slug === slug);
  }
  if (matches.length === 0) return null;
  const area = matches.length === 1 ? (matches[0] ?? null) : null;
  if (!area) return { area: null, options: matches, page: NO_PLACES };
  return { area, options: [], page: await fetchAreaPlaces(area.district, area.name, 0) };
}

export async function fetchAreaPaths(): Promise<string[]> {
  const concelhos = await seoRows(SEO_CONCELHOS_VIEW, [], "concelho_slug");
  const districtPaths = DISTRICT_PAGES.map((d) => `/distrito/${d.slug}`);
  return [
    ...districtPaths,
    ...toSeoConcelhos(concelhos).filter(area=>area.total>0).map((area) => `/concelho/${area.slug}`),
  ];
}

export interface LocalPageData {
  place: Place;
  municipality: { slug: string; name: string } | null;
}

export async function fetchLocalPage(slug: string): Promise<LocalPageData | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(PONTOS_VIEW).select("*").eq("slug", slug).limit(1).returns<RawRow[]>();
  if (error) return null;
  const raw = data?.[0];
  if (!raw) {
    const place = await fetchRecursoTuristicoBySlug(slug);
    return place ? { place, municipality: null } : null;
  }
  const [hydrated, sameName] = await Promise.all([
    hydratePoints([raw], supabaseFeedSource),
    seoRows(SEO_CONCELHOS_VIEW, [["concelho", text(raw["concelho"])]], "distrito").catch(() => []),
  ]);
  const place = hydrated[0];
  if (!place) return null;
  const municipality = toSeoConcelhos(sameName).find((row) => row.districtSlug === findDistrictPage(text(raw["distrito"]))?.slug);
  return { place, municipality: municipality ? { slug: municipality.slug, name: municipality.name } : null };
}
