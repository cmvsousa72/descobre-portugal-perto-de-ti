import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { MunicipalAgenda } from "@/components/MunicipalAgenda";
import { AreaError, AreaNotFound, AreaPlaceList, AreaShell, AreaStats } from "@/components/AreaPage";
import { buildConcelhoSeo, fetchConcelhoPage } from "@/lib/areas";
import { getConcelhoPage } from "@/lib/areas.functions";
import { useLanguage } from "@/lib/i18n";
import { SITE_URL } from "@/lib/plan-generator";

const ORIGIN = SITE_URL.replace(/\/$/, "");

export const Route = createFileRoute("/concelho/$slug")({
  loader: async ({ params }) => {
    // Server read first; direct read when the server call fails.
    const data = await getConcelhoPage({ data: { slug: params.slug } }).catch(() => fetchConcelhoPage(params.slug));
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    const area = loaderData?.area;
    if (!area) {
      // Unknown address, or one that two municipalities share: nothing to index.
      return { meta: [{ title: "Escolhe o concelho | Portugal365" }, { name: "robots", content: "noindex" }] };
    }
    const seo = buildConcelhoSeo(area);
    const url = `${ORIGIN}/concelho/${area.slug}`;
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
              { "@type": "ListItem", position: 2, name: area.district, item: `${ORIGIN}/distrito/${area.districtSlug}` },
              { "@type": "ListItem", position: 3, name: area.name, item: url },
            ],
          }),
        },
      ],
    };
  },
  errorComponent: AreaError,
  notFoundComponent: AreaNotFound,
  component: ConcelhoPage,
});

function ConcelhoPage() {
  const { area, options, page } = Route.useLoaderData();
  const { lang } = useLanguage();
  const pt = lang === "pt";

  if (!area) {
    return (
      <AreaShell crumbs={[]}>
        <header className="mt-4">
          <h1 className="font-display text-3xl font-bold text-foreground">
            {pt ? "Há mais de um concelho com este nome" : "More than one municipality has this name"}
          </h1>
          <ul className="mt-5 flex flex-wrap gap-2">
            {options.map((option) => (
              <li key={option.slug}>
                <Link
                  to="/concelho/$slug"
                  params={{ slug: option.slug }}
                  className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-semibold text-primary hover:border-primary/50"
                >
                  {option.name} ({option.district})
                </Link>
              </li>
            ))}
          </ul>
        </header>
      </AreaShell>
    );
  }

  return (
    <AreaShell crumbs={[{ label: area.district, districtSlug: area.districtSlug }, { label: area.name }]}>
      <header className="mt-4">
        <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
          {pt ? `O que visitar em ${area.name}` : `What to visit in ${area.name}`}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {pt
            ? `${area.total} ${area.total === 1 ? "local" : "locais"} no concelho de ${area.name} (${area.district}), ${area.free} de entrada gratuita, com horários, preços e mapa.`
            : `${area.total} ${area.total === 1 ? "place" : "places"} in ${area.name} (${area.district}), ${area.free} of them free, with opening hours, prices and map.`}
        </p>
        <AreaStats
          items={[
            { value: area.total, label: pt ? (area.total === 1 ? "local" : "locais") : area.total === 1 ? "place" : "places" },
            { value: area.free, label: pt ? (area.free === 1 ? "gratuito" : "gratuitos") : "free" },
          ]}
        />
      </header>

      <MunicipalAgenda district={area.districtSlug} municipality={area.name}/>
      <section aria-labelledby="locais-heading" className="mt-8">
        <h2 id="locais-heading" className="font-display text-xl font-bold text-foreground">
          {pt ? `Locais em ${area.name}` : `Places in ${area.name}`}
        </h2>
        <AreaPlaceList key={area.slug} district={area.district} municipality={area.name} first={page} />
      </section>
    </AreaShell>
  );
}
