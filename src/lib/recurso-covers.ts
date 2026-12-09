import data from "@/data/recurso-covers.json";

type CoverCategory = keyof typeof data.fallback;

const covers: Record<string, string> = data.covers;

function coverUrl(photoId: string): string {
  return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=900&q=80`;
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Cover photo for an inventory resource: the photo reviewed for that slug, or, for a row added
 * later, a stable pick from the category's reserve so the card never shows without a photo.
 */
export function getRecursoCover(slug: string, categoria: string): string {
  const assigned = covers[slug];
  if (assigned) return coverUrl(assigned);
  const pool: readonly string[] | undefined =
    categoria in data.fallback ? data.fallback[categoria as CoverCategory] : undefined;
  const pick = pool?.[hash(slug) % (pool.length || 1)];
  return pick ? coverUrl(pick) : "";
}
