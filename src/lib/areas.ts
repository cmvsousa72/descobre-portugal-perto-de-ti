import { NATIONAL_DISTRICTS } from "@/data/distritos";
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

export function getDistrictPage(districtId: string): { name: string; slug: string } | null {
  const page = DISTRICT_PAGES.find((district) => district.id === districtId);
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
  /** Address of its page: the view's slug, plus the district when two municipalities share it. */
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

/** Page slug of a municipality: "calheta" exists in Madeira and Açores, so those become "calheta-madeira". */
export function concelhoPageSlug(concelhoSlug: string, districtSlug: string, shared: boolean): string {
  return shared ? `${concelhoSlug}-${districtSlug}` : concelhoSlug;
}

/** View rows as municipality pages; `sharedSlugs` are the slugs more than one municipality uses. */
export function toSeoConcelhos(rows: readonly RawRow[], sharedSlugs?: ReadonlySet<string>): SeoConcelho[] {
  const seen = new Map<string, number>();
  for (const raw of rows) {
    const slug = text(raw["concelho_slug"]);
    seen.set(slug, (seen.get(slug) ?? 0) + 1);
  }
  const result: SeoConcelho[] = [];
  for (const raw of rows) {
    const name = text(raw["concelho"]);
    const slug = text(raw["concelho_slug"]);
    const district = text(raw["distrito"]);
    const districtSlug = text(raw["distrito_slug"]);
    if (!name || !slug || !district || !districtSlug) continue;
    const shared = sharedSlugs ? sharedSlugs.has(slug) : (seen.get(slug) ?? 0) > 1;
    result.push({
      name,
      slug: concelhoPageSlug(slug, districtSlug, shared),
      district,
      districtSlug,
      total: count(raw["total_locais"]),
      free: count(raw["total_gratuitos"]),
    });
  }
  return result;
}

// ---------------------------------------------------------------------------------------------
// Titles and descriptions
// ---------------------------------------------------------------------------------------------

function places(total: number): string {
  return total === 1 ? "1 local" : `${total} locais`;
}

function freeOnes(free: number): string {
  return free === 1 ? "1 gratuito" : `${free} gratuitos`;
}

/** "em Lisboa", "na Madeira", "nos Açores". */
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

/** A sentence cut at a word, for meta descriptions. */
export function clip(value: string, max = 158): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).replace(/[,;:.\s]+$/, "")}…`;
}

// ---------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------

async function seoRows(view: string, filters: ReadonlyArray<[string, string]>, order: string): Promise<RawRow[]> {
  if (!supabase) throw new Error("Base de dados indisponível");
  let query = supabase.from(view).select("*");
  for (const [column, value] of filters) query = query.eq(column, value);
  const { data, error } = await query.order(order, { ascending: true }).limit(1000).returns<RawRow[]>();
  if (error) throw new Error(`[${view}] ${error.message}`);
  return data ?? [];
}

export interface AreaPlacesPage {
  items: Place[];
  total: number;
}

/** One block of 24 places of a district (and municipality), by name, read from the unified view. */
export async function fetchAreaPlaces(district: string, municipality: string | null, offset: number): Promise<AreaPlacesPage> {
  if (!supabase) throw new Error("Base de dados indisponível");
  let query = supabase.from(PONTOS_VIEW).select("*", { count: "exact" }).eq("distrito", district);
  if (municipality) query = query.eq("concelho", municipality);
  const { data, error, count: total } = await query
    .order("nome", { ascending: true })
    .order("id", { ascending: true })
    .range(offset, offset + AREA_PAGE_SIZE - 1)
    .returns<RawRow[]>();
  if (error) throw new Error(`[${PONTOS_VIEW}] ${error.message}`);
  const rows = data ?? [];
  return { items: await hydratePoints(rows, supabaseFeedSource), total: total ?? rows.length };
}

export interface DistritoPageData {
  area: SeoDistrito;
  concelhos: SeoConcelho[];
  page: AreaPlacesPage;
}

export async function fetchDistritoPage(slug: string): Promise<DistritoPageData | null> {
  const area = (await seoRows(SEO_DISTRITOS_VIEW, [["distrito_slug", slug]], "distrito")).map(toSeoDistrito)[0];
  if (!area) return null;
  const [rows, page] = await Promise.all([
    seoRows(SEO_CONCELHOS_VIEW, [["distrito_slug", slug]], "concelho"),
    fetchAreaPlaces(area.name, null, 0),
  ]);
  return { area, concelhos: toSeoConcelhos(rows, await sharedSlugsOf(rows)), page };
}

/** Which of these rows' slugs another district also uses. */
async function sharedSlugsOf(rows: readonly RawRow[]): Promise<Set<string>> {
  const slugs = [...new Set(rows.map((row) => text(row["concelho_slug"])).filter(Boolean))];
  const shared = new Set<string>();
  if (!supabase || slugs.length === 0) return shared;
  const { data } = await supabase.from(SEO_CONCELHOS_VIEW).select("concelho_slug").in("concelho_slug", slugs).returns<RawRow[]>();
  const seen = new Set<string>();
  for (const row of data ?? []) {
    const slug = text(row["concelho_slug"]);
    if (seen.has(slug)) shared.add(slug);
    seen.add(slug);
  }
  return shared;
}

export interface ConcelhoPageData {
  /** null when the address names more than one municipality: `options` lists them. */
  area: SeoConcelho | null;
  options: SeoConcelho[];
  page: AreaPlacesPage;
}

const NO_PLACES: AreaPlacesPage = { items: [], total: 0 };

export async function fetchConcelhoPage(slug: string): Promise<ConcelhoPageData | null> {
  let matches = toSeoConcelhos(await seoRows(SEO_CONCELHOS_VIEW, [["concelho_slug", slug]], "distrito"));
  if (matches.length === 0) {
    // "calheta-madeira": the municipality slug followed by its district.
    for (const district of DISTRICT_PAGES) {
      if (!slug.endsWith(`-${district.slug}`)) continue;
      const base = slug.slice(0, -district.slug.length - 1);
      const found = toSeoConcelhos(await seoRows(SEO_CONCELHOS_VIEW, [["concelho_slug", base]], "distrito"));
      matches = found.filter((row) => row.districtSlug === district.slug);
      if (matches.length > 0) break;
    }
  }
  if (matches.length === 0) return null;
  const area = matches.length === 1 ? (matches[0] ?? null) : null;
  if (!area) return { area: null, options: matches, page: NO_PLACES };
  return { area, options: [], page: await fetchAreaPlaces(area.district, area.name, 0) };
}

/** Every district and municipality page, for the sitemap. */
export async function fetchAreaPaths(): Promise<string[]> {
  const [distritos, concelhos] = await Promise.all([
    seoRows(SEO_DISTRITOS_VIEW, [], "distrito_slug"),
    seoRows(SEO_CONCELHOS_VIEW, [], "concelho_slug"),
  ]);
  return [
    ...distritos.flatMap((row) => {
      const area = toSeoDistrito(row);
      return area ? [`/distrito/${area.slug}`] : [];
    }),
    ...toSeoConcelhos(concelhos).map((area) => `/concelho/${area.slug}`),
  ];
}

export interface LocalPageData {
  place: Place;
  /** The municipality page of this place, when the SEO view lists it. */
  municipality: { slug: string; name: string } | null;
}

/** A place by its slug: the unified view first, then the resources table for records the view leaves out. */
export async function fetchLocalPage(slug: string): Promise<LocalPageData | null> {
  if (!supabase) throw new Error("Base de dados indisponível");
  const { data, error } = await supabase.from(PONTOS_VIEW).select("*").eq("slug", slug).limit(1).returns<RawRow[]>();
  if (error) throw new Error(`[${PONTOS_VIEW}] ${error.message}`);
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
  const municipality = toSeoConcelhos(sameName).find((row) => row.district === text(raw["distrito"]));
  return { place, municipality: municipality ? { slug: municipality.slug, name: municipality.name } : null };
}
