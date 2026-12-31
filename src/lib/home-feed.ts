import {
  NATIONAL_DISTRICTS,
  RECURSO_CATEGORIES,
  RECURSO_CATEGORY_ALIASES,
  SUBTYPE_LABELS,
  getNationalDistrictForMunicipality,
} from "@/data/distritos";
import type { Place } from "@/data/place-types";
import { DISTRICTS, THEMES } from "@/data/places";
import { mapComercioLocalToPlace, type ComercioLocalRow } from "@/lib/comercio-local";
import { getMunicipalityCoords } from "@/lib/concelhos";
import { fetchActiveEmpresasAsPlaces } from "@/lib/empresas-feed";
import {
  applyFairRotation,
  distanceKm,
  duplicateKey,
  getPlacesWithinRadius,
  isFreeAccess,
  isPartner,
  matchesQuery,
  mergeDuplicatePlaces,
  NEARBY_RADIUS_KM,
  rotationOrder,
  sortByProximity,
  type ContextChip,
  type Coordinates,
  type NearbyPlace,
} from "@/lib/place-meta";
import { DEFAULT_FILTERS, filterPlaces, type IntentFilter, type PlaceFilterState } from "@/lib/places-filter";
import { fetchMiradouroTipos, normalizePontoRow, PONTOS_VIEW } from "@/lib/pontos-interesse";
import {
  mapRecursoTuristicoToPlace,
  normalizeRecursoRow,
  PRICE_FREE_PATTERN,
  PRICE_KNOWN_PATTERN,
} from "@/lib/recursos-turisticos";
import { supabase } from "@/lib/supabase";
import { mapGygToPlace, type GygRow } from "@/lib/gyg-feed";
import { DISCOVERY_KINDS, type DiscoveryKind } from "@/lib/place-meta";
import { isBusinessCategory } from "@/lib/business-categories";
import { usesLegacyMiradouroType, usesRecursoDetails } from "@/lib/inventory-origin";

export const FEED_PAGE_SIZE = 24;

type RawRow = Record<string, unknown>;

const CACHE_TTL_MS = 5 * 60 * 1000;
const memCache = new Map<string, { expiresAt: number; value: unknown }>();

async function cached<T>(key: string, loader: () => Promise<T>, ttlMs = CACHE_TTL_MS): Promise<T> {
  const now = Date.now();
  const hit = memCache.get(key);
  if (hit && hit.expiresAt > now) return hit.value as T;
  const value = await loader();
  memCache.set(key, { expiresAt: now + ttlMs, value });
  if (memCache.size > 250) {
    const firstKey = memCache.keys().next().value;
    if (firstKey) memCache.delete(firstKey);
  }
  return value;
}

export interface FeedRequest {
  filters: PlaceFilterState;
  offset: number;
  limit: number;
  seed: number;
  coords: Coordinates | null;
  now: string | null;
  all: boolean;
}

export interface FeedPage {
  items: Place[];
  total: number;
}

export const EMPTY_FEED_PAGE: FeedPage = { items: [], total: 0 };

