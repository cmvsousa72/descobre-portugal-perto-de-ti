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
  viewPage(where: RowWhere, offset: number, limit: number): Promise<{ rows: RawRow[]; count: number }>;
  viewAll(where: RowWhere, light: boolean): Promise<RawRow[]>;
  mapRows(where: RowWhere): Promise<RawRow[] | null>;
  recursoRows(slugs: readonly string[]): Promise<RawRow[]>;
  recursoRowsAll(where: RowWhere): Promise<RawRow[]>;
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
  const columns = ["nome", "descricao", "concelho", "distrito"].map((column) => `${column}.ilike.${pattern}`);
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
      !request.all &&
      !request.coords &&
      filters.context !== "now" &&
      filters.parish === "all" &&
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
