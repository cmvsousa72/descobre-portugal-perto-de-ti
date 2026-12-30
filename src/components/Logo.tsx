/** Eight-point star from Portuguese tilework: the existing Portugal365 brand. */
export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const body = inverted ? "fill-white" : "fill-primary";
  const centre = inverted ? "fill-[#0b3023]" : "fill-background";
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="9" y="9" width="30" height="30" rx="2" className={body} />
      <rect x="9" y="9" width="30" height="30" rx="2" transform="rotate(45 24 24)" className={body} />
      <rect x="15.5" y="15.5" width="17" height="17" transform="rotate(45 24 24)" className={centre} />
      <rect x="18.5" y="18.5" width="11" height="11" className="fill-paid" />
      <circle cx="24" cy="24" r="2.6" className={centre} />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean } = {}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      <LogoMark inverted={inverted} className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
      <span className={`truncate font-display text-xl font-bold tracking-tight sm:text-2xl ${inverted ? "text-white" : "text-primary"}`}>
        Portugal<span className={inverted ? "text-white" : "text-primary"}>365</span>
      </span>
    </span>
  );
}
