import L from "leaflet";
import { useEffect, useRef } from "react";
import { MAP_FRAMES, type MapFrameId } from "@/data/distritos";
import { getDistrictLabel, type Place } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/contact";
import { getOwnerClaimSearch, getPinKind, getPriceBadge } from "@/lib/place-meta";
import { publishedOnly } from "@/lib/recursos-turisticos";

interface InteractiveMapProps {
  places: readonly Place[];
  onSelectPlace: (place: Place) => void;
  /** Archipelago chosen in the region filter: the map frames it instead of fitting the pins. */
  frame?: MapFrameId | null;
}

function frameBounds(id: MapFrameId): L.LatLngBounds {
  const frame = MAP_FRAMES.find((item) => item.id === id) ?? MAP_FRAMES[0]!;
  return L.latLngBounds([frame.bounds[0][0], frame.bounds[0][1]], [frame.bounds[1][0], frame.bounds[1][1]]);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** The Portugal365 tile mark, for popups of listings that have no photo of their own. */
const TILE_HEADER = `<div style="height:96px;display:flex;align-items:center;justify-content:center;background:var(--primary);"><span style="background:var(--background);border-radius:12px;padding:6px;display:inline-flex;"><svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><rect x="9" y="9" width="30" height="30" rx="2" style="fill:var(--primary)"/><rect x="9" y="9" width="30" height="30" rx="2" transform="rotate(45 24 24)" style="fill:var(--primary)"/><rect x="15.5" y="15.5" width="17" height="17" transform="rotate(45 24 24)" style="fill:var(--background)"/><rect x="18.5" y="18.5" width="11" height="11" style="fill:var(--paid)"/><circle cx="24" cy="24" r="2.6" style="fill:var(--background)"/></svg></span></div>`;

export default function InteractiveMap({ places, onSelectPlace, frame = null }: InteractiveMapProps) {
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
      if (frame) map.fitBounds(frameBounds(frame));
      else map.setView([39.3, -8.55], 6);
      return;
    }

    const bounds = L.latLngBounds([]);

    for (const place of places) {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue;
      const pinKind = getPinKind(place);
      const pinClass = `descobre-pin-${pinKind}`;
      const pinText =
        pinKind === "free" ? (lang === "pt" ? "0€" : "€0") : place.type === "paid" && place.priceFrom ? `${place.priceFrom}€` : pinKind === "partner" ? "★" : "€";
      const icon = L.divIcon({
        className: "descobre-pin",
        html: `<div class="descobre-pin-dot ${pinClass}">${escapeHtml(pinText)}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -18],
      });

      const districtLabel = getDistrictLabel(place.district)[lang];
      const placeName = place.name[lang];
      const schedule = publishedOnly(place.schedule[lang]) ?? "";
      const pt = lang === "pt";
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
      const linkStyle = "color:var(--primary);font-weight:600;";
      const website = place.website && /^https?:\/\//i.test(place.website) ? place.website : "";
      const claim = new URLSearchParams(getOwnerClaimSearch(place)).toString();
      const correction = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Sugestão de correção: ${place.name.pt}`)}`;
      const extraLinks = [
        website ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">Website</a>` : "",
        `<a href="${escapeHtml(correction)}" style="color:var(--muted-foreground);text-decoration:underline;">${pt ? "Sugerir correção" : "Suggest a correction"}</a>`,
      ]
        .filter(Boolean)
        .join(" · ");
      const openDetailLabel = UI_COPY.mapOpenDetail[lang];
      const badgeText = getPriceBadge(place, lang).text;
      const badgeBg = pinKind === "free" ? "var(--free)" : pinKind === "partner" ? "var(--paid)" : "var(--culture)";
      const badgeFg = pinKind === "free" ? "var(--free-foreground)" : pinKind === "partner" ? "var(--paid-foreground)" : "var(--culture-foreground)";
      const popupEl = document.createElement("div");
      popupEl.innerHTML = `
        <div style="font-family: var(--font-sans);">
          ${place.image ? `<img src="${escapeHtml(place.image)}" alt="${escapeHtml(placeName)}" style="width:100%;height:112px;object-fit:cover;display:block;" />` : TILE_HEADER}
          <div style="padding:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
              <span style="background:${badgeBg};color:${badgeFg};font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${escapeHtml(badgeText)}</span>
              <span style="font-size:11px;color:var(--muted-foreground);">${escapeHtml(districtLabel)} • ${escapeHtml(place.municipality)}</span>
            </div>
            <p style="font-family:var(--font-display);font-size:15px;font-weight:700;margin:0 0 4px;color:var(--foreground);line-height:1.25;">${escapeHtml(placeName)}</p>
            ${schedule ? `<p style="font-size:11px;color:var(--muted-foreground);margin:0 0 6px;">${escapeHtml(schedule)}</p>` : ""}
            <p style="font-size:11px;color:var(--muted-foreground);margin:0 0 6px;">${escapeHtml(place.address[lang])}<br /><a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">${escapeHtml(UI_COPY.viewOnGoogleMaps[lang])} (${place.lat.toFixed(4)}, ${place.lng.toFixed(4)})</a></p>
            <p style="font-size:11px;margin:0 0 10px;">${extraLinks}</p>
            ${place.editorial ? `<p style="font-size:11px;margin:0 0 10px;"><a href="/empresas?${escapeHtml(claim)}" style="color:var(--paid-ink);font-weight:700;">${pt ? "É o proprietário? Ative a sua ficha" : "Are you the owner? Activate your listing"}</a></p>` : ""}
            <button type="button" data-open-place style="width:100%;background:var(--primary);color:var(--primary-foreground);border:0;border-radius:8px;padding:7px 10px;font-size:12px;font-weight:600;cursor:pointer;">${escapeHtml(openDetailLabel)}</button>
          </div>
        </div>
      `;

      const btn = popupEl.querySelector("[data-open-place]");
      btn?.addEventListener("click", () => {
        onSelectRef.current(place);
      });

      const zIndexOffset = pinKind === "partner" ? 300 : 0;
      const marker = L.marker([place.lat, place.lng], { icon, zIndexOffset }).bindPopup(popupEl, {
        maxWidth: 270,
      });
      marker.addTo(layer);
      bounds.extend([place.lat, place.lng]);
    }

    if (frame) {
      map.fitBounds(frameBounds(frame), { animate: true });
    } else if (places.length === 1) {
      const only = places[0];
      if (only) {
        map.setView([only.lat, only.lng], 13, { animate: true });
      }
    } else {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
    }
  }, [places, lang, frame]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-sand px-4 py-2.5 text-xs font-medium text-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-free ring-2 ring-card" />
          {t(UI_COPY.mapLegendFree)}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-culture ring-2 ring-card" />
          {lang === "pt" ? "Cultura paga" : "Paid culture"}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full bg-paid ring-2 ring-card" />
          {lang === "pt" ? "Operadores & Comércio Local" : "Operators & Local Commerce"}
        </span>
      </div>
      <div
        role="group"
        aria-label={lang === "pt" ? "Enquadrar o mapa" : "Frame the map"}
        className="flex flex-wrap items-center gap-2"
      >
        {MAP_FRAMES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => mapRef.current?.fitBounds(frameBounds(item.id), { animate: true })}
            className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {t(item.label)}
          </button>
        ))}
      </div>
      <div
        ref={containerRef}
        className="isolate h-[460px] w-full overflow-hidden rounded-2xl border border-border shadow-sm sm:h-[560px]"
        aria-label={t(UI_COPY.mapView)}
      />
    </div>
  );
}