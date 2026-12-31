import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  EMPTY_FEED_PAGE,
  FEED_PAGE_SIZE,
  fetchHomeFeedPage,
  fetchNearbyFeed,
  fetchParishesForArea,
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
  parish: z.string().max(120).optional().default("all"),
  commercialCategory: z.enum(["all","atividades","gastronomia_comercio","alojamento","mobilidade","outros"]).optional().default("all"),
  intent: z.string().max(20),
  theme: z.string().max(20),
  context: z.string().max(20).nullable(),
  kinds: z.array(z.enum(["free","culture","activities","commerce"])).max(4).optional(),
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
  coords: pageInput.shape.coords.optional().default(null),
  excludeIds: z.array(z.string().max(200)).max(50),
});

export const getHomeNearby = createServerFn({ method: "GET" })
  .inputValidator((data) => nearbyInput.parse(data))
  .handler(
    async ({ data }): Promise<NearbyPlace[]> => fetchNearbyFeed({ ...data, filters: sanitizeFilters(data.filters) }),
  );

const parishesInput = z.object({
  district: z.string().max(40),
  municipality: z.string().max(80),
});

export const getParishesForArea = createServerFn({ method: "GET" })
  .inputValidator((data) => parishesInput.parse(data))
  .handler(async ({ data }): Promise<string[]> => fetchParishesForArea(data.district, data.municipality));

export interface HomeStart {
  seed: number;
  page: FeedPage;
  recommendations: RecommendationCounts;
}

export const EMPTY_HOME_START: HomeStart = { seed: 0, page: EMPTY_FEED_PAGE, recommendations: {} };

export const getHomeStart = createServerFn({ method: "GET" }).handler(async (): Promise<HomeStart> => {
  const seed = Math.floor(Math.random() * 1_000_000) + 1;
  const [page, recommendations] = await Promise.all([
    fetchHomeFeedPage({
      filters: { ...DEFAULT_FILTERS, intent: "free" },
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
