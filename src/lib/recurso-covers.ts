import data from "@/data/recurso-covers.json";

const covers: Record<string, string> = data.covers;
/**
 * Photo banks: one per category, and one per kind of monument or viewpoint under the key
 * `categoria:subtipo`, so a mountain viewpoint never shows the sea. At least fifteen real photos
 * in each of the banks that are split by kind.
 */
const pools: Record<string, readonly string[]> = data.fallback;

/** Kinds of local business shown with shop and craft photos instead of food and cafés. */
const SHOP_TYPES: readonly string[] = ["artesanato", "loja_tradicional"];

function coverUrl(photoId: string): string {
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=800&q=75`;
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

function pickFromPool(pool: readonly string[] | undefined, key: string): string {
  const pick = pool?.[hash(key) % (pool.length || 1)];
  return pick ? coverUrl(pick) : "";
}

function bankFor(categoria: string, subtipo?: string | null): readonly string[] | undefined {
  return (subtipo ? pools[`${categoria}:${subtipo}`] : undefined) ?? pools[categoria];
}

/** A stable pick (hash of the slug) from the bank of that exact category and kind. */
export function getBankCover(slug: string, categoria: string, subtipo?: string | null): string {
  return pickFromPool(bankFor(categoria, subtipo), slug);
}

/**
 * Cover photo for an inventory resource with no photo of its own: the photo reviewed for that
 * slug, or the bank pick. Empty when the category has no bank.
 */
export function getRecursoCover(slug: string, categoria: string, subtipo?: string | null): string {
  const assigned = covers[slug];
  if (assigned) return coverUrl(assigned);
  return getBankCover(slug, categoria, subtipo);
}

/** Cover photo for a local business with no photo of its own: food and cafés, or shops and crafts. */
export function getComercioCover(slug: string, tipo: string): string {
  return pickFromPool(SHOP_TYPES.includes(tipo) ? pools["comercio_lojas"] : pools["comercio"], slug);
}

const poolOfPhoto = new Map<string, readonly string[]>();
for (const pool of Object.values(pools)) for (const id of pool) poolOfPhoto.set(id, pool);

function photoId(url: string): string | undefined {
  return /photo-[0-9]+-[0-9a-f]+/.exec(url)?.[0];
}

/** The photos of the same bank that follow this one, in bank order; empty for a photo outside the banks. */
function nextInBank(url: string): string[] {
  const id = photoId(url);
  const pool = id ? poolOfPhoto.get(id) : undefined;
  if (!id || !pool) return [];
  const start = pool.indexOf(id);
  return pool.slice(1).map((_, step) => coverUrl(pool[(start + step + 1) % pool.length] ?? id));
}

/**
 * No photo twice in the visible grid: a card whose bank photo is already on an earlier card moves
 * on through its own bank until it finds one not yet shown. Once every photo of a bank is on
 * screen the card keeps its own pick. A listing's own photo is never changed. Earlier cards keep
 * their photo when more cards are appended.
 */
export function assignCovers<T extends { image: string }>(items: readonly T[]): T[] {
  const used = new Set<string>();
  return items.map((item) => {
    const image = used.has(item.image)
      ? (nextInBank(item.image).find((candidate) => !used.has(candidate)) ?? item.image)
      : item.image;
    used.add(image);
    return image === item.image ? item : { ...item, image };
  });
}

/** What to show when a photo fails to load: the next photo of its bank, or nothing for other photos. */
export function getAlternateCover(url: string): string {
  return nextInBank(url)[0] ?? "";
}

/** The bank photo of a listing's own category and kind, for when its photo cannot be loaded. */
export function getFallbackCover(place: {
  id: string;
  category: string;
  subtype?: string;
  businessType?: string;
}): string {
  const slug = place.id.slice(place.id.indexOf(":") + 1);
  if (place.id.startsWith("comercio:")) return getComercioCover(slug, place.businessType ?? "");
  return getBankCover(slug, GUIDE_BANKS[place.category] ?? place.category, place.subtype);
}

/** Banks that fit the guide's own categories. */
const GUIDE_BANKS: Readonly<Record<string, string>> = {
  gardens: "jardins",
  markets: "mercados_feiras",
  gastronomy: "comercio",
};

/** A card-sized, compressed version of an Unsplash photo; other addresses are left as they are. */
export function cardCover(url: string): string {
  return url.startsWith("https://images.unsplash.com/") ? `${url.split("?")[0]}?auto=format&fit=crop&w=800&q=75` : url;
}
