import { ClientOnly, createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutGrid,
  Route as RouteIcon,
  QrCode,
  Building2,
  HeartHandshake,
  MapPin,
  Compass,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import heroPortugal from "@/assets/hero-portugal.jpg";
import { GygWidget } from "@/components/GygWidget";
import { DiscoveryMiniCard } from "@/components/DiscoveryMiniCard";
import { readDiscoveryContext, openTodayPlanner, resolveDiscoveryArea } from "@/lib/discovery-context";
import { recordMetric } from "@/lib/pt365-metrics";
import { PlaceCard } from "@/components/PlaceCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SuggestPlaceDialog } from "@/components/SuggestPlaceDialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type Place, type ThemeId } from "@/data/places";
import { getMapFrameForDistrict, NATIONAL_DISTRICTS } from "@/data/distritos";
import type { NationalDistrictId } from "@/data/place-types";
import { useHomeFeed } from "@/hooks/use-home-feed";
import {
  EMPTY_HOME_START,
  getHomeStart,
  getParishesForArea,
  type HomeStart,
} from "@/lib/home-feed.functions";
import { localizeHomeText } from "@/lib/cms-home";
import { useCmsContent } from "@/lib/cms-context";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { NEARBY_RADIUS_KM, distanceKm, getLocalSlug, type Coordinates } from "@/lib/place-meta";
import {
  DEFAULT_FILTERS,
  getMunicipalitiesForDistrict,
  type IntentFilter,
  type PlaceFilterState,
} from "@/lib/places-filter";
import { useNow } from "@/lib/visitor";

const InteractiveMap = lazy(() => import("@/components/InteractiveMap"));

const HERO_SLIDES = [
  {
    src: heroPortugal,
    alt: "Costa atlântica portuguesa ao nascer do sol",
    captionPt: "Costa Atlântica & Falésias • Portugal",
    captionEn: "Atlantic Coast & Cliffs • Portugal",
  },
] as const;

