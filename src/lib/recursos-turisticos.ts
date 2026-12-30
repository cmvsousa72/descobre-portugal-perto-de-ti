import { ownPhoto } from "@/lib/place-cover";
import type { Language } from "@/lib/i18n";
import type {
  DayOfWeek,
  DifficultyLevel,
  NationalDistrictId,
  Place,
  PlaceTag,
  RecursoCategoryId,
} from "@/data/place-types";
import {
  KIDS_CATEGORIES,
  canonicalMunicipality,
  DISTRICT_ALIASES,
  NATIONAL_DISTRICTS,
  OPEN_ACCESS_CATEGORIES,
  RECURSO_CATEGORIES,
  RECURSO_CATEGORY_ALIASES,
  SUBTYPE_LABELS,
} from "@/data/distritos";
import { supabase } from "@/lib/supabase";

export type EstadoFuncionamento = "ativo" | "condicionado" | "encerrado" | "pendente_confirmacao";

export interface RecursoTuristicoRow {
  id: string;
  slug: string;
  nome: string;
  nome_en?: string | null;
  nome_fr?: string | null;
  nome_es?: string | null;
  nome_de?: string | null;
  categoria: RecursoCategoryId;
  distrito: NationalDistrictId;
  concelho: string;
  freguesia: string | null;
  morada: string | null;
  latitude: number;
  longitude: number;
  descricao: string | null;
  descricao_en?: string | null;
  descricao_fr?: string | null;
  descricao_es?: string | null;
  descricao_de?: string | null;
  horarios: string | null;
  preco_entrada: number | null;
  periodicidade: string | null;
  dias_semana: number[] | null;
  extensao_km: number | null;
  duracao_estimada: number;
  dificuldade: string | null;
  acessibilidade: string | null;
  estacionamento: string | null;
  contactos: string | null;
  website: string | null;
  fonte_oficial: string | null;
  estado_funcionamento: EstadoFuncionamento;
  verificado: boolean;
  created_at: string;
  updated_at?: string | null;
  preco_texto?: string | null;
  duracao_texto?: string | null;
  dias_texto?: string | null;
  acessivel_carrinhos?: boolean | null;
  casas_de_banho?: boolean | null;
  imagem_url?: string | null;
  subtipo?: string | null;
}

export interface RecursosTuristicosTable {
  Row: RecursoTuristicoRow;
  Insert: Pick<RecursoTuristicoRow, "slug" | "nome" | "categoria" | "distrito" | "concelho" | "latitude" | "longitude" | "duracao_estimada"> & Partial<RecursoTuristicoRow>;
  Update: Partial<RecursoTuristicoRow>;
  Relationships: [];
}

export const RECURSO_TURISTICO_FIELDS = [
  "id",
  "slug",
  "nome",
  "categoria",
  "distrito",
  "concelho",
  "freguesia",
  "morada",
  "latitude",
  "longitude",
  "descricao",
  "horarios",
  "preco_entrada",
  "periodicidade",
  "dias_semana",
  "extensao_km",
  "duracao_estimada",
  "dificuldade",
  "acessibilidade",
  "estacionamento",
  "contactos",
  "website",
  "fonte_oficial",
  "estado_funcionamento",
  "verificado",
  "created_at",
] as const;

export const RECURSO_TURISTICO_SELECT: string = RECURSO_TURISTICO_FIELDS.join(", ");
function bilingual(
  ptVal: string,
  enVal?: string | null,
  frVal?: string | null,
  esVal?: string | null,
  deVal?: string | null,
): { pt: string; en: string; fr?: string; es?: string; de?: string } {
  return {
    pt: ptVal,
    en: enVal || ptVal,
    ...(frVal ? { fr: frVal } : {}),
    ...(esVal ? { es: esVal } : {}),
    ...(deVal ? { de: deVal } : {}),
  };
}

const LOCALIZED_TEXT_KEYS = {
  nome: { en: "nome_en", fr: "nome_fr", es: "nome_es", de: "nome_de" },
  descricao: { en: "descricao_en", fr: "descricao_fr", es: "descricao_es", de: "descricao_de" },
} as const;

/** Database text in the selected language, falling back to the Portuguese column. */
export function getRecursoLocalizedText(
  row: RecursoTuristicoRow | undefined,
  field: "nome" | "descricao",
  lang: Language,
): string | null {
  if (!row) return null;
  if (lang !== "pt") {
    const translated = row[LOCALIZED_TEXT_KEYS[field][lang]];
    if (typeof translated === "string" && translated.trim()) return translated;
  }
  const fallback = row[field];
  return typeof fallback === "string" && fallback.trim() ? fallback : null;
}