interface Box {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface RowWhere {
  categorias: readonly string[];
  distritos?: readonly string[];
  concelhos?: readonly string[];
  free?: boolean;
  excludeSlugs?: readonly string[];
  words?: readonly string[];
  box?: Box;
}

export type ComercioWhere = Pick<RowWhere, "distritos" | "concelhos" | "box">;

export interface FeedSource {
  empresas(): Promise<Place[]>;
  gyg?(): Promise<Place[]>;
  viewPage(where: RowWhere, offset: number, limit: number): Promise<{ rows: RawRow[]; count: number }>;
  viewAll(where: RowWhere, light: boolean): Promise<RawRow[]>;
  mapRows(where: RowWhere): Promise<RawRow[] | null>;
  recursoRows(slugs: readonly string[]): Promise<RawRow[]>;
  recursoRowsAll(where: RowWhere): Promise<RawRow[]>;
  legacyParishes?(rows: readonly RawRow[]): Promise<Map<string,string>>;
  miradouroTipos(slugs: readonly string[] | null): Promise<Record<string, string>>;
  comercioSlugs(where: ComercioWhere): Promise<string[]>;
  comercioBySlugs(slugs: readonly string[]): Promise<Place[]>;
  comercioAll(where: ComercioWhere): Promise<Place[]>;
}

function samplePlace(categoria: string, subtipo?: string): Place | null {
  const row = normalizeRecursoRow({
    slug: "x",
    nome: "x",
    categoria,
    distrito: "lisboa",
    concelho: "",
    latitude: 0,
    longitude: 0,
    estado_funcionamento: "ativo",
    ...(subtipo ? { subtipo } : {}),
  });
  return row ? mapRecursoTuristicoToPlace(row) : null;
}

export const VIEW_CATEGORY_VALUES: ReadonlyArray<{ value: string; sample: Place }> = (() => {
  const byValue = new Map<string, Place>();
  const add = (value: string, categoria: string, subtipo?: string) => {
    const sample = samplePlace(categoria, subtipo);
    if (sample) byValue.set(value, sample);
  };
  for (const [alias, id] of Object.entries(RECURSO_CATEGORY_ALIASES)) add(alias, id);
  for (const category of RECURSO_CATEGORIES) add(category.id, category.id);
  for (const subtipo of Object.keys(SUBTYPE_LABELS.monumentos)) add(subtipo, "monumentos", subtipo);
  return [...byValue].map(([value, sample]) => ({ value, sample }));
})();

const COMERCIO_SAMPLE = mapComercioLocalToPlace({
  slug: "x",
  nome: "x",
  tipo: "restaurante",
  distrito: "lisboa",
  concelho: "Lisboa",
  morada: null,
  latitude: 0,
  longitude: 0,
  descricao_pt: null,
  descricao_en: null,
  website: null,
  fonte: null,
  foto_capa: null,
});

function categoryOnly(filters: PlaceFilterState, intent: IntentFilter): PlaceFilterState {
  return {
    ...DEFAULT_FILTERS,
    intent,
    theme: filters.theme,
    context: filters.context === "now" ? null : filters.context,
  };
}

export function viewCategoriesFor(filters: PlaceFilterState): string[] {
  const only = categoryOnly(filters, filters.intent === "partners" ? "partners" : "all");
  return VIEW_CATEGORY_VALUES.filter(({ sample }) => filterPlaces([sample], only).length > 0).map(
    ({ value }) => value,
  );
}

function wantsComercio(filters: PlaceFilterState): boolean {
  return COMERCIO_SAMPLE !== null && filterPlaces([COMERCIO_SAMPLE], categoryOnly(filters, filters.intent)).length > 0;
}

export function freeCondition(): string {
  const open = VIEW_CATEGORY_VALUES.filter(({ sample }) => isFreeAccess(sample)).map(({ value }) => value);
  return (
    `preco_entrada.imatch."${PRICE_FREE_PATTERN}",` +
    `and(categoria.in.(${open.join(",")}),or(preco_entrada.is.null,preco_entrada.not.imatch."${PRICE_KNOWN_PATTERN}"))`
  );
}

function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function queryWords(query: string): string[] {
  return plain(query).split(/\s+/).filter(Boolean);
}

export function wordCondition(word: string): string | null {
  const stem = plain(word).replace(/s$/, "");
  if (stem.length < 2) return null;
  const pattern = `*${stem.replace(/[^b-df-hj-np-tv-z0-9]|c/g, "_")}*`;
  const categories = VIEW_CATEGORY_VALUES.filter(({ sample }) => matchesQuery(sample, word)).map(({ value }) => value);
  const columns = ["nome", "descricao", "concelho", "distrito", "subtipo"].map((column) => `${column}.ilike.${pattern}`);
  return [...columns, ...(categories.length ? [`categoria.in.(${categories.join(",")})`] : [])].join(",");
}

function savedMunicipalityNames(municipality: string): string[] {
  return [...new Set([municipality, municipality.replace(/\s*\([^)]*\)$/, "")])];
}
interface FeedPlan {
  paged: boolean;
  now: Date;
  view: RowWhere | null;
  comercio: ComercioWhere | null;
}

