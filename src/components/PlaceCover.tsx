import { useEffect, useId, useRef, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { getAlternateCover } from "@/lib/recurso-covers";

interface PlaceCoverProps {
  src: string;
  alt: string;
  /** Extra classes for the photo (hover zoom, etc.). */
  imageClassName?: string;
  /** The first image a visitor sees loads at once; the others load as they come near. */
  eager?: boolean;
  /** Small square thumbnail: the tile shows the mark only. */
  compact?: boolean;
  /** Photo of the same kind of place, shown when the listing's own photo cannot be loaded. */
  fallbackSrc?: string;
}

/** Portuguese tile header with the Portugal365 mark, shown while a listing has no photo of its own. */
export function TileCover({ compact = false }: { compact?: boolean }) {
  const patternId = `azulejo-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div
      data-testid="tile-cover"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-primary"
    >
      <svg className="absolute inset-0 h-full w-full text-primary-foreground/15" aria-hidden="true">
        <defs>
          <pattern id={patternId} width="56" height="56" patternUnits="userSpaceOnUse">
            <rect x="17" y="17" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect
              x="17"
              y="17"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              transform="rotate(45 28 28)"
            />
            <circle cx="0" cy="0" r="3.5" fill="currentColor" />
            <circle cx="56" cy="0" r="3.5" fill="currentColor" />
            <circle cx="0" cy="56" r="3.5" fill="currentColor" />
            <circle cx="56" cy="56" r="3.5" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      {compact ? (
        <span className="relative rounded-lg bg-background p-1 shadow-sm">
          <LogoMark className="h-7 w-7" />
        </span>
      ) : (
        <span className="relative flex flex-col items-center gap-2">
          <span className="rounded-2xl bg-background p-2.5 shadow-lg">
            <LogoMark className="h-12 w-12" />
          </span>
          <span className="font-display text-sm font-bold tracking-wide text-primary-foreground">Portugal365</span>
        </span>
      )}
    </div>
  );
}

/**
 * A listing's own photo, or the Portugal365 tile header when it has none. A photo that fails to
 * load gives way to another valid one (the next of its bank, then the listing's kind), and to
 * the tile only when none loads.
 */
export function PlaceCover({
  src,
  alt,
  imageClassName = "",
  eager = false,
  compact = false,
  fallbackSrc = "",
}: PlaceCoverProps) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const ref = useRef<HTMLImageElement>(null);
  const current = [src, getAlternateCover(src), fallbackSrc].find((url) => url && !failed.includes(url)) ?? "";

  // A photo that broke before the page became interactive fired its error unheard.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) {
      setFailed((list) => (list.includes(current) ? list : [...list, current]));
    }
  }, [current]);

  if (!current) return <TileCover compact={compact} />;
  return (
    <img
      ref={ref}
      src={current}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed((list) => (list.includes(current) ? list : [...list, current]))}
      className={`h-full w-full object-cover ${imageClassName}`}
    />
  );
}