export function formatRecursoDuration(minutes: number): { pt: string; en: string } {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  if (safeMinutes === 0) return { pt: "—", en: "—" };
  const hours = Math.floor(safeMinutes / 60);
  const remainder = safeMinutes % 60;
  const value = hours
    ? remainder
      ? `${hours}h${String(remainder).padStart(2, "0")}`
      : `${hours}h`
    : `${remainder} min`;
  return { pt: value, en: value };
}

function normalizeDifficulty(value: string | null): DifficultyLevel {
  const normalized = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (normalized === "facil" || normalized === "easy") return "easy";
  if (["moderado", "moderada", "moderate"].includes(normalized)) return "moderate";
  if (["dificil", "exigente", "challenging", "hard"].includes(normalized)) return "challenging";
  return "unspecified";
}

function validOpenDays(days: number[] | null): readonly DayOfWeek[] {
  return (days ?? []).filter((day): day is DayOfWeek => Number.isInteger(day) && day >= 0 && day <= 6);
}

export function getRecursoPlaceId(row: Pick<RecursoTuristicoRow, "slug" | "categoria">): string {
  if (row.categoria === "monumentos") return `monumento:${row.slug}`;
  if (row.categoria === "miradouros") return `miradouro:${row.slug}`;
  return `recurso:${row.slug}`;
}

export function mapRecursoTuristicoToPlace(row: RecursoTuristicoRow): Place {
  const type = row.preco_entrada === null ? "unknown" : row.preco_entrada > 0 ? "paid" : "free";
  const tags: readonly PlaceTag[] =
    row.categoria === "mercados_feiras" ? ["market"] : row.categoria === "miradouros" ? ["viewpoint"] : [];
  const forKids = KIDS_CATEGORIES.includes(row.categoria);
  const address = [row.morada, row.freguesia, row.concelho].filter(Boolean).join(", ");
  const website = row.website || row.fonte_oficial;

  return {
    id: getRecursoPlaceId(row),
    name: bilingual(row.nome, row.nome_en, row.nome_fr, row.nome_es, row.nome_de),
    district: row.distrito,
    municipality: row.concelho,
    type,
    outdoors: ["passadicos", "jardins", "miradouros"].includes(row.categoria) || forKids,
    category: row.categoria,
    ...(type === "paid" && row.preco_entrada !== null ? { priceFrom: row.preco_entrada } : {}),
    featured: false,
    happeningSoon: false,
    openDays: validOpenDays(row.dias_semana),
    tags,
    schedule: row.horarios
      ? bilingual(row.horarios)
      : row.periodicidade
        ? bilingual(row.periodicidade)
        : { pt: "Horário não indicado", en: "Schedule not provided" },
    description: row.descricao
      ? bilingual(row.descricao, row.descricao_en, row.descricao_fr, row.descricao_es, row.descricao_de)
      : { pt: "Descrição não indicada", en: "Description not provided" },
    address: bilingual(address || row.concelho),
    distanceKm: row.extensao_km ?? 0,
    duration: row.duracao_texto ? bilingual(row.duracao_texto) : formatRecursoDuration(row.duracao_estimada),
    difficulty: normalizeDifficulty(row.dificuldade),
    bestTime: { pt: "Por confirmar", en: "To be confirmed" },
    freeParkingTip: row.estacionamento ? bilingual(row.estacionamento) : { pt: "Não indicado", en: "Not provided" },
    petFriendly: null,
    familyFriendly: forKids ? true : null,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat: row.latitude,
    lng: row.longitude,
    image: ownPhoto(row.imagem_url),
    inventory: row,
    ...(row.subtipo ? { subtype: row.subtipo } : {}),
    ...(typeof row.acessivel_carrinhos === "boolean" ? { strollerFriendly: row.acessivel_carrinhos } : {}),
    ...(typeof row.casas_de_banho === "boolean" ? { toilets: row.casas_de_banho } : {}),
    ...(website ? { website } : {}),
  };
}
type Lang = Language;
type FactLang = "pt" | "en";
type RawRow = Record<string, unknown>;

const ESTADOS: readonly EstadoFuncionamento[] = ["ativo", "condicionado", "encerrado", "pendente_confirmacao"];

function slugKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function text(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const result = (typeof value === "string" ? value : typeof value === "object" ? JSON.stringify(value) : String(value)).trim();
  return result ? result : null;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function booleanOrNull(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const key = slugKey(value);
  if (["true", "sim", "yes", "s", "1"].includes(key)) return true;
  if (["false", "nao", "no", "n", "0"].includes(key)) return false;
  return null;
}

function isNumeric(value: unknown): boolean {
  return typeof value === "number" || (typeof value === "string" && /^\s*-?\d+([.,]\d+)?\s*$/.test(value));
}

export function parseRecursoPrice(value: unknown): number | null {
  if (isNumeric(value)) return numberOrNull(value);
  const raw = text(value);
  if (!raw) return null;
  const leading = /^(\d+(?:[.,]\d+)?)\s*(?:€|eur)/i.exec(raw);
  if (leading?.[1]) return Number(leading[1].replace(",", "."));
  const plain = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /^(gratis|gratuit|entrada livre|acesso livre|free)/.test(plain) ? 0 : null;
}

const FREE_WORDS_SQL = "gr[aá]tis|gratuit|entrada livre|acesso livre|free";
export const PRICE_FREE_PATTERN = `^[[:space:]]*(0+([.,]0+)?[[:space:]]*($|€|eur)|${FREE_WORDS_SQL})`;
export const PRICE_KNOWN_PATTERN = `^[[:space:]]*(-?[0-9]+([.,][0-9]+)?[[:space:]]*($|€|eur)|${FREE_WORDS_SQL})`;

export function parseRecursoDurationMinutes(value: unknown): number {
  if (isNumeric(value)) return numberOrNull(value) ?? 0;
  const raw = (text(value) ?? "").split("(")[0] ?? "";
  const found: number[] = [];
  for (const match of raw.matchAll(/(\d+)\s*h\s*(\d+)?|(\d+)\s*min/gi)) {
    found.push(match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2] ?? 0));
  }
  const range = found.slice(0, 2);
  return range.length ? Math.round(range.reduce((sum, item) => sum + item, 0) / range.length) : 0;
}

function daysOrNull(value: unknown): number[] | null {
  if (value === null || value === undefined) return null;
  const list = Array.isArray(value) ? value : String(value).replace(/[{}[\]]/g, "").split(",");
  const days = list.map((item) => numberOrNull(item)).filter((day): day is number => day !== null);
  return days.length ? days : Array.isArray(value) ? [] : null;
}

export function resolveRecursoCategory(value: unknown): RecursoCategoryId | undefined {
  const key = slugKey(value);
  return RECURSO_CATEGORIES.find((item) => item.id === key)?.id ?? RECURSO_CATEGORY_ALIASES[key];
}