export function planFeed(request: FeedRequest, box?: Box): FeedPlan {
  const filters = request.filters;
  let distritos: string[] | undefined;
  let expressible = true;
  const ofMunicipality =
    filters.municipality === "all" ? undefined : getNationalDistrictForMunicipality(filters.municipality);
  if (ofMunicipality) distritos = [ofMunicipality];
  if (filters.district !== "all") {
    const national = NATIONAL_DISTRICTS.some((district) => district.id === filters.district);
    if (!national || (ofMunicipality && ofMunicipality !== filters.district)) expressible = false;
    else distritos = [filters.district];
  }
  const area: ComercioWhere = {
    ...(distritos ? { distritos } : {}),
    ...(filters.municipality === "all" ? {} : { concelhos: savedMunicipalityNames(filters.municipality) }),
    ...(box ? { box } : {}),
  };
  const words = queryWords(filters.query);
  const categorias = viewCategoriesFor(filters);
  return {
    paged:
      filters.intent === "free" && !filters.kinds &&
      !request.all &&
      !request.coords &&
      filters.context !== "now" &&
      filters.parish === "all" &&
      (!filters.commercialCategory || filters.commercialCategory === "all") &&
      words.length === 0 &&
      expressible,
    now: request.now ? new Date(request.now) : new Date(0),
    view:
      categorias.length > 0
        ? { ...area, categorias, ...(filters.intent === "free" ? { free: true } : {}), ...(words.length ? { words } : {}) }
        : null,
    comercio: wantsComercio(filters) ? area : null,
  };
}

const RECURSOS_TABLE = "recursos_turisticos";
const VIEW_LIGHT_COLUMNS =
  "id, origem_tabela, nome, slug, categoria, subtipo, classificacao, distrito, concelho, latitude, longitude, horarios, preco_entrada, fonte_oficial, imagem_url";
export const MAP_VIEW = "vw_mapa_pontos_interesse";
const READ_CHUNK = 1000;

interface Filterable {
  in(column: string, values: readonly string[]): this;
  neq(column: string, value: string): this;
  or(filters: string): this;
  not(column: string, operator: string, value: string | null): this;
  gte(column: string, value: number): this;
  lte(column: string, value: number): this;
}

function applyArea<Q extends Filterable>(query: Q, where: ComercioWhere, districtValues: (id: string) => string[]): Q {
  let next = query;
  if (where.distritos) next = next.in("distrito", where.distritos.flatMap(districtValues));
  if (where.concelhos) next = next.in("concelho", where.concelhos);
  if (where.box) {
    next = next
      .gte("latitude", where.box.minLat)
      .lte("latitude", where.box.maxLat)
      .gte("longitude", where.box.minLng)
      .lte("longitude", where.box.maxLng);
  }
  return next;
}

function inventoryDistrictValues(id: string): string[] {
  const label = NATIONAL_DISTRICTS.find((district) => district.id === id)?.label.pt;
  if (id === "madeira") {
    return ["Madeira", "madeira", "Região Autónoma da Madeira", "Ilha da Madeira", "Porto Santo"];
  }
  if (id === "acores") {
    return ["Açores", "acores", "Acores", "Região Autónoma dos Açores", "São Miguel", "Terceira", "Faial", "Pico"];
  }
  return label ? [label, id] : [id];
}

function requirePhoto<Q extends Filterable>(query: Q, column = "imagem_url"): Q {
  return query.not(column, "is", null).neq(column, "").not(column, "ilike", "%unsplash.com%");
}

function applyRowWhere<Q extends Filterable>(query: Q, where: RowWhere, withPhoto = true): Q {
  let next = applyArea(query, where, inventoryDistrictValues)
    .in("categoria", where.categorias)
    .not("latitude", "is", null)
    .not("longitude", "is", null);
  if (withPhoto) next = requirePhoto(next);
  if (where.free) next = next.or(freeCondition());
  if (where.excludeSlugs?.length) next = next.not("slug", "in", `(${where.excludeSlugs.join(",")})`);
  for (const word of where.words ?? []) {
    const condition = wordCondition(word);
    if (condition) next = next.or(condition);
  }
  return next;
}

