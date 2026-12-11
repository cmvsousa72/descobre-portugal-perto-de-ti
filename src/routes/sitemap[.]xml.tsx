import { createFileRoute } from "@tanstack/react-router";
import { PLACES } from "@/data/places";
import { fetchComercioLocalAsPlaces } from "@/lib/comercio-local";
import { fetchActiveEmpresasAsPlaces } from "@/lib/empresas-feed";
import { getPlacePath, mergeDuplicatePlaces } from "@/lib/place-meta";
import { SITE_URL } from "@/lib/plan-generator";
import { fetchRecursosTuristicosAsPlaces } from "@/lib/recursos-turisticos";

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Every public page: home, Para Empresas and one entry per listing read from the database. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Always the official address, so previews and the lovable.app address list the same pages.
        const origin = SITE_URL.replace(/\/$/, "");
        const [empresas, recursos, comercio] = await Promise.all([
          fetchActiveEmpresasAsPlaces().catch(() => []),
          fetchRecursosTuristicosAsPlaces().catch(() => []),
          fetchComercioLocalAsPlaces().catch(() => []),
        ]);
        const places = mergeDuplicatePlaces([...empresas, ...PLACES, ...recursos, ...comercio]);
        const paths = ["/", "/empresas", ...places.map(getPlacePath)];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`).join("\n")}
</urlset>`;
        return new Response(xml, {
          headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