export function normalizeRecursoRow(raw: RawRow): RecursoTuristicoRow | null {
  const categoria = resolveRecursoCategory(raw["categoria"]);
  const distritoKey = slugKey(raw["distrito"]);
  const distrito =
    NATIONAL_DISTRICTS.find((item) => item.id === distritoKey || slugKey(item.label.pt) === distritoKey)?.id ??
    DISTRICT_ALIASES[distritoKey];
  const latitude = numberOrNull(raw["latitude"]);
  const longitude = numberOrNull(raw["longitude"]);
  const slug = text(raw["slug"]);
  const nome = text(raw["nome"]);
  if (!categoria || !distrito || !slug || !nome) return null;
  if (latitude === null || longitude === null || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

  const freeText = (value: unknown) => (isNumeric(value) ? null : text(value));
  const subtipoKey = slugKey(raw["subtipo"] ?? raw["tipo"]);
  const subtipo =
    (categoria === "monumentos" || categoria === "miradouros") && SUBTYPE_LABELS[categoria][subtipoKey]
      ? subtipoKey
      : null;
  const dias = daysOrNull(raw["dias_semana"]);
  const estadoKey = slugKey(raw["estado_funcionamento"]);
  const estado = ESTADOS.find((item) => item === estadoKey) ?? "pendente_confirmacao";

  return {
    id: text(raw["id"]) ?? slug,
    slug,
    nome,
    nome_en: text(raw["nome_en"]),
    nome_fr: text(raw["nome_fr"]),
    nome_es: text(raw["nome_es"]),
    nome_de: text(raw["nome_de"]),
    categoria,
    distrito,
    concelho: canonicalMunicipality(distrito, text(raw["concelho"]) ?? ""),
    freguesia: text(raw["freguesia"]),
    morada: text(raw["morada"]),
    latitude,
    longitude,
    descricao: text(raw["descricao"]),
    descricao_en: text(raw["descricao_en"]),
    descricao_fr: text(raw["descricao_fr"]),
    descricao_es: text(raw["descricao_es"]),
    descricao_de: text(raw["descricao_de"]),
    horarios: text(raw["horarios"]),
    preco_entrada: parseRecursoPrice(raw["preco_entrada"]),
    periodicidade: text(raw["periodicidade"]),
    dias_semana: dias,
    extensao_km: numberOrNull(raw["extensao_km"]),
    duracao_estimada: parseRecursoDurationMinutes(raw["duracao_estimada"]),
    dificuldade: text(raw["dificuldade"]),
    acessibilidade: text(raw["acessibilidade"]),
    estacionamento: text(raw["estacionamento"]),
    contactos: text(raw["contactos"]),
    website: text(raw["website"]),
    fonte_oficial: text(raw["fonte_oficial"]),
    estado_funcionamento: estado,
    verificado: raw["verificado"] === true || raw["verificado"] === "true",
    created_at: text(raw["created_at"]) ?? "",
    updated_at: text(raw["updated_at"]),
    preco_texto: freeText(raw["preco_entrada"]),
    duracao_texto: freeText(raw["duracao_estimada"]),
    dias_texto: dias?.length || Array.isArray(raw["dias_semana"]) ? null : text(raw["dias_semana"]),
    acessivel_carrinhos: booleanOrNull(raw["acessivel_carrinhos"]),
    casas_de_banho: booleanOrNull(raw["casas_de_banho"]),
    imagem_url: text(raw["imagem_url"]),
    subtipo,
  };
}
export function formatRecursoPrice(price: number | null, lang: Lang): string {
  if (price === null) return lang === "pt" ? "Por confirmar" : "To be confirmed";
  if (price <= 0) return lang === "pt" ? "Grátis" : "Free";
  const amount = Number.isInteger(price) ? String(price) : price.toFixed(2);
  return lang === "pt" ? `${amount.replace(".", ",")} €` : `€${amount}`;
}

const WEEKDAYS: Record<FactLang, readonly string[]> = {
  pt: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export function formatRecursoDays(days: number[] | null, lang: Lang): string | null {
  const valid = [1, 2, 3, 4, 5, 6, 0].filter((day) => (days ?? []).includes(day));
  if (!valid.length) return null;
  if (valid.length === 7) return lang === "pt" ? "Todos os dias" : "Every day";
  return valid.map((day) => WEEKDAYS[lang === "pt" ? "pt" : "en"][day] ?? "").join(", ");
}

export type RecursoFactKey =

  | "morada" | "horarios" | "preco" | "periodicidade" | "dias" | "extensao" | "duracao"
  | "dificuldade" | "acessibilidade" | "carrinhos" | "wc" | "estacionamento" | "estado" | "contactos"
  | "website" | "fonte";

export interface RecursoFact {
  key: RecursoFactKey;
  label: string;
  value: string;
  href?: string;
}

const FACT_LABELS: Record<RecursoFactKey, Record<FactLang, string>> = {
  morada: { pt: "Morada", en: "Address" },
  horarios: { pt: "Horários", en: "Opening hours" },
  preco: { pt: "Preço de entrada", en: "Entry price" },
  periodicidade: { pt: "Periodicidade", en: "Frequency" },
  dias: { pt: "Dias da semana", en: "Days of the week" },
  extensao: { pt: "Extensão", en: "Length" },
  duracao: { pt: "Duração estimada", en: "Estimated duration" },
  dificuldade: { pt: "Dificuldade", en: "Difficulty" },
  acessibilidade: { pt: "Acessibilidade", en: "Accessibility" },
  carrinhos: { pt: "Carrinhos de bebé", en: "Pushchairs" },
  wc: { pt: "Casas de banho", en: "Toilets" },
  estacionamento: { pt: "Estacionamento", en: "Parking" },
  estado: { pt: "Estado de funcionamento", en: "Operating status" },
  contactos: { pt: "Contactos", en: "Contacts" },
  website: { pt: "Website", en: "Website" },
  fonte: { pt: "Fonte oficial", en: "Official source" },
};

function asUrl(value: string): string | undefined {
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(value)) return `https://${value}`;
  return undefined;
}

export function getRecursoGoogleMapsUrl(row: Pick<RecursoTuristicoRow, "latitude" | "longitude">): string {
  return `https://www.google.com/maps/search/?api=1&query=${row.latitude},${row.longitude}`;
}

export function publishedOnly(value: string | null): string | null {
  if (!value) return null;
  const plain = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /nao publicad|nao indicad|sem informacao|por confirmar/.test(plain) ? null : value;
}

export function getRecursoFacts(row: RecursoTuristicoRow, lang: Lang): RecursoFact[] {
  const facts: RecursoFact[] = [];
  const add = (key: RecursoFactKey, value: string | null, link = false) => {
    if (!value) return;
    const href = link ? asUrl(value) : undefined;
    facts.push({ key, label: FACT_LABELS[key][lang === "pt" ? "pt" : "en"], value, ...(href ? { href } : {}) });
  };
  add("morada", [row.morada, row.freguesia, row.concelho].filter(Boolean).join(", ") || null);
  add("horarios", publishedOnly(row.horarios));
  const openAccess = row.preco_entrada === null && OPEN_ACCESS_CATEGORIES.includes(row.categoria);
  const yesNo = (value: boolean | null | undefined) =>
    typeof value === "boolean" ? (value ? (lang === "pt" ? "Sim" : "Yes") : lang === "pt" ? "Não" : "No") : null;
  add(
    "preco",
    openAccess
      ? lang === "pt"
        ? "Acesso livre"
        : "Free access"
      : (row.preco_texto ?? formatRecursoPrice(row.preco_entrada, lang)),
  );
  add("periodicidade", row.periodicidade);
  add("dias", formatRecursoDays(row.dias_semana, lang) ?? row.dias_texto ?? null);
  add(
    "extensao",
    row.extensao_km !== null && row.extensao_km > 0
      ? `${lang === "pt" ? String(row.extensao_km).replace(".", ",") : row.extensao_km} km`
      : null,
  );
  add("duracao", row.duracao_texto ?? (row.duracao_estimada > 0 ? formatRecursoDuration(row.duracao_estimada)[lang === "pt" ? "pt" : "en"] : null));
  add("dificuldade", row.dificuldade);
  add("acessibilidade", publishedOnly(row.acessibilidade));
  add("carrinhos", yesNo(row.acessivel_carrinhos));
  add("wc", yesNo(row.casas_de_banho));
  add("estacionamento", publishedOnly(row.estacionamento));
  add("estado", getRecursoEstadoLabel(row.estado_funcionamento, lang));
  add("contactos", row.contactos);
  add("website", row.website, true);
  add("fonte", row.fonte_oficial, true);
  return facts;
}

export function getRecursoEstadoLabel(estado: EstadoFuncionamento, lang: Lang): string {
  const labels: Record<EstadoFuncionamento, Record<FactLang, string>> = {
    ativo: { pt: "Em funcionamento", en: "Open" },
    condicionado: { pt: "Acesso condicionado", en: "Restricted access" },
    encerrado: { pt: "Encerrado", en: "Closed" },
    pendente_confirmacao: { pt: "Por confirmar", en: "To be confirmed" },
  };
  return labels[estado][lang === "pt" ? "pt" : "en"];
}

export async function fetchRecursosTuristicosAsPlaces(): Promise<Place[]> {
  return (await fetchRecursosTuristicos()).map(mapRecursoTuristicoToPlace);
}

function reportReadError(error: { message?: string; code?: string }): void {
  console.warn(`[recursos_turisticos] leitura falhou: ${error.message ?? error.code ?? "erro desconhecido"}`);
}

export async function fetchRecursosTuristicos(): Promise<RecursoTuristicoRow[]> {
  if (!supabase) return [];
  const rows: RecursoTuristicoRow[] = [];
  const pageSize = 5000;
  for (let offset = 0; ; ) {
    const { data, error } = await supabase
      .from("recursos_turisticos")
      .select("*")
      .eq("estado_funcionamento", "ativo")
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1)
      .returns<RawRow[]>();
    if (error || !data) {
      if (error) reportReadError(error);
      return [];
    }
    for (const raw of data) {
      const row = normalizeRecursoRow(raw);
      if (row) rows.push(row);
    }
    if (data.length === 0) return rows;
    offset += data.length;
  }
}

export async function fetchRecursoTuristicoBySlug(slug: string): Promise<Place | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("recursos_turisticos")
    .select("*")
    .eq("slug", slug)
    .eq("estado_funcionamento", "ativo")
    .maybeSingle()
    .returns<RawRow>();
  if (error || !data) {
    if (error) reportReadError(error);
    return null;
  }
  const row = normalizeRecursoRow(data);
  return row ? mapRecursoTuristicoToPlace(row) : null;
}