async function readInventory(
  table: string,
  columns: string,
  where: RowWhere,
  range: { offset: number; limit: number } | null,
): Promise<{ rows: RawRow[]; count: number } | null> {
  if (!supabase) return { rows: [], count: 0 };
  const client = supabase;
  const query = (head: boolean) => {
    const selected = client.from(table).select(columns, { count: "exact", head });
    const active = table === RECURSOS_TABLE ? selected.eq("estado_funcionamento", "ativo") : selected;
    return applyRowWhere(active, where, table !== MAP_VIEW);
  };
  const page = (offset: number, limit: number) =>
    query(false)
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1)
      .returns<RawRow[]>();

  if (range) {
    const { data, error, count } = await page(range.offset, range.limit);
    if (!error) return { rows: data ?? [], count: count ?? data?.length ?? 0 };
    const total = await query(true);
    return total.error ? null : { rows: [], count: total.count ?? 0 };
  }
  const rows: RawRow[] = [];
  for (let offset = 0; offset < 50 * READ_CHUNK; offset += READ_CHUNK) {
    const { data, error } = await page(offset, READ_CHUNK);
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < READ_CHUNK) break;
  }
  return { rows, count: rows.length };
}

async function readPoints(columns: string, where: RowWhere, range: { offset: number; limit: number } | null) {
  return (
    (await readInventory(PONTOS_VIEW, columns, where, range)) ??
    (await readInventory(RECURSOS_TABLE, "*", where, range)) ?? { rows: [], count: 0 }
  );
}

const COMERCIO_TABLE = "comercio_local_sugestoes";

function withComercioPhoto<Q extends Filterable>(query: Q): Q {
  const securePrefix = ["https", "://"].join("");
  return query.or(`imagem_url.like.${securePrefix}*,foto_capa.like.${securePrefix}*`);
}
const NATIONAL_IDS = NATIONAL_DISTRICTS.map((district) => district.id as string);

function comercioQuery(columns: string, where: ComercioWhere) {
  if (!supabase) return null;
  const base = withComercioPhoto(supabase.from(COMERCIO_TABLE).select(columns).eq("estado", "ativo"));
  return applyArea(base, { ...where, distritos: where.distritos ?? NATIONAL_IDS }, (id) => [id])
    .not("latitude", "is", null)
    .not("longitude", "is", null)
    .order("slug", { ascending: true })
    .limit(5000);
}

function comercioPlaces(rows: readonly RawRow[] | null): Place[] {
  return (rows ?? [])
    .map((row) => mapComercioLocalToPlace(row as unknown as ComercioLocalRow))
    .filter((place): place is Place => place !== null && place.image !== "");
}