export const Route = createFileRoute("/")({
  loader: (): Promise<HomeStart> => getHomeStart().catch(() => EMPTY_HOME_START),
  head: () => ({
    meta: [
      { title: "Portugal365 (PT365) — O Melhor de Portugal Grátis & Operadores Locais" },
      {
        name: "description",
        content:
          "Guia bilingue para descobrir cultura, natureza, feiras e mercados gratuitos, operadores turísticos e comércio local sem comissões em Portugal Continental, Madeira e Açores.",
      },
      { property: "og:title", content: "Portugal365 — Inventário Turístico de Portugal" },
      {
        property: "og:description",
        content:
          "Descobre locais, museus, passadiços, jardins, mercados e comércio local nos 18 distritos de Portugal Continental, na Madeira e nos Açores.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});
const INTENTS: ReadonlyArray<{
  id: IntentFilter;
  title: { pt: string; en: string };
  subtitle: { pt: string; en: string };
  active: string;
  idle: string;
}> = [
  {
    id: "all",
    title: { pt: "Todos", en: "All" },
    subtitle: { pt: "Todas as descobertas", en: "Every discovery" },
    active: "border-foreground bg-foreground text-background",
    idle: "border-border bg-card text-foreground hover:border-foreground/40",
  },
  {
    id: "free",
    title: { pt: "Grátis", en: "Free" },
    subtitle: {
      pt: "Acesso livre e tesouros públicos: Cultura, Natureza, Praias, Trilhos, Miradouros e Feiras & Mercados.",
      en: "Free access & public treasures: Culture, Nature, Beaches, Trails, Viewpoints and Fairs & Markets.",
    },
    active: "border-free bg-free text-free-foreground shadow-sm",
    idle: "border-free/50 bg-free-soft text-free hover:bg-free/15",
  },
  {
    id: "partners",
    title: { pt: "Operadores & Parceiros", en: "Operators & Partners" },
    subtitle: { pt: "Tours e experiências sem comissões", en: "Tours and experiences with 0% commission" },
    active: "border-primary bg-primary text-primary-foreground",
    idle: "border-primary/30 bg-accent text-primary hover:bg-primary/10",
  },
];

const HIDDEN_HOME_THEMES = new Set<string>(["cultura", "natureza", "mercados"]);

const SERVICE_PILLS = [
  { id: "atividades", label: { pt: "Atividades Turísticas", en: "Tourist Activities" }, themeId: "atividades" as ThemeId },
  { id: "comercio", label: { pt: "Gastronomia & Comércio Local", en: "Gastronomy & Local Trade" }, themeId: "comercio" as ThemeId },
  { id: "alojamento", label: { pt: "Alojamento", en: "Accommodation" }, query: "Hotel Alojamento Local" },
  { id: "mobilidade", label: { pt: "Mobilidade (Táxis e Transfers)", en: "Mobility (Taxis & Transfers)" }, query: "Táxi Transfer" },
] as const;

function HomePage() {
  const { lang, t } = useLanguage();
  const pt = lang === "pt";
  const navigate = useNavigate();
  const now = useNow();
  const [filters, setFilters] = useState<PlaceFilterState>({ ...DEFAULT_FILTERS, intent: "free" });
  const [parishes, setParishes] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "map" | "split">("list");
  useEffect(() => { if (window.matchMedia("(min-width: 1024px)").matches) setViewMode("split"); }, []);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [hostName, setHostName] = useState<string | null>(null);
  const [hostLocal, setHostLocal] = useState<string | null>(null);
  const [hostBusiness, setHostBusiness] = useState<string | null>(null);
  const [socialMsg, setSocialMsg] = useState<string | null>(null);
  const rawInitial = Route.useLoaderData();
  const initial = rawInitial ?? EMPTY_HOME_START;
  const heroContent = useCmsContent();
  const [seed, setSeed] = useState(initial.seed ?? 0);
  const [brokenPhotos, setBrokenPhotos] = useState<ReadonlySet<string>>(() => new Set());
  const hidePhotoless = useCallback((id: string) => {
    setBrokenPhotos((current) => (current.has(id) ? current : new Set(current).add(id)));
  }, []);
  const hasValidPhoto = useCallback(
    (place: Place) => {
      const p = place as unknown as Record<string, unknown>;
      const url = (p["photoUrl"] || p["imageUrl"] || p["image"] || p["photo"] || p["imagem_url"]) as string | undefined;
      return Boolean(url && typeof url === "string" && url.trim().length > 5) && !brokenPhotos.has(place.id);
    },
    [brokenPhotos],
  );

  const feed = useHomeFeed({ initial, filters, seed, coords: userCoords, now, mapOpen: viewMode !== "list" });

  const activeSlide = HERO_SLIDES[0]!;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawHost = params.get("anfitriao")?.trim();
    const rawLocal = params.get("local")?.trim();
    const rawMsg = params.get("msg")?.trim();
    if (rawHost) setHostName(rawHost.slice(0, 60));
    if (rawLocal) setHostLocal(rawLocal.slice(0, 60));
    const rawBusiness = params.get("negocio")?.trim();
    if (rawBusiness) setHostBusiness(rawBusiness.slice(0, 60));
    if (rawMsg) setSocialMsg(rawMsg.slice(0, 90));
    const {area,fromQr}=readDiscoveryContext(params);
    if(area) {
      setFilters((state)=>({...state,district:area.district,municipality:area.municipality,parish:"all",intent:"free"}));
      setHostLocal(area.municipality);
    }
    if(fromQr) recordMetric("qr_open",area);
  }, []);

  useEffect(() => {
    if (seed === 0) setSeed(Math.floor(Math.random() * 1_000_000) + 1);
  }, [seed]);

  useEffect(() => {
    let active = true;
    getParishesForArea({ data: { district: filters.district, municipality: filters.municipality } })
      .then((list) => {
        if (active) setParishes(list);
      })
      .catch(() => {
        if (active) setParishes([]);
      });
    return () => {
      active = false;
    };
  }, [filters.district, filters.municipality]);
  const visiblePlaces = feed.places.filter(hasValidPhoto);
  const shownTotal = Math.max(visiblePlaces.length, feed.total - (feed.places.length - visiblePlaces.length));
  const { sparse } = feed;
  const nearby = feed.nearby.filter((item) => hasValidPhoto(item.place));
  const mapPlaces = useMemo(() => [...feed.mapPlaces, ...feed.nearby.map((item) => item.place)], [feed.mapPlaces,feed.nearby]);
  const municipalities = getMunicipalitiesForDistrict(filters.district);
  const mapFrame = getMapFrameForDistrict(filters.district);
  const hasActiveFilters =
    filters.query.trim() !== "" ||
    filters.district !== "all" ||
    filters.municipality !== "all" ||
    filters.parish !== "all" ||
    filters.intent !== "free" ||
    filters.theme !== "all" ||
    filters.context !== null;

  const selectedDistrictLabel =
    filters.district !== "all"
      ? t(NATIONAL_DISTRICTS.find((d) => d.id === filters.district)?.label ?? { pt: "Portugal", en: "Portugal" })
      : "Portugal";

  const activeZoneLabel =
    filters.parish !== "all"
      ? filters.parish
      : filters.municipality !== "all"
        ? filters.municipality
        : userCoords
          ? pt
            ? "Perto de Ti"
            : "Near You"
          : selectedDistrictLabel;

  const gygSearchQuery =
    filters.query.trim() ||
    (filters.municipality !== "all"
      ? filters.municipality
      : filters.district !== "all"
        ? selectedDistrictLabel
        : "Portugal");

  const showGygTop =
    filters.intent !== "free" &&
    (userCoords !== null ||
      filters.intent === "partners" ||
      filters.district !== "all" ||
      filters.municipality !== "all" ||
      filters.parish !== "all" ||
      filters.query.trim() !== "");

  const resultsLabel =
    filters.intent === "partners"
      ? pt
        ? `Experiências & Operadores em ${activeZoneLabel}`
        : `Experiences & Operators in ${activeZoneLabel}`
      : feed.pending
        ? pt
          ? "A carregar descobertas…"
          : "Loading discoveries…"
        : shownTotal === 1
          ? `1 ${t(UI_COPY.resultsSingular)}`
          : `${shownTotal} ${t(UI_COPY.resultsPlural)}`;
  const handleNearMe = () => {
    if (userCoords) {
      setUserCoords(null);
      return;
    }
    if (!("geolocation" in navigator)) {
      toast.error(pt ? "O teu navegador não permite obter a localização." : "Your browser cannot share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setUserCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error(
          pt
            ? "Não foi possível obter a tua localização. Verifica a permissão no navegador."
            : "Could not get your location. Check the browser permission.",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const handleSelectPlace = (place: Place) => {
    if (place.id.startsWith("empresa:")) {
      const slug = place.id.replace("empresa:", "");
      void navigate({ to: "/empresas/$slug", params: { slug } });
      return;
    }
    const localSlug = getLocalSlug(place.id);
    if (localSlug) {
      void navigate({ to: "/local/$slug", params: { slug: localSlug } });
      return;
    }
    void navigate({ to: "/locais/$placeId", params: { placeId: place.id } });
  };

  const currentArea = resolveDiscoveryArea(filters.municipality, filters.district === "all" ? null : filters.district);
  const toggleTheme = (theme: ThemeId) =>
    setFilters((prev) => {
      const nextTheme = prev.theme === theme ? "all" : theme;
      return {
        ...prev,
        theme: nextTheme,
        query: "",
        intent: nextTheme === "all" ? "free" : "partners",
      };
    });

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F2EA] text-foreground">
      <SiteHeader currentPath="/" />
      <section className="relative w-full border-b border-border bg-[#EAE2D3]">
        <div className="relative h-[330px] w-full overflow-hidden sm:h-[380px]">
          <img
            src={activeSlide.src}
            alt={activeSlide.alt}
            fetchPriority="high"
            className="h-full w-full object-cover object-center transition-opacity duration-700"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />
          <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hostName || socialMsg ? (
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/30 bg-white/95 px-4 py-2 text-foreground shadow-lg">
                  <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="text-xs sm:text-sm">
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
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-1 text-xs font-semibold text-white">
                  {pt ? activeSlide.captionPt : activeSlide.captionEn}
                </span>
              )}

            </div>

            <div className="pb-10 text-white sm:pb-12">
              <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-free px-3 py-1 text-xs font-bold text-free-foreground">{initial.page.total > 0 ? (pt ? `${initial.page.total.toLocaleString("pt-PT")} descobertas gratuitas no guia` : `${initial.page.total.toLocaleString("en")} free discoveries in the guide`) : (pt ? "Descobertas gratuitas em todo o país" : "Free discoveries across Portugal")}</p>
              <h1 className="max-w-2xl font-display text-3xl leading-[1.1] font-bold tracking-tight drop-shadow-md sm:text-5xl">
                {localizeHomeText(heroContent.titulo, lang)}
              </h1>
              <p className="mt-2 max-w-xl text-sm font-medium text-white/90 drop-shadow-xs sm:text-base">
                {localizeHomeText(heroContent.subtitulo, lang)}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-20 mx-auto -mt-12 w-full max-w-6xl px-4 pb-6 sm:-mt-14 sm:px-6">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border/90 bg-white p-3.5 shadow-xl sm:grid-cols-12 sm:p-4"
          >
            <div className="relative flex items-center sm:col-span-12">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label={pt ? "Pesquisar" : "Search"}
                value={filters.query}
                onChange={(event) => setFilters((prev) => ({ ...prev, query: event.target.value }))}
                placeholder={pt ? "O que queres descobrir? Praias, aldeias, monumentos…" : "What would you like to discover? Beaches, villages, heritage…"}
                className="h-11 w-full rounded-xl border border-input bg-[#FAF8F5] pr-28 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              />
              <Button type="submit" size="sm" className="absolute right-1.5 h-8 rounded-lg px-4 text-xs font-semibold">
                {pt ? "Pesquisar" : "Search"}
              </Button>
            </div>
            <div className="sm:col-span-3">
              <Select
                value={filters.district}
                onValueChange={(value) =>
                  setFilters((prev) => ({ ...prev, district: value as NationalDistrictId | "all", municipality: "all", parish: "all" }))
                }
              >
                <SelectTrigger aria-label={pt ? "Distrito" : "District"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
                  <SelectValue>
                    {filters.district === "all" ? (pt ? "Distrito: todos" : "District: all") : selectedDistrictLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{pt ? "Distrito: todos" : "District: all"}</SelectItem>
                  {NATIONAL_DISTRICTS.map((district) => (
                    <SelectItem key={district.id} value={district.id}>
                      {t(district.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Select
                value={filters.municipality}
                onValueChange={(municipality) => setFilters((prev) => ({ ...prev, municipality, parish: "all" }))}
              >
                <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
                  <SelectValue>
                    {filters.municipality === "all" ? (pt ? "Concelho: todos" : "Municipality: all") : filters.municipality}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{pt ? "Concelho: todos" : "Municipality: all"}</SelectItem>
                  {municipalities.map((municipality) => (
                    <SelectItem key={municipality} value={municipality}>
                      {municipality}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <Select value={filters.parish} onValueChange={(parish) => setFilters((prev) => ({ ...prev, parish }))}>
                <SelectTrigger aria-label={pt ? "Freguesia" : "Parish"} className="h-11 rounded-xl bg-[#FAF8F5] text-sm font-medium">
                  <SelectValue>{filters.parish === "all" ? (pt ? "Freguesia: todas" : "Parish: all") : filters.parish}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{pt ? "Freguesia: todas" : "Parish: all"}</SelectItem>
                  {parishes.map((parish) => (
                    <SelectItem key={parish} value={parish}>
                      {parish}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Button
                type="button"
                variant="free"
                aria-pressed={userCoords !== null}
                onClick={handleNearMe}
                disabled={locating}
                className="h-11 w-full gap-2 rounded-xl px-4 text-sm font-bold shadow-xs"
              >
                <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
                {locating
                  ? pt ? "A localizar..." : "Locating..."
                  : userCoords
                    ? pt ? "Perto de Mim ✓" : "Near Me ✓"
                    : pt ? "Perto de Mim" : "Near Me"}
              </Button>
            </div>
          </form>
        </div>
      </section>

      <section aria-label={pt ? "Filtros" : "Filters"} className="border-b border-border bg-[#F6F2EA] py-3">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {INTENTS.map((intent) => {
              const active = filters.intent === intent.id;
              return (
                <button
                  key={intent.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      intent: intent.id,
                      // Grátis and Todos start clean: a service button left on would hide almost everything.
                      ...(intent.id === "partners"
                        ? {}
                        : {
                            theme: "all" as const,
                            query: SERVICE_PILLS.some(
                              (pill) => "query" in pill && pill.query.toLowerCase() === prev.query.toLowerCase(),
                            )
                              ? ""
                              : prev.query,
                          }),
                    }))
                  }
                  className={`cursor-pointer rounded-full border px-4 py-2 text-left transition-colors ${active ? intent.active : intent.idle}`}
                >
                  <span className="block text-sm font-bold">{t(intent.title)}</span>
                </button>
              );
            })}
            <button type="button" onClick={()=>openTodayPlanner(currentArea)} className="ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"><RouteIcon className="h-4 w-4" />{pt ? "O que fazer hoje?" : "What to do today?"}</button>
          </div>

          {filters.intent !== "free" ? <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
            {SERVICE_PILLS.map((pill) => {
              const isTheme = "themeId" in pill;
              const isQuery = "query" in pill;
              const active = isTheme
                ? filters.theme === pill.themeId
                : isQuery
                  ? filters.query.toLowerCase() === pill.query.toLowerCase()
                  : false;

              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (isTheme) {
                      toggleTheme(pill.themeId);
                    } else if (isQuery) {
                      const isSame = filters.query.toLowerCase() === pill.query.toLowerCase();
                      setFilters((prev) => ({
                        ...prev,
                        theme: "all",
                        intent: isSame ? "free" : "partners",
                        query: isSame ? "" : pill.query,
                      }));
                    }
                  }}
                  className={`min-h-11 shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "border-paid bg-paid text-paid-foreground"
                      : "border-paid/50 bg-paid-soft text-paid-ink hover:bg-paid/15"
                  }`}
                >
                  {t(pill.label)}
                </button>
              );
            })}
          </div> : <div className="flex flex-wrap gap-2">
            {([
              {label:pt?"Cultura":"Culture",theme:"cultura",query:""},
              {label:pt?"Natureza":"Nature",theme:"natureza",query:""},
              {label:pt?"Praias":"Beaches",theme:"all",query:"praia"},
              {label:pt?"Aldeias":"Villages",theme:"all",query:"aldeia"},
              {label:pt?"Trilhos":"Trails",theme:"natureza",query:"trilho"},
              {label:pt?"Miradouros":"Viewpoints",theme:"natureza",query:"miradouro"},
              {label:pt?"Feiras e mercados":"Fairs and markets",theme:"mercados",query:""},
            ] as const).map((chip)=>{
              const active=filters.theme===chip.theme&&filters.query===chip.query;
              return <button key={chip.label} type="button" aria-pressed={active} onClick={()=>setFilters((old)=>({...old,intent:"free",theme:active?"all":chip.theme,query:active?"":chip.query}))} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${active?"border-primary bg-primary text-primary-foreground":"border-border bg-white text-foreground hover:border-primary"}`}>{chip.label}</button>;
            })}
          </div>}
        </div>
      </section>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-7">
        {showGygTop ? (
          <section
            aria-labelledby="gyg-top-heading"
            className="mb-8 rounded-2xl border border-primary/25 bg-white/90 p-4 shadow-xs sm:p-6"
          >
            <div className="mb-4">
              <h2 id="gyg-top-heading" className="font-display text-xl font-bold text-foreground sm:text-2xl">
                {pt
                  ? `Experiências & Atividades em ${activeZoneLabel}`
                  : `Experiences & Activities in ${activeZoneLabel}`}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {pt
                  ? "Passeios guiados, cruzeiros e entradas com reserva imediata."
                  : "Guided tours, cruises and tickets with instant booking."}
              </p>
            </div>
            <GygWidget query={gygSearchQuery} cmp="portugal365-home-top" items={3} coords={userCoords} />
          </section>
        ) : null}

        <div id="explorador" className="mb-5 flex scroll-mt-28 flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{resultsLabel}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              {userCoords
                ? pt
                  ? "Ordenado por Proximidade"
                  : "Sorted by Proximity"
                : pt
                  ? "Ordenado por Proximidade & Rotação Justa"
                  : "Sorted by Proximity & Fair Rotation"}
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => setFilters({ ...DEFAULT_FILTERS, intent: "free" })}
                  className="ml-3 inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t(UI_COPY.clearFilters)}
                </button>
              ) : null}
            </p>
          </div>
          <div className="inline-flex rounded-full border border-border bg-white p-1 shadow-xs">
            {(
              [
                { id: "split", icon: Compass, label: pt ? "Mapa + fichas" : "Map + places" },
                { id: "list", icon: LayoutGrid, label: pt ? "Vista Lista" : "List View" },
                { id: "map", icon: MapIcon, label: pt ? "Mapa Interativo" : "Interactive Map" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={viewMode === mode.id}
                onClick={() => setViewMode(mode.id)}
                className={`${mode.id === "split" ? "hidden lg:inline-flex" : "inline-flex"} h-9 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                  viewMode === mode.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <mode.icon className="h-4 w-4" aria-hidden="true" />
                {mode.label}
              </button>
            ))}
          </div>
        </div>
        {feed.failed && visiblePlaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white/70 px-6 py-14 text-center">
            <h3 className="font-display text-xl font-semibold text-foreground">
              {pt ? "Não foi possível carregar a lista" : "The list could not be loaded"}
            </h3>
            <Button type="button" onClick={feed.retry} className="mt-5 h-10 rounded-full px-6">
              {pt ? "Tentar novamente" : "Try again"}
            </Button>
          </div>
        ) : feed.pending ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-80 animate-pulse rounded-2xl border border-border bg-white/60" />
            ))}
          </div>
        ) : visiblePlaces.length === 0 && nearby.length === 0 && !(viewMode !== "list" && mapFrame) ? (
          <div className="rounded-3xl border border-primary/25 bg-gradient-to-br from-white via-[#FAF7F0] to-primary/5 px-6 py-10 text-center shadow-sm sm:px-10">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </div>
            <span className="inline-block rounded-full bg-amber-100 px-3.5 py-1 text-xs font-bold tracking-wide text-amber-900 uppercase">
              {pt ? `Em Expansão • ${activeZoneLabel}` : `Expanding • ${activeZoneLabel}`}
            </span>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                onClick={() => void navigate({ to: "/sugerir" })}
                className="h-11 rounded-full px-6 text-sm font-bold shadow-xs"
              >
                {pt ? "Sugerir um Negócio Local" : "Suggest a Local Business"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFilters({ ...DEFAULT_FILTERS, intent: "free" })}
                className="h-11 rounded-full bg-white px-5 text-sm font-semibold"
              >
                {t(UI_COPY.clearFilters)}
              </Button>
            </div>
          </div>
        ) : viewMode === "split" ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <section className="min-w-0">
              {feed.mapPending ? <MapPlaceholder label={t(UI_COPY.mapLoading)} /> : <ClientOnly fallback={<MapPlaceholder label={t(UI_COPY.mapLoading)} />}><Suspense fallback={<MapPlaceholder label={t(UI_COPY.mapLoading)} />}><InteractiveMap places={mapPlaces} onSelectPlace={handleSelectPlace} frame={mapFrame} fill /></Suspense></ClientOnly>}
            </section>
            <section className="min-w-0 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {visiblePlaces.slice(0,8).map(place=><DiscoveryMiniCard key={place.id} place={place} onUnavailable={hidePhotoless} />)}
              </div>
              {nearby.length>0&&visiblePlaces.length<8?<div className="space-y-2"><p className="text-sm font-semibold text-muted-foreground">{pt?"Descobertas perto do concelho":"Discoveries nearby"}</p><div className="grid grid-cols-2 gap-3">{nearby.slice(0,Math.max(0,8-visiblePlaces.length)).map(({place})=><DiscoveryMiniCard key={place.id} place={place} onUnavailable={hidePhotoless}/>)}</div></div>:null}
              <Button type="button" className="w-full rounded-full" variant="outline" onClick={()=>setViewMode("list")}>{pt?"Ver todas as fichas":"See all places"}</Button>
            </section>
          </div>
        ) : viewMode === "list" ? (
          <div className="space-y-8">
            {visiblePlaces.length > 0 ? (
              <div
                aria-busy={feed.updating}
                className={`grid auto-rows-fr grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 ${feed.updating ? "opacity-60" : ""}`}
              >
                {visiblePlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    now={now}
                    distanceFromUserKm={userCoords ? distanceKm(userCoords, place) : null}
                    count={initial.recommendations[place.id]}
                    onPhotoUnavailable={hidePhotoless}
                  />
                ))}
              </div>
            ) : null}
            {visiblePlaces.length > 0 ? (
              <div className="flex flex-col items-center gap-3">
                <p role="status" className="text-sm text-muted-foreground tabular-nums">
                  {pt
                    ? `A mostrar ${visiblePlaces.length} de ${shownTotal} locais`
                    : `Showing ${visiblePlaces.length} of ${shownTotal} places`}
                </p>
                {feed.hasMore ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={feed.loadMore}
                    disabled={feed.loadingMore}
                    className="h-11 rounded-full bg-white px-7 text-sm font-semibold"
                  >
                    {feed.loadingMore ? (pt ? "A carregar…" : "Loading…") : pt ? "Carregar mais" : "Load more"}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {sparse && filters.municipality !== "all" ? (
              <section aria-label={pt ? "Sugerir" : "Suggest"} className="space-y-5 border-t border-border pt-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      {pt
                        ? `Ainda há poucas fichas registadas em ${filters.municipality}`
                        : `Only a few listings in ${filters.municipality} yet`}
                    </h3>
                    {nearby.length > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {pt
                          ? `Locais mais próximos num raio de ${NEARBY_RADIUS_KM} km:`
                          : `Closest places within ${NEARBY_RADIUS_KM} km:`}
                      </p>
                    ) : null}
                  </div>
                  <SuggestPlaceDialog municipality={filters.municipality} />
                </div>
                {nearby.length > 0 ? (
                  <div className="grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                    {nearby.map(({ place, km }) => (
                      <PlaceCard
                        key={place.id}
                        place={place}
                        now={now}
                        distanceFromUserKm={userCoords ? distanceKm(userCoords, place) : km}
                        count={initial.recommendations[place.id]}
                        onPhotoUnavailable={hidePhotoless}
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">
            {mapPlaces.length === 0 && !feed.mapPending ? (
              <p className="rounded-xl border border-dashed border-border bg-white/70 px-4 py-3 text-sm text-muted-foreground">
                {pt
                  ? "Ainda não há fichas com estes filtros nesta região. O mapa mostra o arquipélago selecionado."
                  : "No listings match these filters in this region yet. The map shows the selected archipelago."}
              </p>
            ) : null}
            {feed.mapPending ? (
              <MapPlaceholder label={t(UI_COPY.mapLoading)} />
            ) : (
              <ClientOnly fallback={<MapPlaceholder label={t(UI_COPY.mapLoading)} />}>
                <Suspense fallback={<MapPlaceholder label={t(UI_COPY.mapLoading)} />}>
                  <InteractiveMap places={mapPlaces} onSelectPlace={handleSelectPlace} frame={mapFrame} />
                </Suspense>
              </ClientOnly>
            )}
          </div>
        )}
        <section className="mt-10 rounded-2xl border border-primary/15 bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-display text-xl font-bold sm:text-2xl">{pt?"O que fazer hoje?":"What to do today?"}</h2><p className="mt-1 text-sm text-muted-foreground">{pt?"Cria um roteiro à tua medida, com lugares reais e opções gratuitas.":"Build a personal itinerary with real places and free options."}</p></div><Button onClick={()=>openTodayPlanner(currentArea)} className="gap-2 rounded-full"><RouteIcon className="h-4 w-4" />{pt?"Criar roteiro":"Build itinerary"}</Button></div>
        </section>
        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={pt?"Participar no Portugal365":"Join Portugal365"}>
          {([
            {to:"/kit-qr",icon:QrCode,title:pt?"QR Grátis":"Free QR",text:pt?"Oferece o guia aos teus visitantes.":"Share the guide with your guests."},
            {to:"/afiliados",icon:HeartHandshake,title:pt?"Embaixadores e afiliados":"Ambassadors & affiliates",text:pt?"Promove Portugal e participa.":"Promote Portugal and contribute."},
            {to:"/empresas",icon:MapPin,title:pt?"Comércio e parceiros":"Local businesses & partners",text:pt?"Contacto direto, sem comissão sobre reservas diretas.":"Direct contact, no commission on direct bookings."},
            {to:"/municipios",icon:Building2,title:pt?"Municípios":"Municipalities",text:pt?"Valoriza o teu território.":"Showcase your region."},
          ] as const).map(({to,icon:Icon,title,text})=><Link key={to} to={to} className="rounded-xl border bg-card p-4 transition hover:border-primary"><Icon className="mb-2 h-5 w-5 text-primary"/><h3 className="font-display font-bold">{title}</h3><p className="mt-1 text-xs text-muted-foreground">{text}</p></Link>)}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function MapPlaceholder({ label }: { label: string }) {
  return (
    <div className="flex h-[480px] items-center justify-center rounded-2xl border border-border bg-white/70 text-sm text-muted-foreground">
      {label}
    </div>
  );
}





