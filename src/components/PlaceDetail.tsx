import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Baby,
  Backpack,
  CalendarDays,
  Clock,
  Compass,
  ExternalLink,
  Footprints,
  Lightbulb,
  MapPin,
  MessageCircle,
  Navigation,
  ParkingCircle,
  PawPrint,
  Share2,
  Sparkles,
  Sun,
  Ticket,
  Trees,
} from "lucide-react";
import { toast } from "sonner";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getDifficultyLabel,
  getDistrictLabel,
  getPlaceById,
} from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { formatOpenDays } from "@/lib/lisbon-time";
import { useEffect, useState } from "react";
import { OpenNowLabel } from "@/components/OpenNowLabel";
import { PlaceActions, RecommendationSummary } from "@/components/PlaceActions";
import { BADGE_TONE_CLASS, PlaceDetailLink } from "@/components/PlaceCard";
import { PlaceCover } from "@/components/PlaceCover";
import { coverSources, getCoverIconKey } from "@/lib/place-cover";
import { RecursoFacts } from "@/components/RecursoFacts";
import { PLACES, getThemeLabel, getPlaceTheme } from "@/data/places";
import type { Place } from "@/data/place-types";
import { CONTACT_EMAIL } from "@/lib/contact";
import type { RecommendationCounts } from "@/lib/recomendacoes";
import { COMERCIO_TIPO_LABELS } from "@/lib/comercio-local";
import { COMERCIO_ANNUAL_BONUS_MONTHS } from "@/lib/empresas";
import { getNearbyPartners, getOwnerClaimSearch, getPriceBadge, isFreeAccess, isPartner } from "@/lib/place-meta";
import { useNow } from "@/lib/visitor";

const GYG_LOCATION_BY_AREA: Record<string, string> = {
  sintra: "99",
  cascais: "1105",
  lisboa: "42",
  porto: "151",
  "vila nova de gaia": "151",
  algarve: "66",
  faro: "66",
  albufeira: "66",
  lagoa: "66",
  lagos: "66",
  portimao: "66",
  tavira: "66",
  madeira: "67",
  funchal: "67",
  acores: "1699",
  "ponta delgada": "1699",
  evora: "1238",
  alentejo: "1238",
  coimbra: "1560",
  aveiro: "1559",
  braga: "1558",
  guimaraes: "1558",
  "vila real": "1459",
  "peso da regua": "1459",
  alijo: "1459",
};

function resolveGygLocationId(municipality: string, district: string): string {
  const cleanMuni = municipality
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (GYG_LOCATION_BY_AREA[cleanMuni]) return GYG_LOCATION_BY_AREA[cleanMuni]!;
  const cleanDist = district
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return GYG_LOCATION_BY_AREA[cleanDist] ?? "200";
}

export function PlaceNotFound() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-foreground">
          {t(UI_COPY.placeNotFoundTitle)}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t(UI_COPY.placeNotFoundBody)}</p>
        <Button asChild className="mt-6 rounded-full px-6">
          <Link to="/">{t(UI_COPY.backToGuide)}</Link>
        </Button>
      </main>
    </div>
  );
}

export interface AreaLink {
  slug: string;
  name: string;
}

interface PlaceDetailProps {
  place: Place;
  partners: readonly Place[];
  recommendations: RecommendationCounts;
  /** District and municipality pages this place belongs to. */
  areaLinks?: { district: AreaLink | null; municipality: AreaLink | null };
  /** Shows an embedded map of the coordinates. */
  showMap?: boolean;
}

