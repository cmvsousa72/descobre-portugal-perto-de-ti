/** Eight-point star from Portuguese tilework: navy star, terracotta heart. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="9" y="9" width="30" height="30" rx="2" className="fill-primary" />
      <rect x="9" y="9" width="30" height="30" rx="2" transform="rotate(45 24 24)" className="fill-primary" />
      <rect x="15.5" y="15.5" width="17" height="17" transform="rotate(45 24 24)" className="fill-background" />
      <rect x="18.5" y="18.5" width="11" height="11" className="fill-paid" />
      <circle cx="24" cy="24" r="2.6" className="fill-background" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      <LogoMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
      <span className="truncate font-display text-base font-bold tracking-tight text-primary sm:text-xl">
        Portugal<span className="text-paid">365</span>
      </span>
    </span>
  );
}
