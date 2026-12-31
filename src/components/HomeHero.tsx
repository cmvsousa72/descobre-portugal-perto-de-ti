import { Pause, Play, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import heroPortugal from "@/assets/hero-portugal.webp";
import { freeDiscoveryLabel, type HeroSlide } from "@/lib/home-discovery-design";
import type { Language } from "@/lib/i18n";
import { photoCredit } from "@/lib/photo-credit";

interface HomeHeroProps {
  title: string;
  subtitle: string;
  total: number;
  lang: Language;
  hostName?: string | null;
  hostBusiness?: string | null;
  hostLocal?: string | null;
  socialMsg?: string | null;
  slides?: readonly HeroSlide[];
  regional?: boolean;
}

/** The background is absolute, so the real text and QR greeting determine all required height. */
export function HomeHero({ title, subtitle, total, lang, hostName, hostBusiness, hostLocal, socialMsg, slides = [], regional = false }: HomeHeroProps) {
  const key = JSON.stringify([regional, slides.map(s=>s.src)]);
  return <HeroCarousel key={key} {...{title, subtitle, total, lang, hostName:hostName??null, hostBusiness:hostBusiness??null, hostLocal:hostLocal??null, socialMsg:socialMsg??null, slides, regional}}/>;
}

function HeroCarousel({ title, subtitle, total, lang, hostName, hostBusiness, hostLocal, socialMsg, slides = [], regional = false }: HomeHeroProps) {
  const pt = lang === "pt";
  const defaultSlide = {src:heroPortugal, fallback:heroPortugal, caption:pt?"Portugal · Costa e falésias":"Portugal · Coast and cliffs"};
  const [unavailable, setUnavailable] = useState<ReadonlySet<string>>(new Set());
  const [fallbacks, setFallbacks] = useState<ReadonlySet<string>>(new Set());
  const localSlides = slides.filter(s=>!unavailable.has(s.src));
  const images = regional && localSlides.length ? localSlides : [defaultSlide, ...localSlides];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const active = images[index % images.length] ?? defaultSlide;
  const credit=photoCredit(active.fallback);
  useEffect(()=>{
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if(!preference)return;
    const sync=()=>setReducedMotion(preference.matches);
    sync();preference.addEventListener?.("change",sync);
    return ()=>preference.removeEventListener?.("change",sync);
  },[]);
  useEffect(()=>{
    if(paused || reducedMotion || images.length<2)return;
    const timer=window.setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%images.length);},6500);
    return ()=>window.clearInterval(timer);
  },[paused,reducedMotion,images.length]);
  return (
        <div data-testid="home-hero" className="relative isolate min-h-[330px] w-full overflow-hidden bg-[#163a33] sm:min-h-[355px] lg:min-h-[390px]">
          <img
            key={active.src}
            src={fallbacks.has(active.src) ? active.fallback : active.src}
            alt={credit?`${active.caption} · ${credit.author} · ${credit.license}`:active.caption}
            referrerPolicy="no-referrer"
            fetchPriority={active.src===heroPortugal?"high":"auto"}
            onError={()=>{if(active.src===heroPortugal)return;if(active.src!==active.fallback&&!fallbacks.has(active.src))setFallbacks(old=>new Set(old).add(active.src));else setUnavailable(old=>new Set(old).add(active.src));}}
            className="absolute inset-0 h-full w-full object-cover object-[center_45%] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700"
          />
          <div className="pointer-events-none absolute inset-0 hero-scrim" />
          <div className="relative z-10 mx-auto flex min-h-[330px] w-full max-w-7xl flex-col justify-center px-5 pb-28 pt-7 sm:min-h-[355px] sm:px-7 sm:pb-28 sm:pt-10 lg:min-h-[390px]">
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
          {localSlides.length > 0 && <div className="absolute bottom-[4.25rem] right-5 z-20 flex max-w-[calc(100%-2.5rem)] items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-white sm:bottom-[4.75rem] sm:right-7">
            <div className="min-w-0 max-w-[14rem] text-[11px] font-medium sm:max-w-[22rem]"><span className="block truncate" title={active.caption}>{active.caption}</span>{credit&&<span className="block break-words text-[10px] leading-tight"><a href={credit.source} target="_blank" rel="noreferrer" className="underline">© {credit.author}</a> · {credit.licenseUrl?<a href={credit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{credit.license}</a>:credit.license}</span>}</div>
            {images.length > 1 && <>
              {!reducedMotion && <button type="button" className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white" onClick={()=>setPaused(v=>!v)} aria-label={paused?(pt?"Retomar fotografias":"Resume photos"):(pt?"Pausar fotografias":"Pause photos")}>{paused?<Play className="h-3.5 w-3.5"/>:<Pause className="h-3.5 w-3.5"/>}</button>}
              <div className="flex items-center gap-0.5">{images.map((slide,i)=><button type="button" key={slide.src} className="grid h-7 w-4 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-white" aria-label={`${pt?"Ver fotografia":"Show photo"} ${i+1}`} aria-pressed={i===index%images.length} onClick={()=>{setIndex(i);setPaused(true);}}><span className={`h-1.5 rounded-full ${i===index%images.length?"w-3 bg-white":"w-1.5 bg-white/60"}`}/></button>)}</div>
            </>}
          </div>}
        </div>

  );
}
