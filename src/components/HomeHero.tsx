import { Sparkles } from "lucide-react";
import heroPortugal from "@/assets/hero-portugal.webp";
import { freeDiscoveryLabel } from "@/lib/home-discovery-design";
import type { Language } from "@/lib/i18n";

interface HomeHeroProps {
  title: string;
  subtitle: string;
  total: number;
  lang: Language;
  hostName?: string | null;
  hostBusiness?: string | null;
  hostLocal?: string | null;
  socialMsg?: string | null;
}

/** The background is absolute, so the real text and QR greeting determine all required height. */
export function HomeHero({ title, subtitle, total, lang, hostName, hostBusiness, hostLocal, socialMsg }: HomeHeroProps) {
  const pt = lang === "pt";
  return (
        <div data-testid="home-hero" className="relative isolate min-h-[330px] w-full overflow-hidden bg-[#163a33] sm:min-h-[355px] lg:min-h-[390px]">
          <img
            src={heroPortugal}
            alt={pt ? "Paisagem costeira de Portugal" : "Portuguese coastal landscape"}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[center_45%]"
          />
          <div className="pointer-events-none absolute inset-0 hero-scrim" />
          <div className="relative z-10 mx-auto flex min-h-[330px] w-full max-w-7xl flex-col justify-center px-5 pb-24 pt-7 sm:min-h-[355px] sm:px-7 sm:pb-24 sm:pt-10 lg:min-h-[390px]">
            {(hostName || socialMsg) && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-white/30 bg-white/95 px-4 py-2 text-foreground shadow-lg">
                  <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 break-words text-xs sm:text-sm">
                    {socialMsg ? (
                      <p className="font-display font-bold">
                        “{socialMsg}”
                        {hostName ? <span className="ml-2 font-extrabold text-primary">— {hostName}</span> : null}
                      </p>
                    ) : (
                      <p className="font-display font-bold">
                        {pt ? "Oferecido por " : "Offered by "}
                        <span className="text-base font-extrabold text-primary">{hostName}</span>
                        {hostBusiness ? <span className="ml-1.5 font-semibold text-foreground/80">• {hostBusiness}</span> : null}
                        {hostLocal ? <span className="ml-1.5 font-medium text-muted-foreground">• {hostLocal}</span> : null}
                      </p>
                    )}
                  </div>
                </div>
            </div>}

            <div className="text-white">
              <h1 className="max-w-2xl break-words font-display text-[2rem] font-bold leading-[1.06] tracking-tight drop-shadow-md sm:text-5xl lg:max-w-[660px] lg:text-[3.55rem]">
                {title}
              </h1>
              <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-white/95 drop-shadow-sm sm:text-lg">
                {subtitle}
              </p>
              <p className="mt-4 inline-flex rounded-lg bg-free px-3.5 py-2 text-sm font-bold text-free-foreground shadow-sm sm:text-base">{freeDiscoveryLabel(total, lang)}</p>
            </div>
          </div>
        </div>

  );
}
