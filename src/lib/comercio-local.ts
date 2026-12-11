import type { NationalDistrictId, Place } from "@/data/place-types";
import { canonicalMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import { getComercioCover } from "@/lib/recurso-covers";
import { supabase } from "@/lib/supabase";

/** Editorial suggestion of a real local business that has not registered yet. */
export interface ComercioLocalRow {
  slug: string;
  nome: string;
  tipo: string;
  distrito: string;
  concelho: string;
  morada: string | null;
  latitude: number | null;
  longitude: number | null;
  descricao_pt: string | null;
  descricao_en: string | null;
  website: string | null;
  fonte: string | null;
  foto_capa: string | null;
  imagem_url?: string | null;
}

export const COMERCIO_TIPO_LABELS: Record<string, { pt: string; en: string }> = {
  restaurante: { pt: "Restaurante típico", en: "Traditional restaurant" },
  pastelaria: { pt: "Pastelaria tradicional", en: "Traditional pastry shop" },
  artesanato: { pt: "Artesanato regional", en: "Regional crafts" },
  produtos_regionais: { pt: "Produtos da terra", en: "Regional products" },
  loja_tradicional: { pt: "Loja tradicional", en: "Traditional shop" },
};

export function mapComercioLocalToPlace(row: ComercioLocalRow): Place | null {
  const district = NATIONAL_DISTRICTS.find((item) => item.id === row.distrito)?.id as
    | NationalDistrictId
    | undefined;
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  if (!district || row.latitude === null || row.longitude === null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const tipo = COMERCIO_TIPO_LABELS[row.tipo] ?? COMERCIO_TIPO_LABELS["loja_tradicional"]!;
  const address = row.morada ?? row.concelho;
  return {
    id: `comercio:${row.slug}`,
    name: { pt: row.nome, en: row.nome },
    district,
    municipality: canonicalMunicipality(district, row.concelho),
    type: "unknown",
    outdoors: false,
    category: "gastronomy",
    theme: "comercio",
    partner: true,
    editorial: true,
    featured: false,
    happeningSoon: false,
    openDays: [],
    tags: [],
    schedule: { pt: tipo.pt, en: tipo.en },
    description: {
      pt: row.descricao_pt ?? `${tipo.pt} em ${row.concelho}.`,
      en: row.descricao_en ?? row.descricao_pt ?? `${tipo.en} in ${row.concelho}.`,
    },
    address: { pt: address, en: address },
    distanceKm: 0,
    duration: { pt: "—", en: "—" },
    difficulty: "unspecified",
    bestTime: { pt: "Todo o ano", en: "Year-round" },
    freeParkingTip: { pt: "Não indicado", en: "Not provided" },
    petFriendly: null,
    familyFriendly: null,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat,
    lng,
    image: row.imagem_url || row.foto_capa || getComercioCover(row.slug, row.tipo),
    businessType: row.tipo,
    ...(row.website ? { website: row.website } : {}),
    ...(row.fonte ? { source: row.fonte } : {}),
  };
}

function toPlaces(rows: unknown[] | null): Place[] {
  return (rows ?? [])
    .map((row) => mapComercioLocalToPlace(row as ComercioLocalRow))
    .filter((place): place is Place => place !== null);
}

/** Active editorial suggestions; empty when the table is not installed yet. */
export async function fetchComercioLocalAsPlaces(): Promise<Place[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("comercio_local_sugestoes")
    .select("*")
    .eq("estado", "ativo")
    .order("slug")
    .limit(1000);
  return error ? [] : toPlaces(data);
}

export async function fetchComercioLocalBySlug(slug: string): Promise<Place | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("comercio_local_sugestoes")
    .select("*")
    .eq("slug", slug)
    .eq("estado", "ativo")
    .maybeSingle();
  return error || !data ? null : (toPlaces([data])[0] ?? null);
}