export const supabaseFeedSource: FeedSource = {
  gyg: () => cached("gyg:active", async () => {
    if (!supabase) return [];
    const rows: GygRow[] = [];
    for (let offset=0;;offset+=500) {
      const {data,error}=await supabase.from("gyg_tours").select("titulo,slug,descricao,distrito,concelho,preco_desde,duracao,foto_url,affiliate_url").eq("ativo",true).order("slug").range(offset,offset+499);
      if (error) return [];
      rows.push(...(data??[]) as GygRow[]);
      if ((data?.length??0)<500) break;
    }
    return rows.map(mapGygToPlace).filter((place):place is Place=>place!==null);
  }),
  empresas: () =>
    cached("empresas:active", () =>
      fetchActiveEmpresasAsPlaces()
        .then((places) => places.filter((place) => place.image !== ""))
        .catch(() => []),
    ),
  viewPage: (where, offset, limit) => readPoints("*", where, { offset, limit }),
  viewAll: async (where, light) => (await readPoints(light ? VIEW_LIGHT_COLUMNS : "*", where, null)).rows,
  mapRows: async (where) =>
    cached(`map:${JSON.stringify(where)}`, async () => {
      const res = await readInventory(MAP_VIEW, "*", where, null);
      if (!res || res.rows.length === 0) return null;
      return res.rows;
    }),
  async recursoRows(slugs) {
    if (!supabase || slugs.length === 0) return [];
    const { data, error } = await supabase.from(RECURSOS_TABLE).select("*").in("slug", [...slugs]).returns<RawRow[]>();
    return error ? [] : (data ?? []);
  },
  recursoRowsAll: async (where) => (await readInventory(RECURSOS_TABLE, "*", where, null))?.rows ?? [],
  async legacyParishes(rows) {
    const result=new Map<string,string>();
    if(!supabase)return result;
    for(const [table,origin] of [["monumentos","monumento"],["miradouros","miradouro"]] as const){
      const slugs=rows.filter(row=>row["origem_tabela"]===origin).map(slugOf).filter(Boolean);
      for(let offset=0;offset<slugs.length;offset+=100){
        const {data,error}=await supabase.from(table).select("slug,freguesia").in("slug",slugs.slice(offset,offset+100));
        if(error)continue;
        for(const row of data??[])if(typeof row.freguesia==="string"&&row.freguesia.trim())result.set(origin+":"+row.slug,row.freguesia.trim());
      }
    }
    return result;
  },
  miradouroTipos: (slugs) =>
    slugs === null ? cached("miradouros:tipos:all", () => fetchMiradouroTipos(null)) : fetchMiradouroTipos(slugs),
  async comercioSlugs(where) {
    return cached(`comercio:slugs:${JSON.stringify(where)}`, async () => {
      const { data, error } = (await comercioQuery("slug", where)?.returns<RawRow[]>()) ?? { data: null, error: null };
      return error ? [] : (data ?? []).flatMap((row) => (typeof row["slug"] === "string" ? [row["slug"]] : []));
    });
  },
  async comercioBySlugs(slugs) {
    if (!supabase || slugs.length === 0) return [];
    const { data, error } = await withComercioPhoto(
      supabase.from(COMERCIO_TABLE).select("*").eq("estado", "ativo").in("slug", [...slugs]),
    )
      .returns<RawRow[]>();
    return error ? [] : comercioPlaces(data);
  },
  async comercioAll(where) {
    return cached(`comercio:all:${JSON.stringify(where)}`, async () => {
      const { data, error } = (await comercioQuery("*", where)?.returns<RawRow[]>()) ?? { data: null, error: null };
      return error ? [] : comercioPlaces(data);
    });
  },
};

function slugOf(raw: RawRow): string {
  return typeof raw["slug"] === "string" ? raw["slug"] : "";
}

function mapPoints(
  rows: readonly RawRow[],
  tipos: Readonly<Record<string, string>>,
  full: ReadonlyMap<string, RawRow>,
): Place[] {
  const places: Place[] = [];
  for (const raw of rows) {
    const tipo = usesLegacyMiradouroType(raw) ? tipos[slugOf(raw)] : undefined;
    const row = normalizePontoRow(tipo ? { ...raw, subtipo: tipo } : raw);
    if (!row) continue;
    const tableRow = usesRecursoDetails(raw, row.categoria) ? full.get(row.slug) : undefined;
    const complete = tableRow ? normalizeRecursoRow({ ...tableRow, imagem_url: raw["imagem_url"] }) : null;
    places.push(mapRecursoTuristicoToPlace(complete ?? row));
  }
  return places;
}

function bySlug(rows: readonly RawRow[]): Map<string, RawRow> {
  return new Map(rows.map((row) => [slugOf(row), row]));
}

function isMiradouro(raw: RawRow): boolean {
  return usesLegacyMiradouroType(raw);
}

export async function hydratePoints(rows: readonly RawRow[], source: FeedSource): Promise<Place[]> {
  if (rows.length === 0) return [];
  const [full, tipos] = await Promise.all([
    source.recursoRows(rows.filter((row) => usesRecursoDetails(row)).map(slugOf)),
    source.miradouroTipos(rows.filter(isMiradouro).map(slugOf)),
  ]);
  return mapPoints(rows, tipos, bySlug(full));
}

