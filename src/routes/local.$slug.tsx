import { createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { AreaError } from "@/components/AreaPage";
import { PlaceDetail, PlaceNotFound } from "@/components/PlaceDetail";
import { getDistrictLabel } from "@/data/places";
import { clip, fetchLocalPage, getDistrictPage } from "@/lib/areas";
import { getLocalPage } from "@/lib/areas.functions";
import { getPartnerInventory, type PartnerInventory } from "@/lib/inventory.functions";
import { coverSources } from "@/lib/place-cover";
import { isFreeAccess } from "@/lib/place-meta";
import { SITE_URL } from "@/lib/plan-generator";

const ORIGIN = SITE_URL.replace(/\/$/, "");
const NO_PARTNERS: PartnerInventory = { partners: [], recommendations: {} };

/** The indexable page of a resource, monument or viewpoint, read from the unified view by its slug. */
export const Route = createFileRoute("/local/$slug")({
  loader: async ({ params }) => {
    const [local, extras] = await Promise.all([
      // Server read first; direct read when the server call fails.
      getLocalPage({ data: { slug: params.slug } }).catch(() => fetchLocalPage(params.slug)),
      getPartnerInventory().catch(() => NO_PARTNERS),
    ]);
    if (!local) throw notFound();
    return { ...local, partners: extras.partners, recommendations: extras.recommendations };
  },
  head: ({ params, loaderData }) => {
    const place = loaderData?.place;
    if (!place) {
      return { meta: [{ title: "Local não encontrado | Portugal365" }, { name: "robots", content: "noindex" }] };
    }
    const district = getDistrictLabel(place.district).pt;
    const title = `${place.name.pt} — ${place.municipality}, ${district} | Portugal365`;
    const description =
      clip(place.description.pt) ||
      `Horários, preço, mapa e como chegar a ${place.name.pt}, em ${place.municipality} (${district}).`;
    const url = `${ORIGIN}/local/${params.slug}`;
    const districtPage = getDistrictPage(place.district);
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    const shareImage = coverSources(place.image, 1280)[0];
    if (shareImage?.startsWith("https://")) {
      meta.push({ property: "og:image", content: shareImage });
      meta.push({ name: "twitter:image", content: shareImage });
    }
    const crumbs = [
      { name: "Portugal365", item: `${ORIGIN}/` },
      ...(districtPage ? [{ name: districtPage.name, item: `${ORIGIN}/distrito/${districtPage.slug}` }] : []),
      ...(loaderData.municipality
        ? [{ name: loaderData.municipality.name, item: `${ORIGIN}/concelho/${loaderData.municipality.slug}` }]
        : []),
      { name: place.name.pt, item: url },
    ];
    return {
      meta,
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "TouristAttraction",
            name: place.name.pt,
            description,
            url,
            ...(shareImage?.startsWith("https://") ? { image: shareImage } : {}),
            isAccessibleForFree: isFreeAccess(place),
            geo: { "@type": "GeoCoordinates", latitude: place.lat, longitude: place.lng },
            address: {
              "@type": "PostalAddress",
              addressLocality: place.municipality,
              addressRegion: district,
              addressCountry: "PT",
            },
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })),
          }),
        },
      ],
    };
  },
  errorComponent: LocalError,
  notFoundComponent: PlaceNotFound,
  component: LocalPage,
});

function LocalError(props: ErrorComponentProps) {
  return <AreaError {...props} />;
}

function LocalPage() {
  const { place, municipality, partners, recommendations } = Route.useLoaderData();
  return (
    <>
      <PlaceDetail
        place={place}
        partners={partners}
        recommendations={recommendations}
        areaLinks={{ district: getDistrictPage(place.district), municipality }}
        showMap
      />
      <section className="mx-auto max-w-5xl px-4 pb-12">
        <div
          key={place.slug}
          data-gyg-widget="auto"
          data-gyg-partner-id="KQ9YODF"
          data-gyg-cmp="portugal365-auto"
        />
      </section>
    </>
  );
}
