import { areaKey, type DiscoveryArea } from "@/lib/discovery-context";
import { supabase } from "@/lib/supabase";
import { lisbonDate } from "@/lib/municipal-agenda";

export const METRIC_EVENTS = ["qr_open", "qr_print", "qr_download", "qr_share", "plan_generated", "place_open", "municipal_interest"] as const;
export type MetricEvent = typeof METRIC_EVENTS[number];
export const METRIC_LABELS: Record<MetricEvent,string> = {
  qr_open:"Aberturas por QR",qr_print:"Impressão de QR",qr_download:"Downloads QR",qr_share:"Partilhas QR",plan_generated:"Planos gerados",place_open:"Fichas abertas",municipal_interest:"Interesse municipal"
};
export function shouldRecordMetrics(host: string) { return host === "portugal365.pt" || host === "www.portugal365.pt"; }

/** Measures aggregate actions only. No name, host name, IP, GPS, session identifiers or affiliate codes are stored. */
export function recordMetric(event: MetricEvent, area: DiscoveryArea | null = null) {
  if (typeof window === "undefined" || !shouldRecordMetrics(window.location.hostname) || !supabase) return;
  const location = area ? areaKey(area) : "national";
  const day = lisbonDate();
  // QR opens are intentionally deduplicated per browser tab/area/day;
  // other explicit actions count every act. Metrics are events, not unique visitors.
  try {
    const key = `pt365-metric:${day}:${event}:${location}`;
    if (event === "qr_open" && sessionStorage.getItem(key)) return;
    if (event === "qr_open") sessionStorage.setItem(key,"1");
  } catch { /* browser storage may be unavailable */ }
  void supabase.rpc("pt365_registar_metrica",{ p_evento:event,p_area:location }).then(({error}) => {
    if (error && event === "qr_open") { try { sessionStorage.removeItem(`pt365-metric:${day}:${event}:${location}`); } catch { /* optional */ } }
  });
}
