import { MapPin } from "lucide-react";
import { PlaceCover } from "@/components/PlaceCover";
import { BADGE_TONE_CLASS, PlaceDetailLink } from "@/components/PlaceCard";
import { getCoverIconKey } from "@/lib/place-cover";
import { getPriceBadge } from "@/lib/place-meta";
import { getRecursoLocalizedText } from "@/lib/recursos-turisticos";
import { useLanguage } from "@/lib/i18n";
import type { Place } from "@/data/places";

export function DiscoveryMiniCard({ place, onUnavailable, distanceFromUserKm = null }: { place: Place; onUnavailable: (id: string) => void; distanceFromUserKm?: number | null }) {
  const {lang,t}=useLanguage();
  const title=getRecursoLocalizedText(place.inventory,"nome",lang) ?? t(place.name);
  const badge=getPriceBadge(place,lang);
  return (
    <article className="group min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card">
      <PlaceDetailLink place={place} className="relative block min-h-[130px] overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:min-h-[148px] lg:aspect-[1.95/1]">
        <div className="absolute inset-0">
          <PlaceCover src={place.image} alt={title} icon={getCoverIconKey(place)} imageClassName="transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none" onUnavailable={()=>onUnavailable(place.id)} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
        <span className={`absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-lg px-2 py-1 text-[10px] font-bold shadow-sm ${BADGE_TONE_CLASS[badge.tone]}`} title={badge.text}>{badge.text}</span>
        <div className="relative z-10 flex min-h-[130px] flex-col justify-end px-3 pb-2.5 pt-10 text-white sm:min-h-[148px] lg:h-full">
          <h3 className="line-clamp-2 font-display text-sm font-bold leading-tight drop-shadow-sm sm:text-base" title={title}>{title}</h3>
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-white/95"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{place.municipality}{distanceFromUserKm !== null && Number.isFinite(distanceFromUserKm) ? ` • ${place.id.startsWith("gyg:")?"≈ ":""}${distanceFromUserKm.toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km` : ""}</p>
        </div>
      </PlaceDetailLink>
    </article>
  );
}
