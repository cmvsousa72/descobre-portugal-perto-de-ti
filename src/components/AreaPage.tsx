import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PreviousPageLink } from "@/components/PreviousPageLink";
import { Button } from "@/components/ui/button";
import { AREA_PAGE_SIZE, fetchAreaPlaces, type AreaPlacesPage } from "@/lib/areas";
import { getAreaPlaces } from "@/lib/areas.functions";
import { useLanguage } from "@/lib/i18n";
import { mergeDuplicatePlaces } from "@/lib/place-meta";
import { useNow } from "@/lib/visitor";

export interface Crumb {
  label: string;
  /** Slug of the district page; the last crumb has none. */
  districtSlug?: string;
}

/** Header, breadcrumb, title block and footer shared by the district and municipality pages. */
export function AreaShell({ crumbs, children }: { crumbs: readonly Crumb[]; children: ReactNode }) {
  const { lang } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <PreviousPageLink className="mb-2" />
        <nav aria-label={lang === "pt" ? "Caminho" : "Breadcrumb"}>
          <ol className="flex flex-wrap items-center gap-1 text-xs font-medium text-muted-foreground sm:text-sm">
            <li>
              <Link to="/" className="text-primary hover:underline">
                {lang === "pt" ? "Início" : "Home"}
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <li key={crumb.label} className="flex items-center gap-1">
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                {crumb.districtSlug ? (
                  <Link to="/distrito/$slug" params={{ slug: crumb.districtSlug }} className="text-primary hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-foreground">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function AreaStats({ items }: { items: ReadonlyArray<{ value: number; label: string }> }) {
  return (
    <dl className="mt-5 flex flex-wrap gap-2.5">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border border-border bg-card px-4 py-2.5">
          <dd className="font-display text-2xl font-bold text-foreground tabular-nums">{item.value}</dd>
          <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
        </div>
      ))}
    </dl>
  );
}

interface AreaPlaceListProps {
  district: string;
  municipality: string | null;
  first: AreaPlacesPage;
}

/** The places of an area, 24 at a time, with "Carregar mais". */
export function AreaPlaceList({ district, municipality, first }: AreaPlaceListProps) {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const now = useNow();
  const call = useServerFn(getAreaPlaces);
  const feed = useInfiniteQuery({
    queryKey: ["area-places", district, municipality],
    queryFn: async ({ pageParam }) => {
      try {
        return await call({ data: { district, municipality, offset: pageParam } });
      } catch {
        // Some networks cannot reach the server function: read straight from the browser.
        return fetchAreaPlaces(district, municipality, pageParam);
      }
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const next = pages.length * AREA_PAGE_SIZE;
      return next < last.total ? next : undefined;
    },
    initialData: { pages: [first], pageParams: [0] },
    staleTime: 5 * 60_000,
    gcTime: 15 * 60_000,
  });

  const pages = feed.data.pages;
  const { places, total } = useMemo(() => {
    const loaded = pages.flatMap((page) => page.items);
    const visible = mergeDuplicatePlaces(loaded);
    return { places: visible, total: Math.max(visible.length, (pages.at(-1)?.total ?? 0) - (loaded.length - visible.length)) };
  }, [pages]);

  if (places.length === 0) {
    return (
      <p className="mt-6 rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
        {pt ? "Ainda não há locais publicados aqui." : "No places published here yet."}
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-8">
      <div className="grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {places.map((place) => (
          <PlaceCard key={place.id} place={place} now={now} />
        ))}
      </div>
      <div className="flex flex-col items-center gap-3">
        <p role="status" className="text-sm text-muted-foreground tabular-nums">
          {pt
            ? `A mostrar ${places.length} de ${feed.hasNextPage ? total : places.length} locais`
            : `Showing ${places.length} of ${feed.hasNextPage ? total : places.length} places`}
        </p>
        {feed.isFetchNextPageError ? (
          <p role="alert" className="text-sm text-destructive">
            {pt ? "Não foi possível carregar mais locais. Tenta de novo." : "Could not load more places. Try again."}
          </p>
        ) : null}
        {feed.hasNextPage ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void feed.fetchNextPage()}
            disabled={feed.isFetchingNextPage}
            className="h-11 rounded-full px-8 text-sm font-semibold"
          >
            {feed.isFetchingNextPage ? (pt ? "A carregar…" : "Loading…") : pt ? "Carregar mais" : "Load more"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function AreaNotFound() {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  return (
    <AreaShell crumbs={[]}>
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">{pt ? "Página não encontrada" : "Page not found"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {pt ? "Não encontrámos esta zona. Escolhe um distrito no fundo da página." : "We could not find this area. Pick a district at the bottom of the page."}
        </p>
        <Button asChild className="mt-6 rounded-full px-6">
          <Link to="/">{pt ? "Voltar ao guia" : "Back to the guide"}</Link>
        </Button>
      </div>
    </AreaShell>
  );
}

export function AreaError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const { lang } = useLanguage();
  const pt = lang === "pt";
  return (
    <AreaShell crumbs={[]}>
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">{pt ? "Não foi possível abrir esta página" : "This page did not load"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{pt ? "Tenta de novo dentro de momentos." : "Please try again in a moment."}</p>
        <Button
          type="button"
          className="mt-6 rounded-full px-6"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          {pt ? "Tentar novamente" : "Try again"}
        </Button>
      </div>
    </AreaShell>
  );
}
