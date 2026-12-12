import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { PlaceDetail, PlaceNotFound } from "@/components/PlaceDetail";
import { getPlaceById } from "@/data/places";
import type { Place } from "@/data/place-types";
import { getComercioPlaceBySlug, getPartnerInventory, type PartnerInventory } from "@/lib/inventory.functions";
import { coverSources } from "@/lib/place-cover";
import { getLocalSlug } from "@/lib/place-meta";

const NO_PARTNERS: PartnerInventory = { partners: [], recommendations: {} };

async function loadPlace(placeId: string): Promise<Place | null> {
  const staticPlace = getPlaceById(placeId);
  if (staticPlace) return staticPlace;
  if (placeId.startsWith("comercio:")) {
    return getComercioPlaceBySlug({ data: { slug: placeId.replace("comercio:", "") } }).catch(() => null);
  }
  return null;
}

export const Route = createFileRoute("/locais/$placeId")({
  loader: async ({ params }) => {
    // Resources, monuments and viewpoints live at /local/<slug>: old addresses move there for good.
    const localSlug = getLocalSlug(params.placeId);
    if (localSlug) throw redirect({ to: "/local/$slug", params: { slug: localSlug }, statusCode: 301 });
    const [place, extras] = await Promise.all([
      loadPlace(params.placeId),
      getPartnerInventory().catch(() => NO_PARTNERS),
    ]);
    if (!place) throw notFound();
    return { place, partners: extras.partners, recommendations: extras.recommendations };
  },
  head: ({ loaderData }) => {
    const place = loaderData?.place;
    const title = place
      ? `${place.name.pt} — Portugal365`
      : "Local não encontrado — Portugal365";
    const description = place
      ? place.description.pt
      : "Guia hiperlocal bilingue do Portugal365.";
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    const shareImage = place ? coverSources(place.image, 1280)[0] : undefined;
    if (shareImage?.startsWith("https://")) {
      meta.push({ property: "og:image", content: shareImage });
      meta.push({ name: "twitter:image", content: shareImage });
    }
    return { meta };
  },
  notFoundComponent: PlaceNotFound,
  component: PlaceDetailPage,
});

function PlaceDetailPage() {
  const { place, partners, recommendations } = Route.useLoaderData();
  return <PlaceDetail place={place} partners={partners} recommendations={recommendations} />;
}
