import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  EMPTY_FEED_PAGE,
  FEED_PAGE_SIZE,
  fetchHomeFeedPage,
  fetchNearbyFeed,
  sanitizeFilters,
  type FeedPage,
} from "@/lib/home-feed";
import type { NearbyPlace } from "@/lib/place-meta";
import { DEFAULT_FILTERS } from "@/lib/places-filter";
import { fetchRecommendationCounts, type RecommendationCounts } from "@/lib/recomendacoes";

const filtersInput = z.object({
  query: z.string().max(200),
  district: z.string().max(40),
  municipality: z.string().max(80),
  intent: z.string().max(20),
  theme: z.string().max(20),
  context: z.string().max(20).nullable(),
});

const seedInput = z.number().int().min(0).max(10_000_000);

const pageInput = z.object({
  filters: filtersInput,
  offset: z.number().int().min(0).max(1_000_000),
  seed: seedInput,
  coords: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
  now: z.string().max(40).nullable(),
  all: z.boolean(),
});

/**
 * One page of the home list, read on the server: 24 cards and the total. Visitors whose network
 * blocks the database host still get it.
 */
export const getHomeFeedPage = createServerFn({ method: "GET" })
  .inputValidator((data) => pageInput.parse(data))
  .handler(
    async ({ data }): Promise<FeedPage> =>
      fetchHomeFeedPage({ ...data, filters: sanitizeFilters(data.filters), limit: FEED_PAGE_SIZE }),
  );

const nearbyInput = z.object({
  filters: filtersInput,
  seed: seedInput,
  now: z.string().max(40).nullable(),
  excludeIds: z.array(z.string().max(200)).max(50),
});

/** Listings within 25 km of a municipality that has few of its own. */
export const getHomeNearby = createServerFn({ method: "GET" })
  .inputValidator((data) => nearbyInput.parse(data))
  .handler(
    async ({ data }): Promise<NearbyPlace[]> => fetchNearbyFeed({ ...data, filters: sanitizeFilters(data.filters) }),
  );

export interface HomeStart {
  /** Fair-rotation seed of this visit. */
  seed: number;
  page: FeedPage;
  recommendations: RecommendationCounts;
}

export const EMPTY_HOME_START: HomeStart = { seed: 0, page: EMPTY_FEED_PAGE, recommendations: {} };

/** What the home page opens with: the first 24 cards, the total and the visit's rotation seed. */
export const getHomeStart = createServerFn({ method: "GET" }).handler(async (): Promise<HomeStart> => {
  const seed = Math.floor(Math.random() * 1_000_000) + 1;
  const [page, recommendations] = await Promise.all([
    fetchHomeFeedPage({
      filters: DEFAULT_FILTERS,
      offset: 0,
      limit: FEED_PAGE_SIZE,
      seed,
      coords: null,
      now: null,
      all: false,
    }).catch(() => EMPTY_FEED_PAGE),
    fetchRecommendationCounts().catch(() => ({})),
  ]);
  return { seed, page, recommendations };
});
