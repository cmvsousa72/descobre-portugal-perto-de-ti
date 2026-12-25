import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Compass, Loader2, MapPin } from "lucide-react";
import { useState } from "react";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import {
  AREA_PAGE_SIZE,
  buildDistritoSeo,
  fetchAreaPlaces,
  fetchDistritoPage,
  inArea,
  type DistritoPageData,
} from "@/lib/areas";
import { useLanguage } from "@/lib/i18n";
import { useNow } from "@/lib/visitor";

export const Route = createFileRoute("/distrito/$slug")({
  loader: async ({ params }): Promise<DistritoPageData> => {
    const data = await fetchDistritoPage(params.slug);
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Distrito não encontrado | Portugal365" }] };
    }
    const seo = buildDistritoSeo(loaderData.area);
    return {
      meta: [
        { title: seo.title },
        { name: "description", content: seo.description },
        { property: "og:title", content: seo.title },
        { property: "og:description", content: seo.description },
        { property: "og:type", content: "website" },
      ],
    };
  },
  component: DistritoPage,
});
function DistritoPage() {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const now = useNow();
  const initialData = Route.useLoaderData();
  const { area, concelhos } = initialData;

  const [items, setItems] = useState(initialData.page.items);
  const [total, setTotal] = useState(initialData.page.total);
  const [loadingMore, setLoadingMore] = useState(false);

  const hasMore = items.length < total;

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchAreaPlaces(area.name, null, items.length);
      setItems((prev) => [...prev, ...next.items]);
      setTotal(next.total);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F2EA] text-foreground">
      <SiteHeader currentPath={`/distrito/${area.slug}`} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {pt ? "Voltar ao guia principal" : "Back to main guide"}
        </Link>

        <header className="mt-4 space-y-3 border-b border-border pb-6">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary uppercase">
            <Compass className="h-3.5 w-3.5" />
            {pt ? "Guia Regional Portugal365" : "Portugal365 Regional Guide"}
          </div>
          <h1 className="font-display text-3xl font-bold text-foreground sm:text-5xl">
            {pt ? `O que visitar ${inArea(area.slug, area.name)}` : `What to visit in ${area.name}`}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
            {pt
              ? `${total} locais inventariados (${area.free} gratuitos) distribuídos por ${area.municipalities} concelhos.`
              : `${total} listed places (${area.free} free) across ${area.municipalities} municipalities.`}
          </p>
        </header>

        {concelhos.length > 0 ? (
          <section aria-label={pt ? "Concelhos" : "Municipalities"} className="mt-6 space-y-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground uppercase tracking-wide">
              <MapPin className="h-4 w-4 text-primary" />
              {pt ? `Explorar por Concelho (${concelhos.length})` : `Explore by Municipality (${concelhos.length})`}
            </h2>
            <div className="flex flex-wrap gap-2">
              {concelhos.map((c) => (
                <Link
                  key={c.slug}
                  to="/concelho/$slug"
                  params={{ slug: c.slug }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-primary hover:text-primary"
                >
                  <span>{c.name}</span>
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {c.total}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-8 space-y-6">
          <div className="grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {items.map((place) => (
              <PlaceCard key={place.id} place={place} now={now} />
            ))}
          </div>

          {hasMore ? (
            <div className="flex justify-center pt-4">
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="gap-2 rounded-full bg-white px-8"
              >
                {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {pt
                  ? `Carregar mais (${items.length} de ${total})`
                  : `Load more (${items.length} of ${total})`}
              </Button>
            </div>
          ) : null}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