export function PlaceDetail({ place, partners, recommendations, areaLinks, showMap = false }: PlaceDetailProps) {
  const now = useNow();
  // Fair rotation: a new order of nearby partners on each visit, set after hydration.
  const [seed, setSeed] = useState(0);
  useEffect(() => {
    setSeed(Math.floor(Math.random() * 1_000_000) + 1);
  }, []);
  const nearbyPartners = isFreeAccess(place)
    ? getNearbyPartners(place, [...partners, ...PLACES.filter(isPartner)], seed)
    : [];
  const { lang, t } = useLanguage();

  const title = t(place.name);
  const districtName = t(getDistrictLabel(place.district));
  const categoryName = t(getThemeLabel(getPlaceTheme(place)));
  const difficultyName = t(getDifficultyLabel(place.difficulty));
  const openDaysText = t(formatOpenDays(place.openDays));
  const formattedDistance =
    place.distanceKm > 0
      ? lang === "pt"
        ? `${place.distanceKm.toFixed(1).replace(".", ",")} km`
        : `${place.distanceKm.toFixed(1)} km`
      : "—";
  const formattedCoords = `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`;
  const embedMapUrl = `https://openstreetmap.org{[
    place.lng - 0.012,
    place.lat - 0.007,
    place.lng + 0.012,
    place.lat + 0.007,
  ]
    .map((value) => value.toFixed(5))
    .join("%2C")}&layer=mapnik&marker=${place.lat.toFixed(5)}%2C${place.lng.toFixed(5)}`;
  const googleMapsUrl = `https://google.com{place.lat},${place.lng}`;
  const gygLocationId = resolveGygLocationId(place.municipality, place.district);
  const gygLocaleCode = lang === "pt" ? "pt-PT" : "en-US";
  const whatsappMessage =
    lang === "pt"
      ? `Olá! Encontrei "${place.name.pt}" no Portugal365 e gostaria de saber disponibilidade para reserva.`
      : `Hi! I found "${place.name.en}" on Portugal365 and would like to ask about booking availability.`;
  const whatsappUrl = place.whatsapp
    ? `https://wa.me{place.whatsapp}?text=${encodeURIComponent(whatsappMessage)}`
    : "";

  const badge = getPriceBadge(place, lang);
  const priceBadgeText = badge.text;
  const correctionHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Sugestão de correção: ${place.name.pt}`,
  )}&body=${encodeURIComponent(`Local: ${place.name.pt} (${place.id})\n\nO que deve ser corrigido:\n`)}`;

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareText = `${title} — ${districtName} • ${place.municipality} (${t(place.schedule)})`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, text: shareText, url: shareUrl });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
        toast.success(t(UI_COPY.modalShareCopied));
      }
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/locais" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t(UI_COPY.backToGuide)}
        </Link>

        <article className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {/* Hero photo */}
          <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-muted">
            <PlaceCover src={place.image} alt={title} icon={getCoverIconKey(place)} eager large />
            <div className="absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  className={`rounded-full border-transparent px-3 py-1 text-xs font-bold uppercase shadow-sm ${BADGE_TONE_CLASS[badge.tone]}`}
                >
                  {priceBadgeText}
                </Badge>
                {place.outdoors ? (
                  <Badge
                    variant="outdoors"
                    className="gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase"
                  >
                    <Trees className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(UI_COPY.badgeOutdoors)}
                  </Badge>
                ) : null}
              </div>
              {place.featured ? (
                <Badge
                  variant="featured"
                  className="gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(UI_COPY.badgeFeatured)}
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-6 p-5 sm:p-8">
            {/* Heading & description */}
            <header className="space-y-2.5">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {areaLinks?.district ? (
                  <Link to="/distrito/$slug" params={{ slug: areaLinks.district.slug }} className="hover:underline">
                    {districtName}
                  </Link>
                ) : (
                  districtName
                )}{" "}
                •{" "}
                {areaLinks?.municipality ? (
                  <Link to="/concelho/$slug" params={{ slug: areaLinks.municipality.slug }} className="hover:underline">
                    {place.municipality}
                  </Link>
                ) : (
                  place.municipality
                )}{" "}
                · {categoryName}
              </p>
              <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-foreground/85 sm:text-base">
                {t(place.description)}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <OpenNowLabel place={place} now={now} />
                <RecommendationSummary place={place} count={recommendations[place.id]} />
              </div>
            </header>

            <PlaceActions place={place} />
            {place.editorial ? (
              <div className="rounded-xl border border-paid/40 bg-paid-soft p-4 text-sm">
                <p className="font-semibold text-foreground">
                  {lang === "pt" ? "Sugestão Editorial do Portugal365" : "Portugal365 Editor's Pick"}
                </p>
                <p className="mt-1 text-foreground/80">
                  {lang === "pt"
                    ? "Negócio real escolhido pela equipa. Ainda não foi registado pelo proprietário."
                    : "A real business picked by our team. Its owner has not registered it yet."}
                </p>
                <Link
                  to="/empresas"
                  search={getOwnerClaimSearch(place)}
                  className="mt-3 inline-flex min-h-10 items-center rounded-full bg-paid px-4 py-2 font-semibold text-paid-foreground hover:bg-paid/90"
                >
                  {lang === "pt" ? "É o proprietário? Ative a sua ficha" : "Are you the owner? Activate your listing"}
                </Link>
                <p className="mt-2 text-xs text-foreground/75">
                  {lang === "pt"
                    ? `Comércio Local Anual: ${COMERCIO_ANNUAL_BONUS_MONTHS} meses de oferta — 18 meses pelo preço de 1 ano (99€).`
                    : `Local Commerce yearly plan: ${COMERCIO_ANNUAL_BONUS_MONTHS} bonus months — 18 months for the price of 1 year (€99).`}
                </p>
              </div>
            ) : null}

            {place.editorial ? (
              <dl className="grid gap-4 rounded-xl bg-sand p-4 text-sm sm:grid-cols-2 sm:p-5" data-testid="comercio-facts">
                {place.businessType ? (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase">{lang === "pt" ? "Tipo" : "Type"}</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {(COMERCIO_TIPO_LABELS[place.businessType] ?? { pt: place.businessType, en: place.businessType })[lang]}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground uppercase">{lang === "pt" ? "Morada" : "Address"}</dt>
                  <dd className="mt-0.5 font-medium break-words text-foreground">{t(place.address)}</dd>
                </div>
                {place.website ? (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase">Website</dt>
                    <dd className="mt-0.5 font-medium">
                      <a href={place.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                        <span className="break-all">{place.website}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground uppercase">
                    {lang === "pt" ? "Coordenadas (latitude, longitude)" : "Coordinates (latitude, longitude)"}
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                    <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                    </a>
                  </dd>
                </div>
                {place.source && /^https?:\/\//i.test(place.source) ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold text-muted-foreground uppercase">{lang === "pt" ? "Fonte" : "Source"}</dt>
                    <dd className="mt-0.5 font-medium">
                      <a href={place.source} target="_blank" rel="noopener noreferrer" className="break-all text-primary hover:underline">
                        {place.source}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            {/* Key metrics (inventory resources list these in their own facts block) */}
            {place.inventory || place.editorial ? null : (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-sand/55 p-3.5 text-center sm:p-4">
              <div>
                <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground uppercase sm:text-[11px]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {t(UI_COPY.durationLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground sm:text-base">
                  {t(place.duration)}
                </p>
              </div>
              <div className="border-x border-border px-1">
                <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground uppercase sm:text-[11px]">
                  <Compass className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {t(UI_COPY.difficultyLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground sm:text-base">
                  {difficultyName}
                </p>
              </div>
              <div>
                <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground uppercase sm:text-[11px]">
                  <Footprints className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {t(UI_COPY.distanceLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground tabular-nums sm:text-base">
                  {formattedDistance}
                </p>
              </div>
            </div>
            )}

            {/* Pet-Friendly & Family-Friendly indicators */}
            <div className="flex flex-wrap gap-2">
              {place.petFriendly !== null ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    place.petFriendly
                      ? "bg-free-soft text-free"
                      : "border border-border bg-muted text-muted-foreground"
                  }`}
                >
                  <PawPrint className="h-3.5 w-3.5" aria-hidden="true" />
                  {place.petFriendly ? t(UI_COPY.petFriendly) : t(UI_COPY.notPetFriendly)}
                </span>
              ) : null}
              {place.familyFriendly !== null ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    place.familyFriendly
                      ? "bg-outdoors text-outdoors-foreground"
                      : "border border-border bg-muted text-muted-foreground"
                  }`}
                >
                  <Baby className="h-3.5 w-3.5" aria-hidden="true" />
                  {place.familyFriendly ? t(UI_COPY.familyFriendly) : t(UI_COPY.notFamilyFriendly)}
                </span>
              ) : null}
            </div>

            {place.inventory ? (
              <RecursoFacts row={place.inventory} variant="detail" />
            ) : place.editorial ? null : (
              <>
            {/* Practical Details: Best time, Free parking, Schedule/Open days, Address & Coordinates */}
            <div className="grid gap-4 rounded-xl bg-sand p-4 text-sm sm:grid-cols-2 sm:p-5">
              <div className="flex items-start gap-2.5">
                <Sun className="mt-0.5 h-4 w-4 shrink-0 text-paid" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t(UI_COPY.bestTimeLabel)}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground">{t(place.bestTime)}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ParkingCircle className="mt-0.5 h-4 w-4 shrink-0 text-free" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t(UI_COPY.freeParkingLabel)}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground">{t(place.freeParkingTip)}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t(UI_COPY.modalScheduleTitle)} · {t(UI_COPY.openDaysLabel)}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground">{t(place.schedule)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{openDaysText}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    {t(UI_COPY.modalLocationTitle)}
                  </p>
                  <p className="mt-0.5 font-medium text-foreground">{t(place.address)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {t(UI_COPY.coordinatesLabel)}: {formattedCoords}
                  </p>
                </div>
              </div>
            </div>

            {/* What to bring */}
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                <Backpack className="h-4 w-4 text-primary" aria-hidden="true" />
                {t(UI_COPY.whatToBringTitle)}
              </h2>
              <div className="flex flex-wrap gap-2">
                {place.whatToBring[lang].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-border bg-sand/50 px-3.5 py-1 text-xs font-medium text-foreground"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </section>

            {/* Useful tips */}
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                <Lightbulb className="h-4 w-4 text-paid" aria-hidden="true" />
                {t(UI_COPY.modalTipsTitle)}
              </h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {place.tips[lang].map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

              </>
            )}
            {showMap ? (
              <section className="space-y-2.5" aria-labelledby="mapa-local">
                <h2 id="mapa-local" className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  {lang === "pt" ? "Onde fica" : "Where it is"}
                </h2>
                <div className="aspect-[16/9] max-h-[360px] w-full overflow-hidden rounded-xl border border-border bg-muted">
                  <iframe
                    title={lang === "pt" ? `Mapa de ${title}` : `Map of ${title}`}
                    src={embedMapUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full border-0"
                  />
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {t(UI_COPY.coordinatesLabel)}: {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                </p>
              </section>
            ) : null}

            {/* Actions: Open in Google Maps with coordinates + Share / Operator booking */}
            <div className="space-y-3 border-t border-border pt-5">
              {place.type === "paid" && !place.inventory && (place.priceFrom ?? 0) > 0 ? (
                <div className="flex items-baseline justify-between rounded-xl border border-border bg-paid-soft px-4 py-3">
                  <span className="text-xs font-semibold tracking-wide text-paid-ink uppercase">
                    {t(UI_COPY.modalFromPrice)}
                  </span>
                  <span className="font-display text-2xl font-bold text-foreground tabular-nums">
                    {lang === "pt" ? `${place.priceFrom ?? 0}€` : `€${place.priceFrom ?? 0}`}{" "}
                    <span className="font-sans text-xs font-normal text-muted-foreground">
                      {t(UI_COPY.modalPerPerson)}
                    </span>
                  </span>
                </div>
              ) : null}

              {isPartner(place) ? (
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  {whatsappUrl ? (
                    <Button
                      asChild
                      variant="whatsapp"
                      size="lg"
                      className="h-12 w-full rounded-xl sm:flex-1"
                    >
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        {t(UI_COPY.modalWhatsapp)}
                      </a>
                    </Button>
                  ) : null}
                  {place.website ? (
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="h-12 w-full rounded-xl sm:w-auto sm:px-6"
                    >
                      <a href={place.website} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        {t(UI_COPY.modalWebsite)}
                      </a>
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  asChild
                  variant={isFreeAccess(place) ? "free" : "secondary"}
                  size="lg"
                  className="h-12 w-full rounded-xl sm:flex-1"
                >
                  <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {t(UI_COPY.openInGoogleMaps)} ({formattedCoords})
                    </span>
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleShare}
                  className="h-12 w-full rounded-xl sm:w-auto sm:px-6"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  {t(UI_COPY.modalShare)}
                </Button>
              </div>
              <a href={correctionHref} className="inline-flex min-h-9 items-center rounded-full border border-border px-3.5 text-xs font-semibold text-foreground hover:border-primary/50 hover:text-primary">
                {lang === "pt" ? "Sugerir correção" : "Suggest a correction"}
              </a>
            </div>
          </div>
        </article>

        {/* GetYourGuide official City Widget */}
        <section className="mt-8 rounded-2xl border border-primary/25 bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-4 space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-primary uppercase">
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              {lang === "pt" ? "Experiências & Bilhetes (GetYourGuide)" : "Experiences & Tickets (GetYourGuide)"}
            </p>
            <h2 className="font-display text-xl font-bold text-foreground">
              {lang === "pt"
                ? `Tours e atividades recomendadas em ${place.municipality || districtName}`
                : `Recommended tours & activities in ${place.municipality || districtName}`}
            </h2>
          </div>
          <div
            key={`${gygLocationId}-${gygLocaleCode}`}
            data-gyg-href="https://getyourguide.com"
            data-gyg-location-id={gygLocationId}
            data-gyg-locale-code={gygLocaleCode}
            data-gyg-widget="city"
            data-gyg-partner-id="KQ9YODF"
            data-gyg-cmp="portugal365_local"
          />
        </section>

        {nearbyPartners.length > 0 ? (
          <section className="mt-8">
            <h2 className="font-display text-xl font-bold text-foreground">
              {lang === "pt" ? "Perto daqui" : "Nearby"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {lang === "pt"
                ? "Operadores e experiências do mesmo concelho ou distrito, em rotação justa."
                : "Operators and experiences from the same municipality or district, in fair rotation."}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {nearbyPartners.map((partner) => (
                <PlaceDetailLink
                  key={partner.id}
                  place={partner}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-paid"
                >
                  <span className="block h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <PlaceCover src={partner.image} alt="" icon={getCoverIconKey(partner)} compact />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold tracking-wide text-paid-ink uppercase">
                      {getPriceBadge(partner, lang).text}
                    </span>
                    <span className="block truncate font-display text-base font-semibold text-foreground">
                      {t(partner.name)}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{partner.municipality}</span>
                  </span>
                </PlaceDetailLink>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  );
}
