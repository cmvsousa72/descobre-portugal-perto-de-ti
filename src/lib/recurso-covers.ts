import data from "@/data/recurso-covers.json";

const covers: Record<string, string> = data.covers;
/** Photo bank per category: at least ten real photos each, picked by a hash of the listing. */
const pools: Record<string, readonly string[]> = data.fallback;

/** Kinds of local business shown with shop and craft photos instead of food and cafés. */
const SHOP_TYPES: readonly string[] = ["artesanato", "loja_tradicional"];

function coverUrl(photoId: string): string {
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=900&q=80`;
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

/**
 * Cover photo for an inventory resource: the photo reviewed for that slug, or a stable pick
 * (hash of the slug) from the category's photo bank. Empty when the category has no bank.
 */
export function getRecursoCover(slug: string, categoria: string): string {
  const assigned = covers[slug];
  if (assigned) return coverUrl(assigned);
  return pickFromPool(pools[categoria], slug);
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

/**
 * Keeps neighbouring cards from showing the same bank photo: a card whose photo already appears
 * on one of the cards just before it (the one beside it and the one above it in the grid) moves
 * to the next photo of the same bank. Cards with a photo of their own are never changed.
 */
export function spreadCovers<T extends { image: string }>(items: readonly T[], reach = 3): T[] {
  const result: T[] = [];
  for (const item of items) {
    const recent = new Set(result.slice(-reach).map((other) => other.image));
    const id = recent.has(item.image) ? photoId(item.image) : undefined;
    const pool = id ? poolOfPhoto.get(id) : undefined;
    let next = item;
    if (id && pool) {
      const start = pool.indexOf(id);
      for (let step = 1; step < pool.length; step += 1) {
        const candidate = coverUrl(pool[(start + step) % pool.length] ?? id);
        if (!recent.has(candidate)) {
          next = { ...item, image: candidate };
          break;
        }
      }
    }
    result.push(next);
  }
  return result;
}
