import {
  Baby,
  Backpack,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getCategoryLabel,
  getDifficultyLabel,
  getDistrictLabel,
  type Place,
} from "@/data/places";
import { UI_COPY, useLanguage } from "@/lib/i18n";

interface PlaceDetailModalProps {
  place: Place | null;
  onClose: () => void;
}

export function PlaceDetailModal({ place, onClose }: PlaceDetailModalProps) {
  const { lang, t } = useLanguage();

  if (!place) {
    return null;
  }

  const title = t(place.name);
  const districtName = t(getDistrictLabel(place.district));
  const categoryName = t(getCategoryLabel(place.category));
  const difficultyName = t(getDifficultyLabel(place.difficulty));
  const formattedDistance =
    lang === "pt"
      ? `${place.distanceKm.toFixed(1).replace(".", ",")} km`
      : `${place.distanceKm.toFixed(1)} km`;
  const tips = place.tips[lang];
  const whatToBring = place.whatToBring[lang];

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;

  const whatsappMessage =
    lang === "pt"
      ? `Olá! Encontrei "${place.name.pt}" no Portugal365 e gostaria de saber disponibilidade para reserva.`
      : `Hi! I found "${place.name.en}" on Portugal365 and would like to ask about booking availability.`;

  const whatsappUrl = place.whatsapp
    ? `https://wa.me/${place.whatsapp}?text=${encodeURIComponent(whatsappMessage)}`
    : "";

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

  const priceBadgeText =
    place.type === "free"
      ? t(UI_COPY.badgeFree)
      : lang === "pt"
        ? `${t(UI_COPY.badgePaidPrefix)} ${place.priceFrom ?? 0}€`
        : `${t(UI_COPY.badgePaidPrefix)} €${place.priceFrom ?? 0}`;

  return (
    <Dialog open={Boolean(place)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-xl flex-col gap-0 overflow-y-auto rounded-2xl p-0">
        <div className="relative h-48 w-full shrink-0 overflow-hidden bg-muted sm:h-60">
          <img src={place.image} alt={title} className="h-full w-full object-cover" />
          <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-2 pr-12 sm:left-4 sm:top-4">
            <Badge
              variant={place.type === "free" ? "free" : "paid"}
              className="rounded-full px-3 py-1 text-[11px] font-bold uppercase sm:text-xs"
            >
              {priceBadgeText}
            </Badge>
            {place.outdoors ? (
              <Badge
                variant="outdoors"
                className="gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase sm:text-xs"
              >
                <Trees className="h-3 w-3" aria-hidden="true" />
                {t(UI_COPY.badgeOutdoors)}
              </Badge>
            ) : null}
            {place.featured ? (
              <Badge
                variant="featured"
                className="gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase sm:text-xs"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {t(UI_COPY.badgeFeatured)}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <DialogHeader className="space-y-2 text-left">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              {districtName} • {place.municipality} · {categoryName}
            </p>
            <DialogTitle className="font-display text-2xl leading-tight font-bold text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-foreground/85">
              {t(place.description)}
            </DialogDescription>
          </DialogHeader>

          {/* Quick stats: distance, duration, difficulty + pet/family tags */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-card p-3 text-center">
              <div>
                <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground uppercase">
                  <Footprints className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {t(UI_COPY.distanceLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground tabular-nums">
                  {formattedDistance}
                </p>
              </div>
              <div className="border-x border-border px-1">
                <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground uppercase">
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {t(UI_COPY.durationLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground">{t(place.duration)}</p>
              </div>
              <div>
                <p className="flex items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground uppercase">
                  <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {t(UI_COPY.difficultyLabel)}
                </p>
                <p className="mt-1 text-sm font-bold text-foreground">{difficultyName}</p>
              </div>
            </div>

            {place.petFriendly || place.familyFriendly ? (
              <div className="flex flex-wrap gap-2">
                {place.petFriendly ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-free-soft px-3 py-1 text-xs font-semibold text-free">
                    <PawPrint className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(UI_COPY.petFriendly)}
                  </span>
                ) : null}
                {place.familyFriendly ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-outdoors px-3 py-1 text-xs font-semibold text-outdoors-foreground">
                    <Baby className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(UI_COPY.familyFriendly)}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 rounded-xl bg-sand p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">
                  {t(UI_COPY.modalLocationTitle)}
                </p>
                <p className="mt-0.5 font-medium text-foreground">{t(place.address)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">
                  {t(UI_COPY.modalScheduleTitle)}
                </p>
                <p className="mt-0.5 font-medium text-foreground">{t(place.schedule)}</p>
              </div>
            </div>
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
          </div>

          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Backpack className="h-4 w-4 text-primary" aria-hidden="true" />
              {t(UI_COPY.whatToBringTitle)}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {whatToBring.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground/90"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-paid" aria-hidden="true" />
              {t(UI_COPY.modalTipsTitle)}
            </h4>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {place.type === "free" ? (
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              <Button asChild variant="free" size="lg" className="h-11 w-full shrink-0 rounded-xl sm:flex-1">
                <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  {t(UI_COPY.viewOnGoogleMaps)}
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleShare}
                className="h-11 w-full shrink-0 rounded-xl sm:w-auto sm:px-6"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                {t(UI_COPY.modalShare)}
              </Button>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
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
              <div className="flex flex-col gap-2.5 sm:flex-row">
                {whatsappUrl ? (
                  <Button
                    asChild
                    variant="whatsapp"
                    size="lg"
                    className="h-11 w-full shrink-0 rounded-xl sm:flex-1"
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
                    className="h-11 w-full shrink-0 rounded-xl sm:w-auto sm:px-5"
                  >
                    <a href={place.website} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      {t(UI_COPY.modalWebsite)}
                    </a>
                  </Button>
                ) : null}
              </div>
              <Button asChild variant="secondary" size="lg" className="h-11 w-full shrink-0 rounded-xl">
                <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  {t(UI_COPY.viewOnGoogleMaps)}
                </a>
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}