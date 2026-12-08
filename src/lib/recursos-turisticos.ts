import type {
  DayOfWeek,
  DifficultyLevel,
  NationalDistrictId,
  Place,
  PlaceTag,
  RecursoCategoryId,
} from "@/data/place-types";
import { supabase } from "@/lib/supabase";

export type EstadoFuncionamento = "ativo" | "condicionado" | "encerrado" | "pendente_confirmacao";

export interface RecursoTuristicoRow {
  id: string;
  slug: string;
  nome: string;
  categoria: RecursoCategoryId;
  distrito: NationalDistrictId;
  concelho: string;
  freguesia: string | null;
  morada: string | null;
  latitude: number;
  longitude: number;
  descricao: string | null;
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
}

export interface RecursosTuristicosTable {
  Row: RecursoTuristicoRow;
  Insert: Pick<RecursoTuristicoRow, "slug" | "nome" | "categoria" | "distrito" | "concelho" | "latitude" | "longitude" | "duracao_estimada"> & Partial<RecursoTuristicoRow>;
  Update: Partial<RecursoTuristicoRow>;
  Relationships: [];
}

/** Campos necessários ao inventário e ao futuro agrupamento em roteiros de 4h–5h. */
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

function bilingual(value: string): { pt: string; en: string } {
  return { pt: value, en: value };
}

export function formatRecursoDuration(minutes: number): { pt: string; en: string } {
  const safeMinutes = Math.max(0, Math.round(minutes));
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

export function mapRecursoTuristicoToPlace(row: RecursoTuristicoRow): Place {
  const type = row.preco_entrada === null ? "unknown" : row.preco_entrada > 0 ? "paid" : "free";
  const tags: readonly PlaceTag[] = row.categoria === "mercados_feiras" ? ["market"] : [];
  const address = [row.morada, row.freguesia, row.concelho].filter(Boolean).join(", ");
  const website = row.website || row.fonte_oficial;

  return {
    id: `recurso:${row.slug}`,
    name: bilingual(row.nome),
    district: row.distrito,
    municipality: row.concelho,
    type,
    outdoors: row.categoria === "passadicos" || row.categoria === "jardins",
    category: row.categoria,
    ...(type === "paid" && row.preco_entrada !== null ? { priceFrom: row.preco_entrada } : {}),
    featured: false,
    happeningSoon: false,
    openDays: validOpenDays(row.dias_semana),
    tags,
    schedule: row.horarios || row.periodicidade
      ? bilingual(row.horarios || row.periodicidade || "")
      : { pt: "Horário não indicado", en: "Schedule not provided" },
    description: row.descricao ? bilingual(row.descricao) : { pt: "Descrição não indicada", en: "Description not provided" },
    address: bilingual(address || row.concelho),
    distanceKm: row.extensao_km ?? 0,
    duration: formatRecursoDuration(row.duracao_estimada),
    difficulty: normalizeDifficulty(row.dificuldade),
    bestTime: { pt: "Por confirmar", en: "To be confirmed" },
    freeParkingTip: row.estacionamento ? bilingual(row.estacionamento) : { pt: "Não indicado", en: "Not provided" },
    petFriendly: null,
    familyFriendly: null,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat: row.latitude,
    lng: row.longitude,
    image: "",
    inventory: row,
    ...(website ? { website } : {}),
  };
}

export async function fetchRecursosTuristicosAsPlaces(): Promise<Place[]> {
  return (await fetchRecursosTuristicos()).map(mapRecursoTuristicoToPlace);
}

/** Raw rows keep numeric minutes and coordinates available for future itineraries. */
export async function fetchRecursosTuristicos(): Promise<RecursoTuristicoRow[]> {
  if (!supabase) return [];
  const rows: RecursoTuristicoRow[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("recursos_turisticos")
      .select(RECURSO_TURISTICO_SELECT)
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1)
      .returns<RecursoTuristicoRow[]>();
    if (error || !data) return [];
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function fetchRecursoTuristicoBySlug(slug: string): Promise<Place | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("recursos_turisticos")
    .select(RECURSO_TURISTICO_SELECT)
    .eq("slug", slug)
    .maybeSingle()
    .returns<RecursoTuristicoRow>();
  if (error || !data) return null;
  return mapRecursoTuristicoToPlace(data);
}
