import type { Place, RecursoCategoryId } from "@/data/place-types";
import { getNationalDistrictForMunicipality, SUBTYPE_LABELS } from "@/data/distritos";
import {
  fetchRecursosTuristicosAsPlaces,
  mapRecursoTuristicoToPlace,
  normalizeRecursoRow,
  resolveRecursoCategory,
  type RecursoTuristicoRow,
} from "@/lib/recursos-turisticos";
import { supabase } from "@/lib/supabase";

/** Unified view over recursos_turisticos, monumentos and miradouros. */
export const PONTOS_VIEW = "vw_todos_pontos_interesse";

type RawRow = Record<string, unknown>;

/** Columns that may say which table a view row came from. */
const ORIGIN_COLUMNS = ["origem_tabela", "tipo", "tipo_ponto", "origem", "tabela", "tabela_origem", "fonte_tabela", "tipo_recurso"];

function first(raw: RawRow, keys: readonly string[]): unknown {
  for (const key of keys) {
    const value = raw[key];
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return undefined;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resolveCategory(raw: RawRow): RecursoCategoryId | undefined {
  // The source table decides first: a monument stays a monument whatever its own sub-type says.
  for (const key of ORIGIN_COLUMNS) {
    const origin = resolveRecursoCategory(raw[key]);
    if (origin === "monumentos" || origin === "miradouros") return origin;
  }
  for (const key of ["categoria", "subcategoria", ...ORIGIN_COLUMNS]) {
    const category = resolveRecursoCategory(raw[key]);
    if (category) return category;
  export function normalizePontoRow(raw: RawRow): RecursoTuristicoRow | null {
  return undefined;
}

/**
export function normalizePontoRow(raw: RawRow): RecursoTuristicoRow | null {
  if (raw["ativo"] === false) return null;
  const nome = first(raw, ["nome", "titulo", "designacao", "name"]);
  const concelho = first(raw, ["concelho", "municipio"]);
  const categoria = resolveCategory(raw);
  if (typeof nome !== "string" || !categoria) return null;
  const concelhoText = typeof concelho === "string" ? concelho.trim() : "";
  const row = normalizeRecursoRow({
    ...raw,
    nome,
    nome_en: first(raw, ["nome_en"]),
    nome_fr: first(raw, ["nome_fr"]),
    nome_es: first(raw, ["nome_es"]),
    nome_de: first(raw, ["nome_de"]),
    categoria,
    slug: first(raw, ["slug"]) ?? slugify(`${nome} ${concelhoText}`),
    subtipo: [raw["subtipo"], raw["tipo"], raw["categoria"]].find(
      (value) => typeof value === "string" && SUBTYPE_LABELS[categoria === "miradouros" ? "miradouros" : "monumentos"][value],
    ),
    concelho: concelhoText,
    distrito:
      first(raw, ["distrito", "regiao", "district"]) ?? getNationalDistrictForMunicipality(concelhoText) ?? "",
    latitude: first(raw, ["latitude", "lat"]),
    longitude: first(raw, ["longitude", "lng", "lon", "long"]),
    descricao: first(raw, ["descricao", "descricao_pt", "descricao_curta", "description"]),
    descricao_en: first(raw, ["descricao_en"]),
    descricao_fr: first(raw, ["descricao_fr"]),
    descricao_es: first(raw, ["descricao_es"]),
    descricao_de: first(raw, ["descricao_de"]),
    morada: first(raw, ["morada", "endereco", "localizacao"]),
    horarios: first(raw, ["horarios", "horario"]),
    preco_entrada: first(raw, ["preco_entrada", "preco"]),
    imagem_url: first(raw, ["imagem_url", "foto_capa", "imagem", "foto_url"]),
    estado_funcionamento: first(raw, ["estado_funcionamento", "estado"]) ?? "ativo",
  });
  return row && row.estado_funcionamento === "ativo" ? row : null;
}
/** Table rows keep their full facts; the view adds every point the table does not hold. */
export function mergePontos(recursos: readonly Place[], pontos: readonly Place[]): Place[] {
  const seen = new Set(recursos.map((place) => place.id));
  const result = [...recursos];
  for (const place of pontos) {
    if (seen.has(place.id)) continue;
    seen.add(place.id);
    result.push(place);
  }
  return result;
}

async function readView(ordered: boolean): Promise<RawRow[] | null> {
  if (!supabase) return null;
  const rows: RawRow[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 20_000; offset += pageSize) {
    const base = supabase.from(PONTOS_VIEW).select("*");
    const query = ordered ? base.order("nome", { ascending: true }) : base;
    const { data, error } = await query.range(offset, offset + pageSize - 1).returns<RawRow[]>();
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}

/**
 * Every point of the unified view as a place. Empty when the view cannot be read yet
 * (public read not granted on the tables behind it), so the page keeps the table read.
 */
export async function fetchPontosInteresseAsPlaces(): Promise<Place[]> {
  const rows = (await readView(true)) ?? (await readView(false));
  if (!rows) {
    console.warn(`[${PONTOS_VIEW}] leitura indisponível: a usar recursos_turisticos`);
    return [];
  }
  const places: Place[] = [];
  for (const raw of rows) {
    const row = normalizePontoRow(raw);
    if (row) places.push(mapRecursoTuristicoToPlace(row));
  }
  return places;
}

/** The public inventory behind the home list, the counter, the plan generator and the sitemap. */
export async function fetchInventoryPlaces(): Promise<Place[]> {
  const [recursos, pontos] = await Promise.all([
    fetchRecursosTuristicosAsPlaces(),
    fetchPontosInteresseAsPlaces().catch(() => []),
  ]);
  return mergePontos(recursos, pontos);
}

/** The kind of each viewpoint (coast, mountain range...), which the unified view does not carry. */
export async function fetchMiradouroTipos(slugs: readonly string[] | null): Promise<Record<string, string>> {
  if (!supabase || slugs?.length === 0) return {};
  const base = supabase.from("miradouros").select("slug, tipo");
  const { data, error } = await (slugs ? base.in("slug", [...slugs]) : base.limit(5000)).returns<RawRow[]>();
  const tipos: Record<string, string> = {};
  if (error) return tipos;
  for (const row of data ?? []) {
    if (typeof row["slug"] === "string" && typeof row["tipo"] === "string") tipos[row["slug"]] = row["tipo"];
  }
  return tipos;
}

/** One monument or viewpoint by its place id (`monumento:<slug>` / `miradouro:<slug>`). */
export async function fetchPontoPlaceById(placeId: string): Promise<Place | null> {
  if (!supabase) return null;
  const slug = placeId.slice(placeId.indexOf(":") + 1);
  const [{ data }, tipos] = await Promise.all([
    supabase.from(PONTOS_VIEW).select("*").eq("slug", slug).limit(5).returns<RawRow[]>(),
    placeId.startsWith("miradouro:") ? fetchMiradouroTipos([slug]) : Promise.resolve<Record<string, string>>({}),
  ]);
  for (const raw of data ?? []) {
    const tipo = tipos[slug];
    const row = normalizePontoRow(tipo ? { ...raw, subtipo: tipo } : raw);
    const place = row ? mapRecursoTuristicoToPlace(row) : null;
    if (place?.id === placeId) return place;
  }
  // The view may have no slug column: find the point in the full list.
  return (await fetchInventoryPlaces()).find((place) => place.id === placeId) ?? null;
}
