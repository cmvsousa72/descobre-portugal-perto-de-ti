import { createFileRoute } from "@tanstack/react-router";
import { PLACES } from "@/data/places";
import { fetchAreaPaths } from "@/lib/areas";
import { fetchComercioLocalAsPlaces } from "@/lib/comercio-local";
import { fetchActiveEmpresasAsPlaces } from "@/lib/empresas-feed";
import { getPlacePath, mergeDuplicatePlaces } from "@/lib/place-meta";
import { SITE_URL } from "@/lib/plan-generator";
import { fetchInventoryPlaces } from "@/lib/pontos-interesse";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function normalizePath(path: string): string {
  const clean = path.split("?")[0]?.split("#")[0] || "/";
  return clean === "/" ? "/" : clean.replace(/\/+$/, "") || "/";
}

/** Every public page: core routes, areas and one entry per listing read from the database. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const origin = SITE_URL.replace(/\/$/, "");
        const [empresas, recursos, comercio, areas] = await Promise.all([
          fetchActiveEmpresasAsPlaces().catch(() => []),
          fetchInventoryPlaces().catch(() => []),
          fetchComercioLocalAsPlaces().catch(() => []),
          fetchAreaPaths().catch(() => []),
        ]);

        const places = mergeDuplicatePlaces([
          ...empresas,
          ...PLACES,
          ...recursos,
          ...comercio,
        ]);

        const rawPaths = [
          "/",
          "/kit-qr",
          "/aderir",
          "/afiliados",
          "/embaixadores",
          "/municipios",
          "/empresas",
          "/roteiro",
          "/sugerir",
          ...areas,
          ...places.map(getPlacePath),
        ];

        const uniquePaths = Array.from(new Set(rawPaths.map(normalizePath)));

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniquePaths
  .map((path) => {
    const priority = path === "/" ? "1.0" : path === "/kit-qr" || path === "/aderir" ? "0.9" : "0.7";
    return `  <url><loc>${escapeXml(`${origin}${path}`)}</loc><priority>${priority}</priority></url>`;
  })
  .join("\n")}
</urlset>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