async function completeResources(places: readonly Place[], source: FeedSource): Promise<Place[]> {
  const slugs = places.flatMap((place) => (place.id.startsWith("recurso:") && place.inventory ? [place.inventory.slug] : []));
  if (slugs.length === 0) return [...places];
  const full = bySlug(await source.recursoRows(slugs));
  return places.map((place) => {
    const raw = place.id.startsWith("recurso:") && place.inventory ? full.get(place.inventory.slug) : undefined;
    const row = raw ? normalizeRecursoRow(raw) : null;
    return row ? { ...mapRecursoTuristicoToPlace(row), image: place.image } : place;
  });
}
const MAX_NEARBY_USER_KM = 65;

async function readMatches(
  request: FeedRequest,
  plan: FeedPlan,
  source: FeedSource,
  pins = false,
): Promise<Place[]> {
  const { filters } = request;
  // The compatibility view has no freguesia column. For a text search hydrate the scoped inventory before final matching, so parish-only matches cannot disappear at the SQL prefilter.
  const hasText = Boolean(plan.view?.words?.length);
  const view = hasText && plan.view ? { ...plan.view, words: undefined } : plan.view;
  const light = pins && filters.context !== "now" && filters.parish === "all" && !hasText;
  const [empresas, rows, tipos, comercio, full, gyg] = await Promise.all([
    source.empresas(),
    view
      ? light
        ? source.mapRows(view).then((points) => points ?? source.viewAll(view, false))
        : source.viewAll(view, false)
      : [],
    view?.categorias.includes("miradouros") ? source.miradouroTipos(null) : {},
    plan.comercio ? source.comercioAll(plan.comercio) : [],
    view && (filters.context === "now" || filters.parish !== "all" || hasText) ? source.recursoRowsAll(view) : [],
    filters.intent !== "free" && (!filters.kinds || filters.kinds.includes("activities")) && (filters.theme === "all" || filters.theme === "atividades") && filters.parish === "all" ? source.gyg?.() ?? [] : [],
  ]);
  const legacy=(view&&(hasText||filters.parish!=="all")&&source.legacyParishes)?await source.legacyParishes(rows):new Map<string,string>();
  const enriched=rows.map(row=>{const parish=legacy.get(String(row["origem_tabela"])+":"+slugOf(row));return parish?{...row,freguesia:parish}:row;});
  const all = mergeDuplicatePlaces([...empresas, ...mapPoints(enriched, tipos, bySlug(full)), ...comercio, ...gyg]);
  const box = view?.box ?? plan.comercio?.box;
  const within = box ? all.filter(place=>place.lat>=box.minLat && place.lat<=box.maxLat && place.lng>=box.minLng && place.lng<=box.maxLng) : all;
  const matching = filterPlaces(within, filters, plan.now);
  if (!request.coords) {
    const rotated = applyFairRotation(matching, request.seed);
    // Keep booking offers discoverable without displacing the free-first default.
    if (filters.intent !== "free" && filters.theme === "all") {
      const offers = rotated.filter(place=>place.id.startsWith("gyg:"));
      const ordinary = rotated.filter(place=>!place.id.startsWith("gyg:"));
      const mixed: Place[] = [];
      let i=0;
      for(const [index,place] of ordinary.entries()) {
        mixed.push(place);
        if((index+1)%3===0 && i<offers.length) mixed.push(offers[i++]!);
      }
      return [...mixed,...offers.slice(i)];
    }
    return rotated;
  }

  const sorted = sortByProximity(matching, request.coords);
  if (filters.district !== "all" || filters.municipality !== "all") {
    return sorted;
  }

  const within65 = sorted.filter((place) => distanceKm(request.coords!, place) <= MAX_NEARBY_USER_KM);
  if (within65.length >= 6) return within65;

  const within120 = sorted.filter((place) => distanceKm(request.coords!, place) <= 120);
  return within120.length > 0 ? within120 : sorted.slice(0, 24);
}

