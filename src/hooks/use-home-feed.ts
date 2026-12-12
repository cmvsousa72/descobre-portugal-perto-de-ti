import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import type { Place } from "@/data/place-types";
import { FEED_PAGE_SIZE, fetchHomeFeedPage, fetchNearbyFeed, type FeedPage } from "@/lib/home-feed";
import { getHomeFeedPage, getHomeNearby, type HomeStart } from "@/lib/home-feed.functions";
import { SPARSE_RESULTS, mergeDuplicatePlaces, type Coordinates, type NearbyPlace } from "@/lib/place-meta";
import { DEFAULT_FILTERS, type PlaceFilterState } from "@/lib/places-filter";
import { assignCovers } from "@/lib/recurso-covers";

const FRESH_FOR = 5 * 60_000;
const NO_PLACES: readonly Place[] = [];
const NO_NEARBY: readonly NearbyPlace[] = [];

function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

interface HomeFeedOptions {
  initial: HomeStart;
  filters: PlaceFilterState;
  seed: number;
  coords: Coordinates | null;
  now: Date | null;
  /** The map needs every match; the list only its pages. */
  mapOpen: boolean;
}

/**
 * The home list, 24 cards at a time. Any change of filter, position or search text starts again
 * from the first page; "Carregar mais" appends the next one.
 */
export function useHomeFeed({ initial, filters, seed, coords, now, mapOpen }: HomeFeedOptions) {
  const query = useDebounced(filters.query.trim(), 300);
  // "Atividades Agora" follows the clock in five-minute steps, so the list is not reloaded every minute.
  const clock =
    filters.context === "now" && now ? new Date(Math.floor(now.getTime() / 300_000) * 300_000).toISOString() : null;
  const request = { filters: { ...filters, query }, seed, coords, now: clock };

  const callPage = useServerFn(getHomeFeedPage);
  const callNearby = useServerFn(getHomeNearby);
  const loadPage = async (offset: number, all: boolean): Promise<FeedPage> => {
    const input = { ...request, offset, all };
    try {
      return await callPage({ data: input });
    } catch {
      // Some networks cannot reach the server function: read straight from the browser.
      return fetchHomeFeedPage({ ...input, limit: FEED_PAGE_SIZE });
    }
  };

  const isStart =
    initial.page.total > 0 &&
    seed === initial.seed &&
    coords === null &&
    clock === null &&
    (Object.keys(DEFAULT_FILTERS) as Array<keyof PlaceFilterState>).every(
      (key) => request.filters[key] === DEFAULT_FILTERS[key],
    );

  const feed = useInfiniteQuery({
    queryKey: ["home-feed", request],
    queryFn: ({ pageParam }) => loadPage(pageParam, false),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const next = pages.length * FEED_PAGE_SIZE;
      return next < last.total ? next : undefined;
    },
    placeholderData: keepPreviousData,
    staleTime: FRESH_FOR,
    // A filter that comes back starts again from its first 24 cards, not from the pages loaded before.
    gcTime: 0,
    ...(isStart ? { initialData: { pages: [initial.page], pageParams: [0] } } : {}),
  });

  const pages = feed.data?.pages;
  const { places, total } = useMemo(() => {
    const loaded = (pages ?? []).flatMap((page) => page.items);
    // One card per place, and no photo twice in the grid; earlier cards never change.
    const visible = assignCovers(mergeDuplicatePlaces(loaded));
    const matching = (pages?.at(-1)?.total ?? 0) - (loaded.length - visible.length);
    return { places: visible, total: Math.max(visible.length, matching) };
  }, [pages]);
  const hasMore = feed.hasNextPage;

  const settled = feed.isSuccess && !feed.isPlaceholderData;
  const sparse = filters.municipality !== "all" && settled && total < SPARSE_RESULTS;
  const excludeIds = places.map((place) => place.id);
  const nearby = useQuery({
    queryKey: ["home-nearby", request.filters, clock, excludeIds],
    enabled: sparse,
    staleTime: FRESH_FOR,
    queryFn: async (): Promise<NearbyPlace[]> => {
      const input = { filters: request.filters, seed, now: clock, excludeIds };
      try {
        return await callNearby({ data: input });
      } catch {
        return fetchNearbyFeed(input);
      }
    },
  });

  const map = useQuery({
    queryKey: ["home-map", request],
    enabled: mapOpen,
    staleTime: FRESH_FOR,
    placeholderData: keepPreviousData,
    queryFn: () => loadPage(0, true),
  });

  return {
    places: feed.data ? places : NO_PLACES,
    /** Listings that match the filters, shown or not. */
    total: hasMore ? total : places.length,
    hasMore,
    loadMore: () => void feed.fetchNextPage(),
    loadingMore: feed.isFetchingNextPage,
    /** Nothing to show yet. */
    pending: feed.isPending,
    /** The cards on screen belong to the previous filters. */
    updating: feed.isPlaceholderData,
    failed: feed.isError,
    retry: () => void feed.refetch(),
    sparse,
    nearby: sparse ? (nearby.data ?? NO_NEARBY) : NO_NEARBY,
    mapPlaces: map.data?.items ?? NO_PLACES,
    mapPending: mapOpen && map.isPending,
  };
}
