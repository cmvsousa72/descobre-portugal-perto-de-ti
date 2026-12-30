import { MapPin } from "lucide-react";
import { PlaceCover } from "@/components/PlaceCover";
import { BADGE_TONE_CLASS, PlaceDetailLink } from "@/components/PlaceCard";
import { getCoverIconKey } from "@/lib/place-cover";
import { getPriceBadge } from "@/lib/place-meta";
import { getRecursoLocalizedText } from "@/lib/recursos-turisticos";
import { useLanguage } from "@/lib/i18n";
import type { Place } from "@/data/places";

export function DiscoveryMiniCard({ place, onUnavailable }: { place: Place; onUnavailable: (id:string)=>void }) {
  const {lang,t}=useLanguage();
  const title=getRecursoLocalizedText(place.inventory,"nome",lang) ?? t(place.name);
  const badge=getPriceBadge(place,lang);
  return <article className="group min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
    <PlaceDetailLink place={place} className="block focus-visible:ring-2 focus-visible:ring-primary">
      <div className="relative aspect-[2/1] overflow-hidden">
        <PlaceCover src={place.image} alt={title} icon={getCoverIconKey(place)} imageClassName="transition-transform group-hover:scale-105" onUnavailable={()=>onUnavailable(place.id)} />
        <span className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[10px] font-bold ${BADGE_TONE_CLASS[badge.tone]}`}>{badge.text}</span>
      </div>
      <div className="space-y-1 px-3 py-2.5">
        <h3 className="line-clamp-2 min-h-9 font-display text-sm font-bold leading-tight text-foreground">{title}</h3>
        <p className="flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin className="h-3 w-3 shrink-0" />{place.municipality}</p>
      </div>
    </PlaceDetailLink>
  </article>;
}
