import L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { useEffect, useRef } from "react";
import { MAP_FRAMES, type MapFrameId } from "@/data/distritos";
import { getDistrictLabel, type Place } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/contact";
import { coverSources } from "@/lib/place-cover";
import { DISCOVERY_KINDS, getOwnerClaimSearch, getDiscoveryKind, getPriceBadge, type DiscoveryKind } from "@/lib/place-meta";
import { publishedOnly } from "@/lib/recursos-turisticos";
import { renderMapBatches, type MapViewport } from "@/lib/map-render";

interface InteractiveMapProps {
  places: readonly Place[];
  onSelectPlace: (place: Place) => void;
  /** Archipelago chosen in the region filter: the map frames it instead of fitting the pins. */
  frame?: MapFrameId | null;
  fill?: boolean;
  loading?: boolean;
  viewKey?: string;
  initialViewport?: MapViewport;
  onViewportChange?: (viewport: MapViewport) => void;
  selectedKind?: DiscoveryKind | null;
  onSelectKind?: (kind: DiscoveryKind) => void;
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
    .replaceAll("'", "'");
}

export default function InteractiveMap({ places, onSelectPlace, frame = null, fill = false, loading = false, viewKey = "", initialViewport, onViewportChange, selectedKind = "free", onSelectKind }: InteractiveMapProps) {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<MarkerClusterGroup | null>(null);
  const initialViewportRef=useRef(initialViewport);
  const framedKeyRef=useRef<string|null>(null);
  const onViewportRef=useRef(onViewportChange);
  onViewportRef.current=onViewportChange;
  const interactionRef=useRef({loading,viewKey});
  interactionRef.current={loading,viewKey};
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: initialViewportRef.current ? [initialViewportRef.current.lat,initialViewportRef.current.lng] : [39.3,-8.55],
      zoom: initialViewportRef.current?.zoom ?? 6,
      scrollWheelZoom: false,
      tap: false,
      tapTolerance: 15,
    } as L.MapOptions);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const clusters = new MarkerClusterGroup({
      showCoverageOnHover: false,
      // Own cancellable batches so old themes cannot add pins after a selection change.
      chunkedLoading: false,
      maxClusterRadius: 52,
      disableClusteringAtZoom: 15,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const size = count < 10 ? 38 : count < 100 ? 44 : 52;
        return L.divIcon({
          className: "descobre-cluster",
          html: `<div class="descobre-cluster-dot">${count}</div>`,
          iconSize: [size, size],
        });
      },
    });
    map.addLayer(clusters as unknown as L.Layer);
    markersLayerRef.current = clusters;
    mapRef.current = map;
    map.on("moveend",()=>{const center=map.getCenter();onViewportRef.current?.({lat:center.lat,lng:center.lng,zoom:map.getZoom()});});
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => map.invalidateSize()) : null;
    observer?.observe(el);

    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    map.stop();
    map.closePopup();
    layer.clearLayers();
    if (loading) return;
    const savedViewport=initialViewportRef.current;
    initialViewportRef.current=undefined;
    const shouldFrame=framedKeyRef.current!==viewKey;
    framedKeyRef.current=viewKey;

    if (places.length === 0) {
      if(savedViewport)map.setView([savedViewport.lat,savedViewport.lng],savedViewport.zoom,{animate:false});
      else if (shouldFrame && frame) map.fitBounds(frameBounds(frame));
      else if (shouldFrame) map.setView([39.3, -8.55], 6);
      return;
    }

    const bounds = L.latLngBounds([]);
    const markers: L.Marker[] = [];

    for (const place of places) {
      if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue;
      const pinKind = getDiscoveryKind(place);
      const pinClass = `descobre-pin-${pinKind}`;
      const pinText =
        pinKind === "free" ? (lang === "pt" ? "0€" : "€0") : place.type === "paid" && place.priceFrom ? `${place.priceFrom}€` : pinKind === "commerce" ? "★" : pinKind === "mobility" ? "M" : "€";
      const icon = L.divIcon({
        className: "descobre-pin",
        html: `<div class="descobre-pin-dot ${pinClass}" role="button" tabindex="0" aria-label="${escapeHtml(t(place.name))}">${escapeHtml(pinText)}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -18],
      });

      const buildPopup = () => {
        const districtLabel = t(getDistrictLabel(place.district));
        const placeName = t(place.name);
        const schedule = publishedOnly(t(place.schedule)) ?? "";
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
        const openDetailLabel = t(UI_COPY.mapOpenDetail);
        const badgeText = getPriceBadge(place, lang).text;
        const badgeBg = pinKind === "free" ? "var(--free)" : pinKind === "culture" ? "#b35b25" : pinKind === "commerce" ? "#79523c" : pinKind === "mobility" ? "#69428c" : "#23649b";
        const badgeFg = "white";
        const photo = coverSources(place.image, 960)[0] ?? "";
        const detailHref = place.id.startsWith("gyg:") ? "/experiencias/"+encodeURIComponent(place.id.slice(4)) : `/locais/${encodeURIComponent(place.id)}`;
        const popupEl = document.createElement("div");
        L.DomEvent.disableClickPropagation(popupEl);
        L.DomEvent.disableScrollPropagation(popupEl);
        popupEl.innerHTML = `
          <div style="font-family: var(--font-sans);">
            ${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(placeName)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" style="width:100%;height:112px;object-fit:cover;display:block;" />` : ""}
            <div style="padding:12px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <span style="background:${badgeBg};color:${badgeFg};font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;">${escapeHtml(badgeText)}</span>
                <span style="font-size:11px;color:var(--muted-foreground);">${escapeHtml(districtLabel)} • ${escapeHtml(place.municipality)}</span>
              </div>
              <p style="font-family:var(--font-display);font-size:15px;font-weight:700;margin:0 0 4px;color:var(--foreground);line-height:1.25;">${escapeHtml(placeName)}</p>
              ${schedule ? `<p style="font-size:11px;color:var(--muted-foreground);margin:0 0 6px;">${escapeHtml(schedule)}</p>` : ""}
              <p style="font-size:11px;color:var(--muted-foreground);margin:0 0 6px;">${escapeHtml(t(place.address))}<br />${place.id.startsWith("gyg:") ? (pt?"Área aproximada — confirmar encontro":"Approximate area — confirm meeting point") : `<a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">${escapeHtml(t(UI_COPY.viewOnGoogleMaps))} (${place.lat.toFixed(4)}, ${place.lng.toFixed(4)})</a>`}</p>
              <p style="font-size:11px;margin:0 0 10px;">${extraLinks}</p>
              ${place.editorial ? `<p style="font-size:11px;margin:0 0 10px;"><a href="/empresas?${escapeHtml(claim)}" style="color:var(--paid-ink);font-weight:700;">${pt ? "É o proprietário? Ative a sua ficha" : "Are you the owner? Activate your listing"}</a></p>` : ""}
              <a href="${escapeHtml(detailHref)}" data-open-place style="display:block;text-align:center;text-decoration:none;width:100%;background:var(--primary);color:var(--primary-foreground);border:0;border-radius:8px;padding:8px 10px;font-size:12px;font-weight:600;cursor:pointer;">${escapeHtml(openDetailLabel)}</a>
            </div>
          </div>
        `;

        const btn = popupEl.querySelector("[data-open-place]");
        btn?.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if(!interactionRef.current.loading&&interactionRef.current.viewKey===viewKey)onSelectRef.current(place);
        });

        return popupEl;
      };

      const zIndexOffset = pinKind === "free" ? 100 : 0;
      const marker = L.marker([place.lat, place.lng], { icon, zIndexOffset, interactive: true, keyboard: true });
      marker.bindPopup(buildPopup, { maxWidth: 270, closeOnClick: false });
      marker.on("click", () => {
        marker.openPopup();
      });
      markers.push(marker);
      bounds.extend([place.lat, place.lng]);
    }
    if(savedViewport)map.setView([savedViewport.lat,savedViewport.lng],savedViewport.zoom,{animate:false});
    else if (shouldFrame && frame) {
      map.fitBounds(frameBounds(frame), { animate: true });
    } else if (shouldFrame && places.length === 1) {
      const only = places[0];
      if (only) {
        map.setView([only.lat, only.lng], 13, { animate: true });
      }
    } else if (shouldFrame) {
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
    }
    return renderMapBatches(markers,batch=>layer.addLayers(batch),callback=>window.requestAnimationFrame(callback),id=>window.cancelAnimationFrame(id));
  }, [places, lang, frame, t, loading, selectedKind, viewKey]);

  return (
    <div className={`relative isolate overflow-hidden rounded-xl border border-border bg-sand ${fill ? "h-full min-h-[540px]" : "h-[460px] sm:h-[560px]"}`}>
      <div
        ref={containerRef}
        className="absolute inset-0 isolate h-full w-full"
        aria-label={t(UI_COPY.mapView)}
      />
      <div role="group" aria-label={lang==="pt"?"Filtrar mapa e fichas":"Filter map and listings"} className="absolute right-3 top-3 z-[1000] max-w-[calc(100%-5rem)] rounded-lg border bg-card/95 p-2 text-[10px] font-medium text-foreground shadow-sm sm:text-xs">
        <div className="flex flex-wrap gap-1">
          {DISCOVERY_KINDS.map(kind=>{
            const labels={free:["Grátis","Free"],culture:["Cultura e património pago","Paid heritage"],activities:["Experiências e atividades","Experiences"],commerce:["Comércio Local","Local Commerce"],mobility:["Mobilidade (Táxis e Transfers)","Mobility (Taxis & Transfers)"]};
            const active=selectedKind===kind;
            return <button type="button" key={kind} aria-pressed={active} onClick={()=>onSelectKind?.(kind)} className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-left font-semibold ${active?"border-primary bg-sand":"border-transparent opacity-70 hover:border-border"}`}><span className={`h-2.5 w-2.5 shrink-0 rounded-full descobre-pin-${kind}`}/>{labels[kind][lang==="pt"?0:1]}</button>;
          })}
        </div>
      </div>
      {(loading || places.length===0) && <div role="status" className="pointer-events-none absolute inset-x-0 top-1/2 z-[900] flex justify-center px-4"><span className="rounded-lg border bg-card/95 px-4 py-2 text-center text-sm font-semibold text-primary shadow-sm">{loading ? t(UI_COPY.mapLoading) : lang==="pt" ? "Não há fichas nesta seleção." : "No listings in this selection."}</span></div>}
      <div role="group" aria-label={lang === "pt" ? "Enquadrar o mapa" : "Frame the map"} className="absolute bottom-8 left-3 z-10 flex flex-wrap gap-1.5">
        {MAP_FRAMES.map(item => (
          <button key={item.id} type="button" onClick={() => mapRef.current?.fitBounds(frameBounds(item.id), {animate: true})} className="min-h-9 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-primary shadow-sm transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">{t(item.label)}</button>
        ))}
      </div>
    </div>
  );
}
