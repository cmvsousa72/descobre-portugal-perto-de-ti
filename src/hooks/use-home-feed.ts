import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { canonicalMunicipality, getNationalDistrictForMunicipality, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { DayOfWeek, DistrictId, Place, PlaceDistrictId } from "@/data/place-types";
import { getMunicipalityCoords } from "@/lib/concelhos";
import { FEED_PAGE_SIZE, fetchHomeFeedPage, fetchNearbyFeed, type FeedPage } from "@/lib/home-feed";
import { getHomeFeedPage, getHomeNearby, type HomeStart } from "@/lib/home-feed.functions";
import { SPARSE_RESULTS, mergeDuplicatePlaces, type Coordinates, type NearbyPlace } from "@/lib/place-meta";
import { DEFAULT_FILTERS, type PlaceFilterState } from "@/lib/places-filter";
import { supabase } from "@/lib/supabase";

const FRESH_FOR = 5 * 60_000;
const NO_PLACES: readonly Place[] = [];
const NO_NEARBY: readonly NearbyPlace[] = [];
const ALL_WEEK_DAYS: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

const DISTRICT_COORDS: Record<DistrictId, { lat: number; lng: number }> = {
  porto: { lat: 41.1579, lng: -8.6291 },
  lisboa: { lat: 38.7223, lng: -9.1393 },
  algarve: { lat: 37.0179, lng: -7.9308 },
  alentejo: { lat: 38.5714, lng: -7.9135 },
};
const ALL_WEEK_DAYS: readonly DayOfWeek[] = Array.from({ length: 7 }, (_, i) => i as DayOfWeek);
interface GygRow {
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

function mapGygToPlace(row: GygRow): Place {
  const rawDist = norm(row.distrito || "");
  const matched = NATIONAL_DISTRICTS.find((d) => d.id === rawDist || norm(d.label.pt) === rawDist);
  const baseDistrict: PlaceDistrictId = matched ? matched.id : "lisboa";
  const municipality = canonicalMunicipality(baseDistrict, row.concelho || "") || row.concelho || "Portugal";
  const island = getNationalDistrictForMunicipality(municipality);
  const district: PlaceDistrictId = island === "madeira" || island === "acores" ? island : baseDistrict;
  const coords = getMunicipalityCoords(municipality) ?? DISTRICT_COORDS[district as DistrictId] ?? DISTRICT_COORDS.lisboa;
  const scheduleText = row.duracao ? `${row.duracao} • Reserva imediata` : "Reserva imediata • Parceiro GetYourGuide";

  return {
    id: `gyg:${row.slug}`,
    name: { pt: row.titulo, en: row.titulo },
    district,
    municipality,
    type: "paid",
    outdoors: true,
    category: "tours",
    priceFrom: row.preco_desde ? Number(row.preco_desde) : 0,
    featured: false,
    partner: true,
    theme: "atividades",
    happeningSoon: true,
    openDays: ALL_WEEK_DAYS,
    tags: [],
    schedule: { pt: scheduleText, en: scheduleText },
    description: {
      pt: row.descricao || `${row.titulo} — reserva online com confirmação imediata.`,
      en: row.descricao || `${row.titulo} — book online with instant confirmation.`,
    },
    address: { pt: municipality, en: municipality },
    distanceKm: 1.0,
    duration: { pt: row.duracao || "Variável", en: row.duracao || "Flexible" },
    difficulty: "easy",
    bestTime: { pt: "Todo o ano", en: "Year-round" },
    freeParkingTip: { pt: "Confirmar ponto de encontro", en: "Check meeting point" },
    petFriendly: false,
    familyFriendly: true,
    whatToBring: { pt: [], en: [] },
    tips: { pt: [], en: [] },
    lat: coords.lat,
    lng: coords.lng,
    image: row.foto_url,
    website: row.affiliate_url,
  };
}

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
  mapOpen: boolean;
}
export function useHomeFeed({ initial, filters, seed, coords, now, mapOpen }: HomeFeedOptions) {
  const query = useDebounced(filters.query.trim(), 300);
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
    gcTime: 0,
    ...(isStart ? { initialData: { pages: [initial.page], pageParams: [0] } } : {}),
  });

  const allowGyg =
    filters.intent !== "free" &&
    (filters.theme === "all" || filters.theme === "atividades");

  const gygQuery = useQuery({
    queryKey: ["home-gyg-isolated", filters.district, filters.municipality, query, seed],
    enabled: allowGyg && Boolean(supabase),
    staleTime: FRESH_FOR,
    queryFn: async (): Promise<Place[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase.from("gyg_tours").select("*").eq("ativo", true).limit(600);
      if (error || !data) return [];
      const qNorm = norm(query);
      const muniNorm = filters.municipality !== "all" ? norm(filters.municipality) : "";

      const filtered = (data as GygRow[])
        .filter((r) => Boolean(r.foto_url) && Boolean(r.affiliate_url))
        .map(mapGygToPlace)
        .filter((p) => {
          if (filters.district !== "all" && p.district !== filters.district) return false;
          if (muniNorm && !norm(p.municipality).includes(muniNorm)) return false;
          if (qNorm && !norm(`${p.name.pt} ${p.municipality} ${p.description.pt}`).includes(qNorm)) return false;
          return true;
        });

      const offset = filtered.length > 0 ? seed % filtered.length : 0;
      return [...filtered.slice(offset), ...filtered.slice(0, offset)];
    },
  });

  const pages = feed.data?.pages;
  const { places, total } = useMemo(() => {
    const loaded = (pages ?? []).flatMap((page) => page.items);
    const baseVisible = mergeDuplicatePlaces(loaded);
    const matching = (pages?.at(-1)?.total ?? 0) - (loaded.length - baseVisible.length);
    const baseTotal = Math.max(baseVisible.length, matching);

    if (!allowGyg || !gygQuery.data?.length) {
      return { places: baseVisible, total: baseTotal };
    }

    const gygList = gygQuery.data;

    if (filters.intent === "partners" || filters.theme === "atividades") {
      const combined = mergeDuplicatePlaces([...baseVisible, ...gygList]);
      return { places: combined, total: combined.length };
    }

    const mixed: Place[] = [];
    let gygIdx = 0;
    for (let i = 0; i < baseVisible.length; i += 1) {
      mixed.push(baseVisible[i]!);
      if ((i + 1) % 3 === 0 && gygIdx < gygList.length) {
        mixed.push(gygList[gygIdx]!);
        gygIdx += 1;
      }
    }
    if (filters.district !== "all" || filters.municipality !== "all" || query !== "") {
      while (gygIdx < gygList.length) {
        mixed.push(gygList[gygIdx]!);
        gygIdx += 1;
      }
    }

    return { places: mixed, total: baseTotal + gygList.length };
  }, [pages, allowGyg, gygQuery.data, filters.intent, filters.theme, filters.district, filters.municipality, query]);

  const hasMore = feed.hasNextPage;
  const settled = feed.isSuccess && !feed.isPlaceholderData;
  const sparse = filters.municipality !== "all" && settled && total < SPARSE_RESULTS;
  const excludeIds = places.filter((p) => !p.id.startsWith("gyg:")).map((place) => place.id);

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
    total: hasMore ? total : places.length,
    hasMore,
    loadMore: () => void feed.fetchNextPage(),
    loadingMore: feed.isFetchingNextPage,
    pending: feed.isPending,
    updating: feed.isPlaceholderData,
    failed: feed.isError,
    retry: () => void feed.refetch(),
    sparse,
    nearby: sparse ? (nearby.data ?? NO_NEARBY) : NO_NEARBY,
    mapPlaces: map.data?.items ?? NO_PLACES,
    mapPending: mapOpen && map.isPending,
  };
}
export function useHomeFeed({ initial, filters, seed, coords, now, mapOpen }: HomeFeedOptions) {
  const query = useDebounced(filters.query.trim(), 300);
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
    gcTime: 0,
    ...(isStart ? { initialData: { pages: [initial.page], pageParams: [0] } } : {}),
  });

  const allowGyg =
    filters.intent !== "free" &&
    (filters.theme === "all" || filters.theme === "atividades");

  const coordsKey = coords ? `${coords.lat.toFixed(2)},${coords.lng.toFixed(2)}` : "none";

  const gygQuery = useQuery({
    queryKey: ["home-gyg-isolated", filters.district, filters.municipality, query, seed, coordsKey],
    enabled: allowGyg && Boolean(supabase),
    staleTime: FRESH_FOR,
    queryFn: async (): Promise<Place[]> => {
      if (!supabase) return [];
      const { data, error } = await supabase.from("gyg_tours").select("*").eq("ativo", true).limit(600);
      if (error || !data) return [];
      const qNorm = norm(query);
      const muniNorm = filters.municipality !== "all" ? norm(filters.municipality) : "";

      const filtered = (data as GygRow[])
        .filter((r) => Boolean(r.foto_url) && Boolean(r.affiliate_url))
        .map(mapGygToPlace)
        .filter((p) => {
          if (filters.district !== "all" && p.district !== filters.district) return false;
          if (muniNorm && !norm(p.municipality).includes(muniNorm)) return false;
          if (qNorm && !norm(`${p.name.pt} ${p.municipality} ${p.description.pt}`).includes(qNorm)) return false;
          if (coords && filters.district === "all" && filters.municipality === "all") {
            return distanceKm(coords, p) <= MAX_GYG_NEARBY_KM;
          }
          return true;
        });

      if (coords) {
        return sortByProximity(filtered, coords);
      }

      const offset = filtered.length > 0 ? seed % filtered.length : 0;
      return [...filtered.slice(offset), ...filtered.slice(0, offset)];
    },
  });

  const pages = feed.data?.pages;
  const { places, total } = useMemo(() => {
    const loaded = (pages ?? []).flatMap((page) => page.items);
    const baseVisible = mergeDuplicatePlaces(loaded);
    const matching = (pages?.at(-1)?.total ?? 0) - (loaded.length - baseVisible.length);
    const baseTotal = Math.max(baseVisible.length, matching);

    if (!allowGyg || !gygQuery.data?.length) {
      return { places: baseVisible, total: baseTotal };
    }

    const gygList = gygQuery.data;

    if (filters.intent === "partners" || filters.theme === "atividades") {
      const combined = mergeDuplicatePlaces([...baseVisible, ...gygList]);
      return { places: coords ? sortByProximity(combined, coords) : combined, total: combined.length };
    }

    const mixed: Place[] = [];
    let gygIdx = 0;
    for (let i = 0; i < baseVisible.length; i += 1) {
      mixed.push(baseVisible[i]!);
      if ((i + 1) % 3 === 0 && gygIdx < gygList.length) {
        mixed.push(gygList[gygIdx]!);
        gygIdx += 1;
      }
    }
    if (filters.district !== "all" || filters.municipality !== "all" || query !== "") {
      while (gygIdx < gygList.length) {
        mixed.push(gygList[gygIdx]!);
        gygIdx += 1;
      }
    }

    return { places: mixed, total: baseTotal + gygList.length };
  }, [pages, allowGyg, gygQuery.data, filters.intent, filters.theme, filters.district, filters.municipality, query, coords]);

  const hasMore = feed.hasNextPage;
  const settled = feed.isSuccess && !feed.isPlaceholderData;
  const sparse = filters.municipality !== "all" && settled && total < SPARSE_RESULTS;
  const excludeIds = places.filter((p) => !p.id.startsWith("gyg:")).map((place) => place.id);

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
    total: hasMore ? total : places.length,
    hasMore,
    loadMore: () => void feed.fetchNextPage(),
    loadingMore: feed.isFetchingNextPage,
    pending: feed.isPending,
    updating: feed.isPlaceholderData,
    failed: feed.isError,
    retry: () => void feed.refetch(),
    sparse,
    nearby: sparse ? (nearby.data ?? NO_NEARBY) : NO_NEARBY,
    mapPlaces: map.data?.items ?? NO_PLACES,
    mapPending: mapOpen && map.isPending,
  };
}
