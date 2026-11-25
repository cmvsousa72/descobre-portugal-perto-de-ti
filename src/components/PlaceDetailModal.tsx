import {
  Clock,
  ExternalLink,
  Lightbulb,
  MapPin,
  MessageCircle,
  Navigation,
  Share2,
  Sparkles,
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
import { getCategoryLabel, getDistrictLabel, type Place } from "@/data/places";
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
  const tips = place.tips[lang];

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
                  {t(UI_COPY.modalOpenMaps)}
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
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}