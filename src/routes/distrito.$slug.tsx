import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Compass, MapPin } from "lucide-react";
import { AreaError, AreaNotFound, AreaPlaceList, AreaShell, AreaStats } from "@/components/AreaPage";
import { buildDistritoSeo, fetchDistritoPage, inArea } from "@/lib/areas";
import { getDistritoPage } from "@/lib/areas.functions";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";

const ORIGIN = SITE_URL.replace(/\/$/, "");

export const Route = createFileRoute("/distrito/$slug")({
  loader: async ({ params }) => {
    // Server read first; direct read when the visitor's network cannot reach the server function.
    const data = await getDistritoPage({ data: { slug: params.slug } }).catch(() => fetchDistritoPage(params.slug));
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    const area = loaderData?.area;
    if (!area) {
      return { meta: [{ title: "Distrito não encontrado | Portugal365" }, { name: "robots", content: "noindex" }] };
    }
    const seo = buildDistritoSeo(area);
    const url = `${ORIGIN}/distrito/${area.slug}`;
    return {
      meta: [
        { title: seo.title },
        { name: "description", content: seo.description },
        { property: "og:title", content: seo.title },
        { property: "og:description", content: seo.description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  errorComponent: AreaError,
  notFoundComponent: AreaNotFound,
  component: DistritoPage,
});

function DistritoPage() {
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const { area, concelhos, page } = Route.useLoaderData();
  const where = inArea(area.slug, area.name);

  return (
    <AreaShell crumbs={[{ label: area.name }]}>
      <header className="mt-4">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase text-primary">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          {pt ? "Guia Regional Portugal365" : "Portugal365 Regional Guide"}
        </p>
        <h1 className="mt-3 font-display text-3xl leading-tight font-bold text-foreground sm:text-5xl">
          {pt ? `O que visitar ${where}` : `What to visit in ${area.name}`}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {pt
            ? `${area.total} locais inventariados, ${area.free} de entrada gratuita, distribuídos por ${area.municipalities} concelhos.`
            : `${area.total} listed places, ${area.free} with free entry, across ${area.municipalities} municipalities.`}
        </p>
        <AreaStats
          items={[
            { value: area.total, label: pt ? "locais" : "places" },
            { value: area.free, label: pt ? "gratuitos" : "free" },
            { value: area.municipalities, label: pt ? "concelhos" : "municipalities" },
          ]}
        />
      </header>

      {concelhos.length > 0 ? (
        <section aria-labelledby="concelhos-heading" className="mt-8">
          <h2 id="concelhos-heading" className="flex items-center gap-1.5 font-display text-xl font-bold text-foreground">
            <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
            {pt ? `Explorar por concelho (${concelhos.length})` : `Explore by municipality (${concelhos.length})`}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {concelhos.map((concelho) => (
              <li key={concelho.slug}>
                <Link
                  to="/concelho/$slug"
                  params={{ slug: concelho.slug }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-primary hover:text-primary"
                >
                  <span>{concelho.name}</span>
                  {concelho.total > 0 ? (
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {concelho.total}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="locais-heading" className="mt-8">
        <h2 id="locais-heading" className="font-display text-xl font-bold text-foreground">
          {pt ? `Locais ${where}` : `Places in ${area.name}`}
        </h2>
        <AreaPlaceList key={area.slug} district={area.name} municipality={null} first={page} />
      </section>
    </AreaShell>
  );
}
