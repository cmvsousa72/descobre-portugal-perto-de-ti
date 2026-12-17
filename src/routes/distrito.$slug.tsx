import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AreaError, AreaNotFound, AreaPlaceList, AreaShell, AreaStats } from "@/components/AreaPage";
import { buildDistritoSeo, fetchDistritoPage, inArea } from "@/lib/areas";
import { getDistritoPage } from "@/lib/areas.functions";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";

const ORIGIN = SITE_URL.replace(/\/$/, "");

export const Route = createFileRoute("/distrito/$slug")({
  loader: async ({ params }) => {
    // Server read first; direct read when the server call fails.
    const data = await getDistritoPage({ data: { slug: params.slug } }).catch(() => fetchDistritoPage(params.slug));
    if (!data) throw notFound();
    return data;
  },
  head: ({ params, loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Distrito não encontrado | Portugal365" }, { name: "robots", content: "noindex" }] };
    }
    const seo = buildDistritoSeo(loaderData.area);
    const url = `${ORIGIN}/distrito/${params.slug}`;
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
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Portugal365", item: `${ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: loaderData.area.name, item: url },
            ],
          }),
        },
      ],
    };
  },
  errorComponent: AreaError,
  notFoundComponent: AreaNotFound,
  component: DistritoPage,
});

function DistritoPage() {
  const { area, concelhos, page } = Route.useLoaderData();
  const { lang } = useLanguage();
  const pt = lang === "pt";
  const island = area.slug === "madeira" || area.slug === "acores";

  return (
    <AreaShell crumbs={[{ label: area.name }]}>
      <header className="mt-4">
        <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
          {pt ? `O que visitar ${inArea(area.slug, area.name)}` : `What to visit in ${area.name}`}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {pt
            ? `${area.total} locais ${island ? inArea(area.slug, area.name) : `no distrito de ${area.name}`}, ${area.free} de entrada gratuita: museus, monumentos, miradouros, praias, jardins e passadiços com horários, preços e mapa.`
            : `${area.total} places in ${area.name}, ${area.free} of them free: museums, monuments, viewpoints, beaches, gardens and boardwalks with opening hours, prices and map.`}
        </p>
        <AreaStats
          items={[
            { value: area.total, label: pt ? "locais" : "places" },
            { value: area.free, label: pt ? "gratuitos" : "free" },
            { value: area.municipalities, label: pt ? "concelhos" : "municipalities" },
          ]}
        />
      </header>

      <section aria-label={pt ? "Tours e atividades" : "Tours and activities"} className="mt-8">
        <div
          key={area.slug}
          data-gyg-widget="auto"
          data-gyg-partner-id="KQ9YODF"
          data-gyg-cmp="portugal365-auto"
        />
      </section>

      {concelhos.length > 0 ? (
        <section aria-labelledby="concelhos-heading" className="mt-8">
          <h2 id="concelhos-heading" className="font-display text-xl font-bold text-foreground">
            {pt ? "Concelhos" : "Municipalities"}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {concelhos.map((concelho) => (
              <li key={concelho.slug}>
                <Link
                  to="/concelho/$slug"
                  params={{ slug: concelho.slug }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {concelho.name}
                  <span className="text-xs text-muted-foreground tabular-nums">{concelho.total}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="locais-heading" className="mt-10">
        <h2 id="locais-heading" className="font-display text-xl font-bold text-foreground">
          {pt ? `Locais ${inArea(area.slug, area.name)}` : `Places in ${area.name}`}
        </h2>
        <AreaPlaceList key={area.slug} district={area.name} municipality={null} first={page} />
      </section>
    </AreaShell>
  );
}
