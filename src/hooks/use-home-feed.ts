import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import type { Place } from "@/data/place-types";
import { FEED_PAGE_SIZE, fetchHomeFeedPage, fetchNearbyFeed, type FeedPage } from "@/lib/home-feed";
import { getHomeFeedPage, getHomeNearby, type HomeStart } from "@/lib/home-feed.functions";
import {
  SPARSE_RESULTS,
  mergeDuplicatePlaces,
  sortByProximity,
  type Coordinates,
  type NearbyPlace,
} from "@/lib/place-meta";
import { DEFAULT_FILTERS, type PlaceFilterState } from "@/lib/places-filter";

const FRESH_FOR = 5 * 60_000;
const NO_PLACES: readonly Place[] = [];
const NO_NEARBY: readonly NearbyPlace[] = [];
function useDebouncedQuery(value: string, scope: string, delay: number): string {
  const [settled, setSettled] = useState({ value, scope });
  useEffect(() => {
    if (!value || scope !== settled.scope) { setSettled({ value, scope }); return; }
    const timer = setTimeout(() => setSettled({ value, scope }), delay);
    return () => clearTimeout(timer);
  }, [value, scope, delay, settled.scope]);
  // New topics/regions and clearing the search take effect immediately; only typing is debounced.
  return !value || settled.scope !== scope ? value : settled.value;
}

interface HomeFeedOptions {
  initial: HomeStart;
  filters: PlaceFilterState;
  seed: number;
  coords: Coordinates | null;
  now: Date | null;
  mapOpen: boolean;
}
export function useHomeFeed({ initial, filters, seed, coords, now, mapOpen }: HomeFeedOptions) {
  const scope = JSON.stringify([filters.district, filters.municipality, filters.parish, filters.intent, filters.theme, filters.kinds, filters.context]);
  const query = useDebouncedQuery(filters.query.trim(), scope, 300);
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
      return fetchHomeFeedPage({ ...input, limit: FEED_PAGE_SIZE });
    }
  };

  const isStart =
    initial.page.total > 0 &&
    !filters.kinds &&
    seed === initial.seed &&
    coords === null &&
    clock === null &&
    (Object.keys(DEFAULT_FILTERS) as Array<keyof PlaceFilterState>).every(
      (key) => request.filters[key] === (key === "intent" ? "free" : DEFAULT_FILTERS[key]),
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
    gcTime: 15 * 60_000,
    ...(isStart ? { initialData: { pages: [initial.page], pageParams: [0] } } : {}),
  });

  const pages = feed.data?.pages;
  const { places, total } = useMemo(() => {
    const loaded=(pages ?? []).flatMap(page=>page.items);
    const unique=mergeDuplicatePlaces(loaded);
    return { places: coords ? sortByProximity(unique,coords) : unique, total: Math.max(unique.length,(pages?.at(-1)?.total??0)-(loaded.length-unique.length)) };
  },[pages,coords]);

  const hasMore = feed.hasNextPage;
  const settled = feed.isSuccess && !feed.isPlaceholderData;
  const sparse = filters.municipality !== "all" && settled && total < SPARSE_RESULTS;
  const excludeIds = places.slice(0,50).map((place) => place.id);

  const nearby = useQuery({
    queryKey: ["home-nearby", request.filters, coords, clock, excludeIds],
    enabled: sparse,
    staleTime: FRESH_FOR,
    queryFn: async (): Promise<NearbyPlace[]> => {
      const input = { filters: request.filters, seed, now: clock, coords, excludeIds };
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
    gcTime: 10 * 60_000,
    queryFn: () => loadPage(0, true),
  });

  return {
    places: feed.data && !feed.isPlaceholderData ? places : NO_PLACES,
    total: feed.isPlaceholderData ? 0 : hasMore ? total : places.length,
    hasMore,
    loadMore: () => void feed.fetchNextPage(),
    loadingMore: feed.isFetchingNextPage,
    loadedPages: feed.isPlaceholderData ? 0 : (pages?.length ?? 0),
    loadMoreFailed: feed.isFetchNextPageError,
    pending: feed.isPending || feed.isPlaceholderData,
    updating: feed.isPlaceholderData,
    nationalFreeReady: settled && !filters.kinds && coords === null && (Object.keys(DEFAULT_FILTERS) as Array<keyof PlaceFilterState>).every(key => request.filters[key] === (key === "intent" ? "free" : DEFAULT_FILTERS[key])),
    failed: feed.isError,
    retry: () => void feed.refetch(),
    sparse,
    nearby: sparse ? (nearby.data ?? NO_NEARBY) : NO_NEARBY,
    mapPlaces: map.isPlaceholderData ? NO_PLACES : map.data?.items ?? NO_PLACES,
    mapPending: mapOpen && (map.isPending || map.isPlaceholderData),
    mapSettled: mapOpen && map.isSuccess && !map.isPlaceholderData,
  };
}
