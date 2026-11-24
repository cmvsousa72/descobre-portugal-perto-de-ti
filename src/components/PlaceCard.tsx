import { Clock, MapPin, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDistrictLabel, type Place } from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";

interface PlaceCardProps {
  place: Place;
  onSelect: (place: Place) => void;
}

export function PlaceCard({ place, onSelect }: PlaceCardProps) {
  const { lang, t } = useLanguage();
  const districtName = t(getDistrictLabel(place.district));

  const priceBadgeText =
    place.type === "free"
      ? t(UI_COPY.badgeFree)
      : lang === "pt"
        ? `${t(UI_COPY.badgePaidPrefix)} ${place.priceFrom ?? 0}€`
        : `${t(UI_COPY.badgePaidPrefix)} €${place.priceFrom ?? 0}`;

  return (
    <article className="discovery-card group overflow-hidden rounded-2xl border border-border bg-card">
      <button
        type="button"
        onClick={() => onSelect(place)}
        className="flex h-full w-full flex-col text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          <img
            src={place.image}
            alt={t(place.name)}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <Badge
              variant={place.type === "free" ? "free" : "paid"}
              className="rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase"
            >
              {priceBadgeText}
            </Badge>
            {place.featured ? (
              <Badge
                variant="featured"
                className="gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {t(UI_COPY.badgeFeatured)}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {districtName} • {place.municipality}
            </span>
          </div>

          <h3 className="font-display text-lg leading-snug font-semibold text-card-foreground group-hover:text-primary transition-colors">
            {t(place.name)}
          </h3>

          <p className="mt-auto flex items-start gap-1.5 pt-2 text-xs leading-relaxed text-muted-foreground border-t border-border/60">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{t(place.schedule)}</span>
          </p>
        </div>
      </button>
    </article>
  );
}