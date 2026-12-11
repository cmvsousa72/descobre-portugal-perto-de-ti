import { useId } from "react";
import { LogoMark } from "@/components/Logo";

interface PlaceCoverProps {
  src: string;
  alt: string;
  /** Extra classes for the photo (hover zoom, etc.). */
  imageClassName?: string;
  /** The first image a visitor sees loads at once; the others load as they come near. */
  eager?: boolean;
  /** Small square thumbnail: the tile shows the mark only. */
  compact?: boolean;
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

/** A listing's own photo, or the Portugal365 tile header when it has none. */
export function PlaceCover({ src, alt, imageClassName = "", eager = false, compact = false }: PlaceCoverProps) {
  if (!src) return <TileCover compact={compact} />;
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      className={`h-full w-full object-cover ${imageClassName}`}
    />
  );
}
