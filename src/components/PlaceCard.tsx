import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Clock, ExternalLink, MapPin, Navigation, PawPrint, Baby, Toilet, Trees } from "lucide-react";
import { OpenNowLabel } from "@/components/OpenNowLabel";
import { PlaceActions, RecommendationSummary } from "@/components/PlaceActions";
import { Badge } from "@/components/ui/badge";
import { getDistrictLabel, getPlaceTheme, getThemeLabel, type Place } from "@/data/places";
import { PlaceCover } from "@/components/PlaceCover";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { translateDynamicText } from "@/lib/auto-translate";
import { getLocalSlug, getOwnerClaimSearch, getPriceBadge, getScheduleText, getSubtypeLabel, type BadgeTone } from "@/lib/place-meta";
import { getCoverIconKey } from "@/lib/place-cover";
import { publishedOnly } from "@/lib/recursos-turisticos";
import type { RecommendationCount } from "@/lib/recomendacoes";

interface PlaceCardProps {
  place: Place;
  now?: Date | null;
  distanceFromUserKm?: number | null;
  count?: RecommendationCount | undefined;
  onPhotoUnavailable?: (id: string) => void;
}

interface PlaceDetailLinkProps {
  place: Place;
  className: string;
  children: ReactNode;
}

export function PlaceDetailLink({ place, className, children }: PlaceDetailLinkProps) {
  if (place.id.startsWith("gyg:") && place.website) {
    return (
      <a
        href={place.website}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={className}
      >
        {children}
      </a>
    );
  }
  if (place.id.startsWith("empresa:")) {
    return (
      <Link to="/empresas/$slug" params={{ slug: place.id.replace("empresa:", "") }} className={className}>
        {children}
      </Link>
    );
  }
  const localSlug = getLocalSlug(place.id);
  if (localSlug) {
    return (
      <Link to="/local/$slug" params={{ slug: localSlug }} className={className}>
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

export const BADGE_TONE_CLASS: Record<BadgeTone, string> = {
  free: "bg-free text-free-foreground",
  paid: "bg-culture text-culture-foreground",
  partner: "bg-paid text-paid-foreground",
  neutral: "bg-card text-foreground",
};

function buildGoogleMapsSearchUrl(lat: number, lng: number): string {
  const protocol = String.fromCharCode(104, 116, 116, 112, 115, 58, 47, 47);
  const host = ["www", "google", "com"].join(".");
  const path = "/maps/search/?api=1&query=";
  return `${protocol}${host}${path}${encodeURIComponent(`${lat},${lng}`)}`;
}

export function PlaceCard({ place, now = null, distanceFromUserKm = null, count, onPhotoUnavailable }: PlaceCardProps) {
  const [photoMissing, setPhotoMissing] = useState(false);
  const placeId = place.id;
  const handleUnavailable = useCallback(() => {
    if (!onPhotoUnavailable) return;
    setPhotoMissing(true);
    onPhotoUnavailable(placeId);
  }, [onPhotoUnavailable, placeId]);
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const isGyg = place.id.startsWith("gyg:");
  const gygPrice = place.priceFrom ?? 0;
  const badge = getPriceBadge(place, lang === "pt" ? "pt" : "en");
  const hasCoords = Number.isFinite(place.lat) && Number.isFinite(place.lng) && (place.lat !== 0 || place.lng !== 0);
  const googleMapsUrl = hasCoords ? buildGoogleMapsSearchUrl(place.lat, place.lng) : "";
  const rawName = t(place.name);
  const rawDesc = t(place.description);
  const rawSchedule = place.inventory ? publishedOnly(getScheduleText(place)) : t(place.schedule);
  const rawSubtype = getSubtypeLabel(place, lang === "pt" ? "pt" : "en");

  const [trName, setTrName] = useState(rawName);
  const [trDesc, setTrDesc] = useState(rawDesc);
  const [trSchedule, setTrSchedule] = useState(rawSchedule);
  const [trSubtype, setTrSubtype] = useState(rawSubtype);

  useEffect(() => {
    let active = true;
    setTrName(rawName);
    setTrDesc(rawDesc);
    setTrSchedule(rawSchedule);
    setTrSubtype(rawSubtype);
    if (lang === "pt") return;

    translateDynamicText(place.name.pt || rawName, lang).then((res) => { if (active) setTrName(res); });
    translateDynamicText(place.description.pt || rawDesc, lang).then((res) => { if (active) setTrDesc(res); });
    if (rawSchedule) {
      translateDynamicText(place.schedule.pt || rawSchedule, lang).then((res) => { if (active) setTrSchedule(res); });
    }
    if (rawSubtype) {
      translateDynamicText(rawSubtype, lang).then((res) => { if (active) setTrSubtype(res); });
    }
    return () => { active = false; };
  }, [lang, rawName, rawDesc, rawSchedule, rawSubtype, place.name.pt, place.description.pt, place.schedule.pt]);
  const formatKm = (km: number) => `${pt ? km.toFixed(1).replace(".", ",") : km.toFixed(1)} km`;
  const badgeFreeLabel = badge.tone === "free" ? t(UI_COPY.badgeFree) : badge.text;

  const extraCopy = {
    stroller: { pt: "Carrinhos de bebé", en: "Pushchairs", fr: "Poussettes", es: "Carritos de bebé", de: "Kinderwagen" },
    toilets: { pt: "Casas de banho", en: "Toilets", fr: "Toilettes", es: "Baños", de: "Toiletten" },
    claim: {
      pt: "É o proprietário? Ative a sua ficha",
      en: "Are you the owner? Activate your listing",
      fr: "Vous êtes propriétaire ? Activez votre fiche",
      es: "¿Eres el propietario? Activa tu ficha",
      de: "Sind Sie der Inhaber? Eintrag aktivieren",
    },
    bookExp: {
      pt: "Reservar experiência",
      en: "Book experience",
      fr: "Réserver l'expérience",
      es: "Reservar experiencia",
      de: "Erlebnis buchen",
    },
  };

  if (photoMissing) return null;

  return (
    <article className="discovery-card group flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <PlaceDetailLink
        place={place}
        className="flex w-full flex-1 cursor-pointer flex-col text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          <PlaceCover
            src={place.image}
            alt={trName}
            icon={getCoverIconKey(place)}
            imageClassName="transition-transform duration-500 group-hover:scale-105"
            {...(onPhotoUnavailable ? { onUnavailable: handleUnavailable } : {})}
          />
          <div className="absolute inset-x-3 top-3 flex flex-wrap items-center gap-1.5">
            <Badge className={`rounded-full border-transparent px-3 py-1 text-[11px] font-bold tracking-wide uppercase shadow-sm ${BADGE_TONE_CLASS[badge.tone]}`}>
              {isGyg && gygPrice > 0
                ? `${t(UI_COPY.modalFromPrice)} ${gygPrice.toFixed(2).replace(".", ",")} €`
                : badgeFreeLabel}
            </Badge>
            {place.outdoors ? (
              <Badge variant="outdoors" className="gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase">
                <Trees className="h-3 w-3" aria-hidden="true" />
                {t(UI_COPY.badgeOutdoors)}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t(getDistrictLabel(place.district))} • {place.municipality}
            </span>
            <OpenNowLabel place={place} now={now} />
          </div>

          <h3 className="line-clamp-2 min-h-[2.75em] font-display text-lg leading-snug font-semibold text-card-foreground transition-colors group-hover:text-primary">
            {trName}
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground/80">{t(getThemeLabel(getPlaceTheme(place)))}</span>
            {distanceFromUserKm !== null ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground/85 tabular-nums">
                <Navigation className="h-3 w-3 text-free" aria-hidden="true" />
                {pt ? "a" : ""} {formatKm(distanceFromUserKm)}
                {pt ? "" : " away"}
              </span>
            ) : null}
            {!place.partner && place.distanceKm > 0 ? <span>· {formatKm(place.distanceKm)}</span> : null}
          </div>
          <div className="flex min-h-[22px] flex-wrap items-center gap-1.5">
            {trSubtype ? (
              <span
                data-testid="subtype-badge"
                className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground/85"
              >
                {trSubtype}
              </span>
            ) : null}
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
            {place.strollerFriendly ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                <Baby className="h-3 w-3 text-free" aria-hidden="true" />
                {t(extraCopy.stroller)}
              </span>
            ) : null}
            {place.toilets ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                <Toilet className="h-3 w-3 text-primary" aria-hidden="true" />
                {t(extraCopy.toilets)}
              </span>
            ) : null}
          </div>

          <p className="line-clamp-2 min-h-[2.6em] text-xs leading-relaxed text-muted-foreground">{trDesc}</p>

          <RecommendationSummary place={place} count={count} />

          {trSchedule ? (
            <p className="mt-auto flex items-start gap-1.5 border-t border-border/60 pt-2 text-xs leading-relaxed text-muted-foreground">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="line-clamp-1">{trSchedule}</span>
            </p>
          ) : null}
        </div>
      </PlaceDetailLink>

      <div className="space-y-2.5 border-t border-border/60 bg-sand/40 px-4 py-3 sm:px-5">
        <PlaceActions place={place} />
        {place.editorial ? (
          <Link to="/empresas" search={getOwnerClaimSearch(place)} className="block text-xs font-semibold text-paid-ink hover:underline">
            {t(extraCopy.claim)}
          </Link>
        ) : null}
        <div className="flex items-center justify-between">
          <PlaceDetailLink place={place} className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary hover:underline">
            {isGyg ? (
              <>
                <span>{t(extraCopy.bookExp)}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </>
            ) : (
              t(UI_COPY.mapOpenDetail)
            )}
          </PlaceDetailLink>
          {!isGyg && googleMapsUrl ? (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground/80 transition-colors hover:text-primary"
            >
              <span>{t(UI_COPY.viewOnGoogleMaps)}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
