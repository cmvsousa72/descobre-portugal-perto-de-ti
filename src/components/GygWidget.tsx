import type { Coordinates } from "@/lib/place-meta";
import { distanceKm } from "@/lib/place-meta";

interface GygWidgetProps {
  query: string;
  cmp?: string;
  items?: number;
  coords?: Coordinates | null;
}

const GYG_HUBS: ReadonlyArray<{ name: string; lat: number; lng: number }> = [
  { name: "Lagoa, Algarve, Portugal", lat: 37.135, lng: -8.452 },
  { name: "Albufeira, Algarve, Portugal", lat: 37.089, lng: -8.247 },
  { name: "Lagos, Algarve, Portugal", lat: 37.102, lng: -8.673 },
  { name: "Faro, Algarve, Portugal", lat: 37.019, lng: -7.93 },
  { name: "Lisboa, Portugal", lat: 38.722, lng: -9.139 },
  { name: "Sintra, Portugal", lat: 38.802, lng: -9.381 },
  { name: "Porto, Portugal", lat: 41.157, lng: -8.629 },
  { name: "Coimbra, Portugal", lat: 40.203, lng: -8.41 },
  { name: "Évora, Alentejo, Portugal", lat: 38.571, lng: -7.913 },
  { name: "Funchal, Madeira, Portugal", lat: 32.666, lng: -16.924 },
  { name: "Ponta Delgada, Açores, Portugal", lat: 37.741, lng: -25.675 },
];

function resolveNearestHub(coords: Coordinates): string {
  let best = GYG_HUBS[0]!;
  let bestDist = distanceKm(coords, best);
  for (const hub of GYG_HUBS) {
    const d = distanceKm(coords, hub);
    if (d < bestDist) {
      best = hub;
      bestDist = d;
    }
  }
  return best.name;
}

export function GygWidget({ query, cmp = "portugal365-home", items = 3, coords = null }: GygWidgetProps) {
  const host = ["widget", "getyourguide", "com"].join(".");
  const scriptSrc = `https://${host}/dist/pa.umd.production.min.js`;
  const trimmed = query.trim();

  const contextualQuery =
    trimmed && trimmed.toLowerCase() !== "portugal"
      ? trimmed.toLowerCase().includes("portugal")
        ? trimmed
        : `${trimmed}, Portugal`
      : coords
        ? resolveNearestHub(coords)
        : "Portugal";

  const cleanQuery = contextualQuery.replace(/"/g, "&quot;");

  const srcDoc = `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; padding: 0; background: transparent; font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body>
  <div
    data-gyg-widget="activities"
    data-gyg-partner-id="KQ9YODF"
    data-gyg-locale-code="pt-PT"
    data-gyg-currency="EUR"
    data-gyg-number-of-items="${items}"
    data-gyg-cmp="${cmp}"
    data-gyg-q="${cleanQuery}"
  ></div>
  <script async defer src="${scriptSrc}" data-gyg-partner-id="KQ9YODF"></script>
</body>
</html>`;

  return (
    <iframe
      key={`${cleanQuery}-${items}`}
      srcDoc={srcDoc}
      title={`Atividades GetYourGuide em ${contextualQuery}`}
      className="h-[430px] w-full border-0 bg-transparent"
      loading="lazy"
    />
  );
}
