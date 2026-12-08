import L from "leaflet";
import { useEffect, useRef } from "react";
import { getDistrictLabel, type Place } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { formatRecursoPrice, getRecursoGoogleMapsUrl } from "@/lib/recursos-turisticos";

interface InteractiveMapProps {
  places: readonly Place[];
  onSelectPlace: (place: Place) => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export default function InteractiveMap({ places, onSelectPlace }: InteractiveMapProps) {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [39.3, -8.55],
      zoom: 6,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (places.length === 0) {
      map.setView([39.3, -8.55], 6);
      return;
    }

    const bounds = L.latLngBounds([]);

    for (const place of places) {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue;
      const pinClass =
        place.type === "free"
          ? "descobre-pin-free"
          : place.featured
            ? "descobre-pin-featured"
            : "descobre-pin-paid";

      const pinText =
        place.type === "free"
          ? lang === "pt"
            ? "0€"
            : "€0"
          : place.type === "unknown"
            ? "?"
            : `${place.priceFrom ?? 0}€`;

      const icon = L.divIcon({
        className: "descobre-pin",
        html: `<div class="descobre-pin-dot ${pinClass}">${escapeHtml(pinText)}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -18],
      });

      const districtLabel = getDistrictLabel(place.district)[lang];
      const placeName = place.name[lang];
      const schedule = place.schedule[lang];
      const badgeText =
        place.type === "free"
          ? UI_COPY.badgeFree[lang]
          : place.type === "unknown"
            ? lang === "pt"
              ? "Preço sob consulta"
              : "Price on request"
            : place.inventory
              ? `${lang === "pt" ? "Entrada" : "Entry"} ${formatRecursoPrice(place.inventory.preco_entrada, lang)}`
              : lang === "pt"
              ? `desde ${place.priceFrom ?? 0}€`
              : `from €${place.priceFrom ?? 0}`;
      const openDetailLabel = UI_COPY.mapOpenDetail[lang];
      const badgeBg = place.type === "free" ? "var(--free)" : "var(--paid)";
      const badgeFg = place.type === "free" ? "var(--free-foreground)" : "var(--paid-foreground)";

      const popupEl = document.createElement("div");
      popupEl.innerHTML = `
        <div style="font-family: var(--font-sans);">
          ${place.image ? `<img src="${escapeHtml(place.image)}" alt="${escapeHtml(placeName)}" style="width:100%;height:112px;object-fit:cover;display:block;" />` : ""}
          <div style="padding:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
              <span style="background:${badgeBg};color:${badgeFg};font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${escapeHtml(badgeText)}</span>
              <span style="font-size:11px;color:var(--muted-foreground);">${escapeHtml(districtLabel)} • ${escapeHtml(place.municipality)}</span>
            </div>
            <p style="font-family:var(--font-display);font-size:15px;font-weight:700;margin:0 0 4px;color:var(--foreground);line-height:1.25;">${escapeHtml(placeName)}</p>
            <p style="font-size:11px;color:var(--muted-foreground);margin:0 0 10px;">${escapeHtml(schedule)}</p>
            ${place.inventory ? `<p style="font-size:11px;color:var(--muted-foreground);margin:0 0 10px;">${escapeHtml(place.address[lang])}<br /><a href="${escapeHtml(getRecursoGoogleMapsUrl(place.inventory))}" target="_blank" rel="noopener noreferrer" style="color:var(--primary);font-weight:600;">${escapeHtml(UI_COPY.viewOnGoogleMaps[lang])} (${place.lat.toFixed(4)}, ${place.lng.toFixed(4)})</a></p>` : ""}
            <button type="button" data-open-place style="width:100%;background:var(--primary);color:var(--primary-foreground);border:0;border-radius:8px;padding:7px 10px;font-size:12px;font-weight:600;cursor:pointer;">${escapeHtml(openDetailLabel)}</button>
          </div>
        </div>
      `;

      const btn = popupEl.querySelector("[data-open-place]");
      btn?.addEventListener("click", () => {
        onSelectRef.current(place);
      });

      const zIndexOffset = place.featured ? 500 : place.type === "paid" ? 200 : 0;
      const marker = L.marker([place.lat, place.lng], { icon, zIndexOffset }).bindPopup(popupEl, {
        maxWidth: 270,
      });
      marker.addTo(layer);
      bounds.extend([place.lat, place.lng]);
    }

    if (places.length === 1) {
      const only = places[0];
      if (only) {
        map.setView([only.lat, only.lng], 13, { animate: true });
      }
    } else {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
    }
  }, [places, lang]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-sand px-4 py-2.5 text-xs font-medium text-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-free ring-2 ring-card" />
          {t(UI_COPY.mapLegendFree)}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-primary ring-2 ring-card" />
          {t(UI_COPY.mapLegendPaid)}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-featured ring-2 ring-paid" />
          {t(UI_COPY.mapLegendFeatured)}
        </span>
      </div>
      <div
        ref={containerRef}
        className="h-[460px] w-full overflow-hidden rounded-2xl border border-border shadow-sm sm:h-[560px]"
        aria-label={t(UI_COPY.mapView)}
      />
    </div>
  );
}