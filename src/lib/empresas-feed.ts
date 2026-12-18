import { ownPhoto } from "@/lib/place-cover";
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

interface GygTourFeedRow {
  id: string;
  titulo: string;
  slug: string;
  descricao: string | null;
  distrito: string | null;
  concelho: string | null;
  preco_desde: number | null;
  duracao: string | null;
  foto_url: string;
  affiliate_url: string;
  ativo: boolean;
}

const ALL_WEEK_DAYS = Array.from({ length: 7 }, (_, i) => i);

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

function resolveDistrictId(raw: string | null | undefined, municipality: string): PlaceDistrictId {
  const normalized = (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  const matched = NATIONAL_DISTRICTS.find(
    (d) =>
      d.id === normalized ||
      d.label.pt
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase() === normalized,
  );

  const savedDistrict: PlaceDistrictId = matched
    ? matched.id
    : VALID_DISTRICTS.includes(normalized as PlaceDistrictId)
      ? (normalized as PlaceDistrictId)
      : "algarve";

  const island = getNationalDistrictForMunicipality(municipality);
  return island === "madeira" || island === "acores" ? island : savedDistrict;
}

export async function fetchActiveEmpresasAsPlaces(): Promise<Place[]> {
  if (!supabase) return [];

  const [empresasRes, gygRes] = await Promise.all([
    supabase.from("empresas").select("*").eq("estado", "ativo"),
    supabase.from("gyg_tours").select("*").eq("ativo", true),
  ]);

  const now = new Date();

  const validEmpresas = ((empresasRes.data ?? []) as EmpresaPublicRow[])
    .filter((row) => {
      if (!row.data_expiracao) return true;
      return new Date(row.data_expiracao) > now;
    })
    .sort((a, b) => getEmpresaPlanPriority(a.plano) - getEmpresaPlanPriority(b.plano));

  const empresaPlaces: Place[] = validEmpresas.map((row): Place => {
    const municipality = canonicalMunicipality(
      resolveDistrictId(row.distrito, row.concelho || ""),
      row.concelho || "",
    );
    const district = resolveDistrictId(row.distrito, municipality);

    const category: CategoryId = VALID_CATEGORIES.includes(row.categoria as CategoryId)
      ? (row.categoria as CategoryId)
      : "tours";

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
      openDays: ALL_WEEK_DAYS,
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
      image: ownPhoto(row.foto_capa),
      ...(isProOrHigher && row.whatsapp ? { whatsapp: row.whatsapp } : {}),
      ...(isProOrHigher && row.website ? { website: row.website } : {}),
    };
  });

  const gygPlaces: Place[] = ((gygRes.data ?? []) as GygTourFeedRow[])
    .filter((row) => Boolean(row.foto_url) && Boolean(row.affiliate_url))
    .map((row): Place => {
      const municipality = canonicalMunicipality(
        resolveDistrictId(row.distrito, row.concelho || ""),
        row.concelho || "",
      );
      const district = resolveDistrictId(row.distrito, municipality);
      const fallbackCoords =
        getMunicipalityCoords(municipality) ??
        DISTRICT_COORDS[district as DistrictId] ??
        DISTRICT_COORDS.lisboa;

      const scheduleText = row.duracao
        ? `${row.duracao} • Reserva imediata`
        : "Reserva imediata • Parceiro GetYourGuide";

      return {
        id: `gyg:${row.slug}`,
        name: { pt: row.titulo, en: row.titulo },
        district,
        municipality: municipality || "Portugal",
        type: "paid",
        outdoors: true,
        category: "tours",
        priceFrom: row.preco_desde ? Number(row.preco_desde) : 0,
        featured: false,
        partner: true,
        theme: "atividades",
        happeningSoon: true,
        openDays: ALL_WEEK_DAYS,
        tags: [],
        schedule: { pt: scheduleText, en: scheduleText },
        description: {
          pt: row.descricao || `${row.titulo} — reserva online com confirmação imediata.`,
          en: row.descricao || `${row.titulo} — book online with instant confirmation.`,
        },
        address: {
          pt: municipality || "Portugal",
          en: municipality || "Portugal",
        },
        distanceKm: 1.0,
        duration: { pt: row.duracao || "Variável", en: row.duracao || "Flexible" },
        difficulty: "easy",
        bestTime: { pt: "Todo o ano", en: "Year-round" },
        freeParkingTip: { pt: "Confirmar ponto de encontro", en: "Check meeting point" },
        petFriendly: false,
        familyFriendly: true,
        whatToBring: { pt: [], en: [] },
        tips: { pt: [], en: [] },
        lat: fallbackCoords.lat,
        lng: fallbackCoords.lng,
        image: row.foto_url,
        website: row.affiliate_url,
      };
    });

  return [...empresaPlaces, ...gygPlaces];
}
