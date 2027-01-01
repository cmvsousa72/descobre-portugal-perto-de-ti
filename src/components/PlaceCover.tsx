import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Castle, Church, Compass, Crown, Droplets, Fish, Footprints, Landmark, MapPin, Mountain, Shield, Smile, Sparkles,
  Sprout, Store, Trees, Utensils, Waves, type LucideIcon,
} from "lucide-react";
import { coverSources, getCoverTone, type CoverIconKey, type CoverTone } from "@/lib/place-cover";

import { usePhotoCredit } from "@/lib/use-photo-credit";

const ICONS: Record<CoverIconKey, LucideIcon> = {
  museus: Landmark,
  miradouros: Mountain,
  praias: Waves,
  jardins: Trees,
  passadicos: Footprints,
  mercados_feiras: Store,
  castelos: Castle,
  mosteiros_igrejas: Church,
  fortalezas: Shield,
  sitios_arqueologicos: Compass,
  parques_infantis: Smile,
  quintas_pedagogicas: Sprout,
  palacios: Crown,
  zoos_aquarios: Fish,
  parques_tematicos: Sparkles,
  parques_aquaticos: Droplets,
  comercio_local: Utensils,
  default: MapPin,
};

const TONE_COLOR: Record<CoverTone, string> = {
  nature: "var(--free)",
  culture: "var(--culture)",
  family: "var(--primary)",
  commerce: "var(--paid)",
};

interface PlaceCoverProps {
  /** The listing's own photo, or "" when it has none. */
  src: string;
  alt: string;
  /** Icon shown when there is no photo or it cannot be loaded. */
  icon: CoverIconKey;
  /** Extra classes for the photo (hover zoom, etc.). */
  imageClassName?: string;
  /** The first image a visitor sees loads at once; the others load as they come near. */
  eager?: boolean;
  /** Small square thumbnail. */
  compact?: boolean;
  /** Large photo, for the details page. */
  large?: boolean;
  /** Called once when the listing has no photo or none of its addresses load. */
  onUnavailable?: () => void;
}

/** Soft gradient with the icon of the listing's category, for a listing with no photo. */
export function IconCover({ icon, alt, compact = false }: { icon: CoverIconKey; alt: string; compact?: boolean }) {
  const Icon = ICONS[icon];
  return (
    <div
      data-testid="icon-cover"
      data-icon={icon}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
      style={{ "--cover-tone": TONE_COLOR[getCoverTone(icon)] } as CSSProperties}
      className="cover-gradient flex h-full w-full items-center justify-center"
    >
      <span
        className={`flex items-center justify-center rounded-full bg-card/75 text-(--cover-tone) shadow-xs ${compact ? "h-10 w-10" : "h-20 w-20"}`}
      >
        <Icon className={compact ? "h-5 w-5" : "h-10 w-10"} strokeWidth={1.5} aria-hidden="true" />
      </span>
    </div>
  );
}

/** A listing's own photo, or its category icon on a gradient when it has none or it fails to load. */
export function PlaceCover({
  src,
  alt,
  icon,
  imageClassName = "",
  eager = false,
  compact = false,
  large = false,
  onUnavailable,
}: PlaceCoverProps) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const ref = useRef<HTMLImageElement>(null);
  const current = coverSources(src, large ? 1280 : 960).find((url) => !failed.includes(url)) ?? "";
  const fail = () => setFailed((list) => (list.includes(current) ? list : [...list, current]));

  // A photo that broke before the page became interactive fired its error unheard.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) {
      setFailed((list) => (list.includes(current) ? list : [...list, current]));
    }
  }, [current]);

  useEffect(() => {
    if (!current) onUnavailable?.();
  }, [current, onUnavailable]);

  const credit = usePhotoCredit(src);
  if (!current) return <IconCover icon={icon} alt={alt} compact={compact} />;
  const image = (
    <img
      ref={ref}
      src={current}
      alt={credit ? `${alt} · ${credit.author} · ${credit.license}` : alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={fail}
      className={`h-full w-full object-cover ${imageClassName}`}
    />
  );
  if (!credit || compact || !credit.licenseUrl) return image;
  return <div className="relative h-full w-full">{image}<span className="absolute bottom-0 right-0 max-w-full bg-black/75 px-1.5 py-0.5 text-[10px] leading-tight text-white">© {credit.author} · {credit.license}</span></div>;
}
