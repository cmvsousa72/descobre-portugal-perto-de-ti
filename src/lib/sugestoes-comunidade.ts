import { supabase } from "@/lib/supabase";

export const SUGESTOES_TABLE = "sugestoes_comunidade";

/** What a visitor fills in "Sugerir um Local". */
export interface CommunitySuggestion {
  name: string;
  district: string;
  municipality: string;
  category: string;
  description: string;
  free: boolean;
  mapsLink: string;
  authorName: string;
  authorEmail: string;
  photo?: string;
  photoDeclared?: boolean;
}

/** Latitude and longitude found in a Google Maps link, when it carries them. */
export function parseMapsCoords(link: string): { lat: number; lng: number } | null {
  const match =
    /[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(link) ??
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(link) ??
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(link);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** The row saved in `sugestoes_comunidade`: always pending, never published by the form itself. */
export function buildSuggestionRow(input: CommunitySuggestion) {
  const link = input.mapsLink.trim();
  const coords = parseMapsCoords(link);
  return {
    tipo_submissao: "novo_local",
    estado: "pendente",
    nome_local: input.name.trim(),
    distrito: input.district.trim(),
    concelho: input.municipality.trim(),
    categoria_sugerida: input.category.trim() || "A confirmar",
    descricao: input.description.trim(),
    gratuito: input.free,
    link_google_maps: link || null,
    latitude: coords?.lat ?? null,
    longitude: coords?.lng ?? null,
    nome_autor: input.authorName.trim() || null,
    email_autor: input.authorEmail.trim() || null,
    ...(input.photo ? {foto_original: input.photo, foto_declaracao: input.photoDeclared===true} : {}),
  };
}

/** Saves the suggestion. The public key may insert but not read, so nothing is read back. */
export async function insertCommunitySuggestion(input: CommunitySuggestion): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from(SUGESTOES_TABLE).insert(buildSuggestionRow(input));
  if (error) console.warn(`[${SUGESTOES_TABLE}] envio falhou: ${error.message}`);
  return !error;
}
