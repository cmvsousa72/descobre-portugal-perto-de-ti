import { canonicalMunicipality, getNationalDistrictForMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { CategoryId, DistrictId, Place, PlaceDistrictId } from "@/data/place-types";
import { getMunicipalityCoords } from "@/lib/concelhos";
import {
  getEmpresaPlanPriority,
  hasProfessionalFeatures,
  type EmpresaPlanoDbValue,
} from "@/lib/empresas";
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
  plano: EmpresaPlanoDbValue;
  estado: string;
  data_expiracao: string | null;
  descricao: string | null;
}

export interface EmpresaDetailRow extends EmpresaPublicRow {
  instagram: string | null;
  galeria: string[] | null;
}

/** Active, non-expired business by slug, or null. */
export async function fetchActiveEmpresaBySlug(slug: string): Promise<EmpresaDetailRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("empresas")
    .select("*")
    .eq("slug", slug)
    .eq("estado", "ativo")
    .maybeSingle();
  if (error || !data) return null;
  const empresa = data as EmpresaDetailRow;
  if (empresa.data_expiracao && new Date(empresa.data_expiracao) < new Date()) return null;
  return empresa;
}

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1764077299247-bcf2cc7e4539?auto=format&fit=crop&w=1200&q=80";

const DISTRICT_COORDS: Record<DistrictId, { lat: number; lng: number }> = {
  porto: { lat: 41.1579, lng: -8.6291 },
  lisboa: { lat: 38.7223, lng: -9.1393 },
  algarve: { lat: 37.0179, lng: -7.9308 },
  alentejo: { lat: 38.5714, lng: -7.9135 },
};

const VALID_DISTRICTS: readonly PlaceDistrictId[] = [
  "porto",
  "lisboa",
  "algarve",
  "alentejo",
  ...NATIONAL_DISTRICTS.map((district) => district.id),
];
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
    .sort((a, b) => getEmpresaPlanPriority(a.plano) - getEmpresaPlanPriority(b.plano));

  return validRows.map((row): Place => {
    const savedDistrict: PlaceDistrictId = VALID_DISTRICTS.includes(row.distrito as PlaceDistrictId)
      ? (row.distrito as PlaceDistrictId)
      : "algarve";
    const municipality = canonicalMunicipality(savedDistrict, row.concelho || "");
    // An island listing saved under an old mainland region still shows in its archipelago.
    const island = getNationalDistrictForMunicipality(municipality);
    const district: PlaceDistrictId = island === "madeira" || island === "acores" ? island : savedDistrict;

    const category: CategoryId = VALID_CATEGORIES.includes(row.categoria as CategoryId)
      ? (row.categoria as CategoryId)
      : "tours";

    // Without its own coordinates a business sits at its town centre, never in another region.
    const fallbackCoords =
      getMunicipalityCoords(municipality) ??
      DISTRICT_COORDS[district as DistrictId] ??
      DISTRICT_COORDS.lisboa;
    const isProOrHigher = hasProfessionalFeatures(row.plano);

    const scheduleText =
      row.horario?.trim() || "Contacto direto • 0% comissões";

    return {
      id: `empresa:${row.slug}`,
      name: { pt: row.nome, en: row.nome },
      district,
      municipality: municipality || "Portugal",
      type: "paid",
      outdoors: category === "tours" || category === "gardens",
      category,
      priceFrom: 0,
      featured: row.plano === "destaque",
      partner: true,
      theme: row.area === "comercio_local" ? "comercio" : "atividades",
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

