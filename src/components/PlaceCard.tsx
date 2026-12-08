import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  Baby,
  CheckCircle2,
  Clock,
  ExternalLink,
  Footprints,
  MapPin,
  PawPrint,
  Sparkles,
  Trees,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getDifficultyLabel, getDistrictLabel, type Place } from "@/data/places";
import { RecursoFacts } from "@/components/RecursoFacts";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { formatRecursoPrice } from "@/lib/recursos-turisticos";

interface PlaceCardProps {
  place: Place;
  isOpenToday?: boolean;
}

interface PlaceDetailLinkProps {
  place: Place;
  className: string;
  children: ReactNode;
}

function PlaceDetailLink({ place, className, children }: PlaceDetailLinkProps) {
  if (place.id.startsWith("empresa:")) {
    return (
      <Link
        to="/empresas/$slug"
        params={{ slug: place.id.replace("empresa:", "") }}
        className={className}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link to="/locais/$placeId" params={{ placeId: place.id }} className={className}>
      {children}
    </Link>
  );
}

export function PlaceCard({ place, isOpenToday = false }: PlaceCardProps) {
  const { lang, t } = useLanguage();
  const districtName = t(getDistrictLabel(place.district));
  const difficultyText = t(getDifficultyLabel(place.difficulty));
  const formattedDistance =
    place.distanceKm > 0
      ? lang === "pt"
        ? `${place.distanceKm.toFixed(1).replace(".", ",")} km`
        : `${place.distanceKm.toFixed(1)} km`
      : "—";
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;

  const priceBadgeText =
    place.type === "free"
      ? t(UI_COPY.badgeFree)
      : place.type === "unknown"
        ? lang === "pt"
          ? "Preço sob consulta"
          : "Price on request"
        : place.inventory
          ? `${lang === "pt" ? "Entrada" : "Entry"} ${formatRecursoPrice(place.inventory.preco_entrada, lang)}`
          : lang === "pt"
          ? `${t(UI_COPY.badgePaidPrefix)} ${place.priceFrom ?? 0}€`
          : `${t(UI_COPY.badgePaidPrefix)} €${place.priceFrom ?? 0}`;

  return (
    <article className="discovery-card group flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <PlaceDetailLink
        place={place}
        className="flex flex-1 w-full flex-col text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          {place.image ? <img
            src={place.image}
            alt={t(place.name)}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          /> : <MapPin className="absolute inset-0 m-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />}
          <div className="absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={place.type === "free" ? "free" : "paid"}
                className="rounded-full px-3 py-1 text-[11px] font-bold tracking-wide uppercase"
              >
                {priceBadgeText}
              </Badge>
              {place.outdoors ? (
                <Badge
                  variant="outdoors"
                  className="gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase"
                >
                  <Trees className="h-3 w-3" aria-hidden="true" />
                  {t(UI_COPY.badgeOutdoors)}
                </Badge>
              ) : null}
            </div>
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
          {isOpenToday ? (
            <div className="absolute bottom-3 left-3">
              <span className="inline-flex items-center gap-1 rounded-full border border-free/30 bg-card/95 px-2.5 py-1 text-[11px] font-bold text-free shadow-sm backdrop-blur-xs">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                {t(UI_COPY.badgeOpenToday)}
              </span>
            </div>
          ) : null}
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground/85 tabular-nums">
              <Footprints className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {formattedDistance}
            </span>
            <span>· {t(place.duration)}</span>
            <span>· {difficultyText}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {place.petFriendly ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                <PawPrint className="h-3 w-3 text-free" aria-hidden="true" />
                {t(UI_COPY.petFriendly)}
              </span>
            ) : null}
            {place.familyFriendly ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                <Baby className="h-3 w-3 text-primary" aria-hidden="true" />
                {t(UI_COPY.familyFriendly)}
              </span>
            ) : null}
          </div>

          {place.inventory ? <RecursoFacts row={place.inventory} variant="card" /> : null}

          <p className="mt-auto flex items-start gap-1.5 pt-2 text-xs leading-relaxed text-muted-foreground border-t border-border/60">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{t(place.schedule)}</span>
          </p>
        </div>
      </PlaceDetailLink>

      <div className="flex items-center justify-between border-t border-border/60 bg-sand/40 px-4 py-2.5 sm:px-5">
        <PlaceDetailLink
          place={place}
          className="text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          {t(UI_COPY.mapOpenDetail)}
        </PlaceDetailLink>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-foreground/80 hover:text-primary transition-colors"
        >
          <span>{t(UI_COPY.viewOnGoogleMaps)}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}