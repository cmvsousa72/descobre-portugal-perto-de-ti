import type { CategoryId, DistrictId, Place } from "@/data/place-types";
import { supabase } from "@/lib/supabase";

export interface EmpresaPublicRow {
  id: string;
  nome: string;
  slug: string;
  area: string;
  categoria: string;
  distrito: string;
  concelho: string;
  morada: string | null;
  latitude: number | null;
  longitude: number | null;
  telefone: string | null;
  whatsapp: string | null;
  website: string | null;
  horario: string | null;
  foto_capa: string | null;
  plano: "base" | "profissional" | "destaque" | "fundador";
  estado: string;
  data_expiracao: string | null;
  descricao: string | null;
}

const PLAN_PRIORITY: Record<string, number> = {
  destaque: 1,
  profissional: 2,
  fundador: 3,
  base: 4,
};

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1764077299247-bcf2cc7e4539?auto=format&fit=crop&w=1200&q=80";

const DISTRICT_COORDS: Record<DistrictId, { lat: number; lng: number }> = {
  porto: { lat: 41.1579, lng: -8.6291 },
  lisboa: { lat: 38.7223, lng: -9.1393 },
  algarve: { lat: 37.0179, lng: -7.9308 },
  alentejo: { lat: 38.5714, lng: -7.9135 },
};

const VALID_DISTRICTS: readonly DistrictId[] = ["porto", "lisboa", "algarve", "alentejo"];
const VALID_CATEGORIES: readonly CategoryId[] = [
  "gardens",
  "markets",
  "events",
  "tours",
  "gastronomy",
];

export async function fetchActiveEmpresasAsPlaces(): Promise<Place[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("empresas")
    .select("*")
    .eq("estado", "ativo");

  if (error || !data) return [];

  const now = new Date();

  const validRows = (data as EmpresaPublicRow[])
    .filter((row) => {
      if (!row.data_expiracao) return true;
      return new Date(row.data_expiracao) > now;
    })
    .sort((a, b) => {
      const pA = PLAN_PRIORITY[a.plano] ?? 99;
      const pB = PLAN_PRIORITY[b.plano] ?? 99;
      return pA - pB;
    });

  return validRows.map((row): Place => {
    const district: DistrictId = VALID_DISTRICTS.includes(row.distrito as DistrictId)
      ? (row.distrito as DistrictId)
      : "algarve";

    const category: CategoryId = VALID_CATEGORIES.includes(row.categoria as CategoryId)
      ? (row.categoria as CategoryId)
      : "tours";

    const fallbackCoords = DISTRICT_COORDS[district];
    const isProOrHigher =
      row.plano === "destaque" || row.plano === "profissional" || row.plano === "fundador";

    const scheduleText =
      row.horario?.trim() || "Contacto direto • 0% comissões";

    return {
      id: `empresa:${row.slug}`,
      name: { pt: row.nome, en: row.nome },
      district,
      municipality: row.concelho || "Portugal",
      type: "paid",
      outdoors: category === "tours" || category === "gardens",
      category,
      priceFrom: 0,
      featured: row.plano === "destaque",
      happeningSoon: true,
      openDays: [0, 1, 2, 3, 4, 5, 6],
      tags: [],
      schedule: { pt: scheduleText, en: scheduleText },
      description: {
        pt: row.descricao || `${row.nome} em ${row.concelho}. Contacto direto sem comissões.`,
        en: row.descricao || `${row.nome} in ${row.concelho}. Direct contact with 0% fees.`,
      },
      address: {
        pt: row.morada || row.concelho,
        en: row.morada || row.concelho,
      },
      distanceKm: 1.0,
      duration: { pt: "Contacto direto", en: "Direct contact" },
      difficulty: "easy",
      bestTime: { pt: "Todo o ano", en: "Year-round" },
      freeParkingTip: { pt: "Confirmar com o operador", en: "Check with operator" },
      petFriendly: false,
      familyFriendly: true,
      whatToBring: { pt: [], en: [] },
      tips: { pt: [], en: [] },
      lat: row.latitude ?? fallbackCoords.lat,
      lng: row.longitude ?? fallbackCoords.lng,
      image: row.foto_capa || DEFAULT_IMAGE,
      ...(isProOrHigher && row.whatsapp ? { whatsapp: row.whatsapp } : {}),
      ...(isProOrHigher && row.website ? { website: row.website } : {}),
    };
  });
}