async function resolveDeduplicatedHeads(source: FeedSource, hasView: boolean): Promise<{ guide: Place[]; exclude: string[] }> {
  return cached(`feed:heads:${hasView ? "1" : "0"}`, async () => {
    const guide = mergeDuplicatePlaces(await source.empresas());
    if (!hasView || guide.length === 0) return { guide, exclude: [] };
    const concelhos = [...new Set(guide.flatMap((place) => savedMunicipalityNames(place.municipality)))];
    const candidates = mapPoints(
      await source.viewAll({ categorias: VIEW_CATEGORY_VALUES.map(({ value }) => value), concelhos }, true),
      {},
      new Map(),
    );
    const keys = new Set(guide.map(duplicateKey));
    const duplicates = candidates.filter((place) => keys.has(duplicateKey(place)));
    const exclude = duplicates.flatMap((place) => (place.inventory ? [place.inventory.slug] : []));
    const heads = mergeDuplicatePlaces([...guide, ...duplicates]).slice(0, guide.length);
    return { guide: heads, exclude };
  });
}

async function readPage(request: FeedRequest, plan: FeedPlan, source: FeedSource): Promise<FeedPage> {
  const { filters, offset, limit, seed } = request;
  const { guide, exclude } = await resolveDeduplicatedHeads(source, Boolean(plan.view));
  const heads = filterPlaces(guide, filters, plan.now);

  const headCount = heads.length;
  const viewOffset = Math.max(0, offset - headCount);
  const [points, comercioSlugs] = await Promise.all([
    plan.view
      ? source.viewPage({ ...plan.view, ...(exclude.length ? { excludeSlugs: exclude } : {}) }, viewOffset, limit)
      : { rows: [], count: 0 },
    plan.comercio ? source.comercioSlugs(plan.comercio) : [],
  ]);
  const viewCount = points.count;
  const total = headCount + viewCount + comercioSlugs.length;

  const headById = new Map(heads.map((place) => [place.id, place]));
  const headPartnerSlots = heads.flatMap((place, index) => (isPartner(place) ? [index] : []));
  const rotated = rotationOrder(
    [...headPartnerSlots.map((index) => heads[index]!.id), ...comercioSlugs.map((slug) => `comercio:${slug}`)],
    seed,
  );
  const slotOfHead = new Map(headPartnerSlots.map((index, slot) => [index, slot]));

  const window: Array<{ place: Place } | { row: RawRow } | { id: string }> = [];
  for (let index = offset; index < Math.min(offset + limit, total); index += 1) {
    if (index < headCount) {
      const slot = slotOfHead.get(index);
      const id = slot === undefined ? undefined : rotated[slot];
      window.push(id ? { id } : { place: heads[index]! });
    } else if (index < headCount + viewCount) {
      const row = points.rows[index - headCount - viewOffset];
      if (row) window.push({ row });
    } else {
      const id = rotated[headPartnerSlots.length + index - headCount - viewCount];
      if (id) window.push({ id });
    }
  }

  const rows = window.flatMap((entry) => ("row" in entry ? [entry.row] : []));
  const needed = window.flatMap((entry) =>
    "id" in entry && !headById.has(entry.id) ? [entry.id.replace("comercio:", "")] : [],
  );
  const [pointPlaces, comercio] = await Promise.all([hydratePoints(rows, source), source.comercioBySlugs(needed)]);
  const pointBySlug = new Map(pointPlaces.map((place) => [place.inventory?.slug ?? "", place]));
  const comercioById = new Map(comercio.map((place) => [place.id, place]));

  const items = window.flatMap((entry) => {
    if ("place" in entry) return [entry.place];
    const place = "row" in entry ? pointBySlug.get(slugOf(entry.row)) : (headById.get(entry.id) ?? comercioById.get(entry.id));
    return place ? [place] : [];
  });
  return { items, total };
}

export async function fetchHomeFeedPage(
  request: FeedRequest,
  source: FeedSource = supabaseFeedSource,
): Promise<FeedPage> {
  const plan = planFeed(request);
  if (plan.paged) return readPage(request, plan, source);
  const matches = await readMatches(request, plan, source, request.all);
  if (request.all) return { items: matches, total: matches.length };
  const page = matches.slice(request.offset, request.offset + request.limit);
  const items = request.filters.context === "now" ? page : await completeResources(page, source);
  return { items, total: matches.length };
}

const NEARBY_BOX_DEGREES = 0.27;

