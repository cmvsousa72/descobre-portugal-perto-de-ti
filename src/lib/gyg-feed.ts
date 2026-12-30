import { canonicalMunicipality, getNationalDistrictForMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { Place, PlaceDistrictId } from "@/data/place-types";
import { getMunicipalityCoords } from "@/lib/concelhos";



export interface GygRow {
  titulo: string;
  slug: string;
  descricao: string | null;
  distrito: string | null;
  concelho: string | null;
  preco_desde: number | null;
  duracao: string | null;
  foto_url: string;
  affiliate_url: string;
}

function norm(txt: string): string {
  return txt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function mapGygToPlace(row: GygRow): Place | null {
  const rawDist = norm(row.distrito || "");
  const matched = NATIONAL_DISTRICTS.find((d) => d.id === rawDist || norm(d.label.pt) === rawDist);
  if (!matched || !row.concelho || !/^https:\/\//i.test(row.affiliate_url) || !/^https:\/\//i.test(row.foto_url)) return null;
  const baseDistrict = matched.id;
  const municipality = canonicalMunicipality(baseDistrict, row.concelho || "") || row.concelho || "Portugal";
  const island = getNationalDistrictForMunicipality(municipality);
  const district: PlaceDistrictId = island === "madeira" || island === "acores" ? island : baseDistrict;
  const coords = getMunicipalityCoords(municipality);
  if (!coords || !isFinite(coords.lat) || !isFinite(coords.lng)) return null;
  const scheduleText = row.duracao ? `${row.duracao} • Consulta disponibilidade` : "Consulta disponibilidade • Parceiro GetYourGuide";

  return {
    id: `gyg:${row.slug}`,
    name: { pt: row.titulo, en: row.titulo },
    district,
    municipality,
    type: "paid",
    outdoors: false,
    category: "tours",
    priceFrom: row.preco_desde ? Number(row.preco_desde) : 0,
    featured: false,
    partner: true,
    theme: "atividades",
    happeningSoon: false,
    openDays: [],
    tags: [],
    schedule: { pt: scheduleText, en: scheduleText },
    description: {
      pt: row.descricao || `${row.titulo} — consulta disponibilidade online.`,
      en: row.descricao || `${row.titulo} — check availability online.`,
    },
    address: { pt: municipality + " (localização aproximada; confirma o ponto de encontro)", en: municipality + " (approximate area; confirm meeting point)" },
    distanceKm: 0,
    duration: { pt: row.duracao || "Variável", en: row.duracao || "Flexible" },
    difficulty: "unspecified",
    bestTime: { pt: "Consultar disponibilidade", en: "Check availability" },
    freeParkingTip: { pt: "Confirmar ponto de encontro", en: "Check meeting point" },
    petFriendly: null,
    familyFriendly: null,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat: coords.lat,
    lng: coords.lng,
    image: row.foto_url,
    website: row.affiliate_url,
  };
}

