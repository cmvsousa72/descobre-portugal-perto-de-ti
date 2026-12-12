/** Which icon stands in for a listing with no photo. The keys are the owner's list. */
export type CoverIconKey =
  | "museus"
  | "miradouros"
  | "praias"
  | "jardins"
  | "passadicos"
  | "mercados_feiras"
  | "castelos"
  | "mosteiros_igrejas"
  | "fortalezas"
  | "sitios_arqueologicos"
  | "parques_infantis"
  | "quintas_pedagogicas"
  | "palacios"
  | "zoos_aquarios"
  | "parques_tematicos"
  | "parques_aquaticos"
  | "comercio_local"
  | "default";

export type CoverTone = "nature" | "culture" | "family" | "commerce";

const KEYS: ReadonlySet<string> = new Set<CoverIconKey>([
  "museus", "miradouros", "praias", "jardins", "passadicos", "mercados_feiras", "castelos", "mosteiros_igrejas",
  "fortalezas", "sitios_arqueologicos", "parques_infantis", "quintas_pedagogicas", "palacios", "zoos_aquarios",
  "parques_tematicos", "parques_aquaticos", "comercio_local",
]);

/** The guide's own categories and the inventory categories without an icon of their own. */
const CATEGORY_KEYS: Readonly<Record<string, CoverIconKey>> = {
  gardens: "jardins",
  markets: "mercados_feiras",
  gastronomy: "comercio_local",
  monumentos: "museus",
};

const TONES: Readonly<Record<CoverIconKey, CoverTone>> = {
  museus: "culture", castelos: "culture", mosteiros_igrejas: "culture", fortalezas: "culture",
  sitios_arqueologicos: "culture", palacios: "culture",
  miradouros: "nature", praias: "nature", jardins: "nature", passadicos: "nature",
  parques_infantis: "family", quintas_pedagogicas: "family", zoos_aquarios: "family",
  parques_tematicos: "family", parques_aquaticos: "family",
  mercados_feiras: "commerce", comercio_local: "commerce",
  default: "nature",
};

interface CoverPlace {
  id: string;
  category: string;
  subtype?: string | undefined;
}

/** A monument takes the icon of its kind; a business the commerce icon; the rest their category's. */
export function getCoverIconKey(place: CoverPlace): CoverIconKey {
  if (place.id.startsWith("comercio:") || place.id.startsWith("empresa:")) return "comercio_local";
  if (place.category === "monumentos" && place.subtype && KEYS.has(place.subtype)) return place.subtype as CoverIconKey;
  const key = CATEGORY_KEYS[place.category] ?? place.category;
  return KEYS.has(key) ? (key as CoverIconKey) : "default";
}

export function getCoverTone(key: CoverIconKey): CoverTone {
  return TONES[key];
}

/**
 * A listing's own photo address, or "" when it has none. Stock photos (Unsplash) are not a
 * listing's own photo and are never shown.
 */
export function ownPhoto(value: unknown): string {
  if (typeof value !== "string") return "";
  const url = value.trim();
  if (!/^https:\/\//i.test(url)) return "";
  const host = url.slice(8).split(/[/?#]/)[0]?.toLowerCase() ?? "";
  return host === "unsplash.com" || host.endsWith(".unsplash.com") ? "" : url;
}

const WIKIMEDIA = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/(wikipedia\/[a-z-]+)\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2})\/([^/?#]+)/i;

/**
 * The addresses to try for a photo, in order. A Wikimedia Commons photo is asked for at a size
 * Wikimedia serves (the saved address often has none, which it refuses, or is the full original);
 * the address as saved comes next. Other hosts are used as saved.
 */
export function coverSources(url: string, width: 960 | 1280): string[] {
  if (!url) return [];
  const match = WIKIMEDIA.exec(url);
  if (!match) return [url];
  const [, project, folder, file] = match;
  const sized = `https://upload.wikimedia.org/${project}/thumb/${folder}/${file}/${width}px-${file}`;
  return sized === url ? [url] : [sized, url];
}
