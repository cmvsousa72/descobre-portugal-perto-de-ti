import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  Baby,
  Backpack,
  CalendarDays,
  CheckCircle2,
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
  Trees,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getCategoryLabel,
  getDifficultyLabel,
  getDistrictLabel,
  getPlaceById,
} from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { formatOpenDays, getLisbonDateInfo, isPlaceOpenOnDay } from "@/lib/lisbon-time";
import { RecursoFacts } from "@/components/RecursoFacts";
import { fetchRecursoTuristicoBySlug, formatRecursoPrice } from "@/lib/recursos-turisticos";

export const Route = createFileRoute("/locais/$placeId")({
  loader: async ({ params }) => {
    const staticPlace = getPlaceById(params.placeId);
    if (staticPlace) return { place: staticPlace };

    if (params.placeId.startsWith("recurso:")) {
      const resourcePlace = await fetchRecursoTuristicoBySlug(
        params.placeId.replace("recurso:", ""),
      );
      if (resourcePlace) return { place: resourcePlace };
    }

    throw notFound();
  },
  head: ({ loaderData }) => {
    const place = loaderData?.place;
    const title = place
      ? `${place.name.pt} — Portugal365`
      : "Local não encontrado — Portugal365";
    const description = place
      ? place.description.pt
      : "Guia hiperlocal bilingue do Portugal365.";
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (place?.image.startsWith("https://")) {
      meta.push({ property: "og:image", content: place.image });
      meta.push({ name: "twitter:image", content: place.image });
    }
    return { meta };
  },
  notFoundComponent: PlaceNotFound,
  component: PlaceDetailPage,
});

function PlaceNotFound() {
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

function PlaceDetailPage() {
  const { place } = Route.useLoaderData();
  const { lang, t } = useLanguage();

  const lisbonDate = getLisbonDateInfo();
  const openToday = isPlaceOpenOnDay(place, lisbonDate.dayIndex);
  const title = t(place.name);
  const districtName = t(getDistrictLabel(place.district));
  const categoryName = t(getCategoryLabel(place.category));
  const difficultyName = t(getDifficultyLabel(place.difficulty));
  const openDaysText = t(formatOpenDays(place.openDays));
  const formattedDistance =
    place.distanceKm > 0
      ? lang === "pt"
        ? `${place.distanceKm.toFixed(1).replace(".", ",")} km`
        : `${place.distanceKm.toFixed(1)} km`
      : "—";
  const formattedCoords = `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;

  const whatsappMessage =
    lang === "pt"
      ? `Olá! Encontrei "${place.name.pt}" no Portugal365 e gostaria de saber disponibilidade para reserva.`
      : `Hi! I found "${place.name.en}" on Portugal365 and would like to ask about booking availability.`;
  const whatsappUrl = place.whatsapp
    ? `https://wa.me/${place.whatsapp}?text=${encodeURIComponent(whatsappMessage)}`
    : "";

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
            {place.image ? <img src={place.image} alt={title} className="h-full w-full object-cover" /> : <MapPin className="absolute inset-0 m-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />}
            <div className="absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={place.type === "free" ? "free" : "paid"}
                  className="rounded-full px-3 py-1 text-xs font-bold uppercase"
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
                {openToday ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-free/30 bg-card/95 px-3 py-1 text-xs font-bold text-free shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(UI_COPY.badgeOpenToday)}
                  </span>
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
                {districtName} • {place.municipality} · {categoryName}
              </p>
              <h1 className="font-display text-3xl leading-tight font-bold text-foreground sm:text-4xl">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-foreground/85 sm:text-base">
                {t(place.description)}
              </p>
            </header>

            {/* Key JSON metrics: Duration, Difficulty, Distance */}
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
            ) : (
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

            {/* Actions: Open in Google Maps with coordinates + Share / Operator booking */}
            <div className="space-y-3 border-t border-border pt-5">
              {place.type === "paid" && !place.inventory ? (
                <div className="flex items-baseline justify-between rounded-xl border border-border bg-paid-soft px-4 py-3">
                  <span className="text-xs font-semibold tracking-wide text-paid-foreground uppercase">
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

              {place.type === "paid" && !place.inventory ? (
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
                  variant={place.type === "free" ? "free" : "secondary"}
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
            </div>
          </div>
        </article>
      </main>

      <footer className="border-t border-border bg-sand/70 py-6">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-muted-foreground sm:px-6 sm:text-sm">
          {t(UI_COPY.footerTagline)}
        </div>
      </footer>
    </div>
  );
}