export async function fetchNearbyFeed(
  request: Pick<FeedRequest, "filters" | "seed" | "now"> & { coords?: Coordinates | null; excludeIds: readonly string[] },
  source: FeedSource = supabaseFeedSource,
): Promise<NearbyPlace[]> {
  const origin = request.coords ?? getMunicipalityCoords(request.filters.municipality);
  if (!origin) return [];
  const filters: PlaceFilterState = { ...request.filters, district: "all", municipality: "all", parish: "all" };
  const lngDegrees = NEARBY_BOX_DEGREES / Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180));
  const box: Box = {
    minLat: origin.lat - NEARBY_BOX_DEGREES,
    maxLat: origin.lat + NEARBY_BOX_DEGREES,
    minLng: origin.lng - lngDegrees,
    maxLng: origin.lng + lngDegrees,
  };
  const around: FeedRequest = { filters, offset: 0, limit: 0, seed: request.seed, coords: null, now: request.now, all: true };
  const matches = await readMatches(around, planFeed(around, box), source);
  const excluded = new Set(request.excludeIds);
  // Recheck the final coordinates after completing the original tables, not just the view.
  const shortlist = getPlacesWithinRadius(matches, origin, excluded, NEARBY_RADIUS_KM, 60);
  const complete = await completeResources(shortlist.map(item => item.place), source);
  return getPlacesWithinRadius(complete, origin, excluded);
}

export async function fetchParishesForArea(district: string, municipality: string): Promise<string[]> {
  if (!supabase) return [];
  return cached(`parishes:${district}:${municipality}`, async () => {
    if (!supabase) return [];
    const client=supabase;
    const unique=new Set<string>();
    const tables=["recursos_turisticos","monumentos","miradouros","empresas"];
    await Promise.all(tables.map(async table=>{
      let query=client.from(table).select("freguesia").not("freguesia","is",null).neq("freguesia","");
      query=table==="empresas"?query.eq("estado","ativo"):query.eq("estado_funcionamento","ativo");
      if(district!=="all")query=query.in("distrito",inventoryDistrictValues(district));
      if(municipality!=="all")query=query.in("concelho",savedMunicipalityNames(municipality));
      for(let offset=0;;offset+=500){
        const {data,error}=await query.order("id").range(offset,offset+499).returns<Array<{freguesia:string|null}>>();
        // Paid business parish is optional during the compatibility period.
        if(error||!data)break;
        for(const row of data){const clean=(row.freguesia??"").trim();if(clean)unique.add(clean);}
        if(data.length<500)break;
      }
    }));
    return [...unique].sort((a, b) => a.localeCompare(b, "pt"));
  });
}

const DISTRICT_IDS: readonly string[] = [...DISTRICTS, ...NATIONAL_DISTRICTS].map((district) => district.id);
const CONTEXT_CHIPS: readonly ContextChip[] = ["now", "rain", "shade", "kids"];
const INTENTS: readonly IntentFilter[] = ["all", "free", "partners"];

export function sanitizeFilters(raw: {
  query: string;
  district: string;
  municipality: string;
  parish?: string;
  commercialCategory?: string;
  intent: string;
  theme: string;
  context: string | null;
  kinds?: readonly string[] | undefined;
}): PlaceFilterState {
  return {
    query: raw.query.slice(0, 120),
    district: (DISTRICT_IDS.includes(raw.district) ? raw.district : "all") as PlaceFilterState["district"],
    municipality: raw.municipality || "all",
    parish: raw.parish || "all",
    commercialCategory: isBusinessCategory(raw.commercialCategory) ? raw.commercialCategory : "all",
    intent: INTENTS.find((intent) => intent === raw.intent) ?? "all",
    theme: THEMES.find((theme) => theme.id === raw.theme)?.id ?? "all",
    context: CONTEXT_CHIPS.find((chip) => chip === raw.context) ?? null,
    ...(raw.kinds?.length ? {kinds: raw.kinds.filter((kind):kind is DiscoveryKind=>DISCOVERY_KINDS.includes(kind as DiscoveryKind))} : {}),
  };
}
