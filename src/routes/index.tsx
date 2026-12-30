import { ClientOnly, createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutGrid,
  Route as RouteIcon,
  QrCode,
  Building2,
  HeartHandshake, Award, TrendingUp, ArrowRight,
  Compass,
  LocateFixed,
  Map as MapIcon,
  RotateCcw,
  Search,
  Sparkles,
  Waves, House, Trees, Landmark, Mountain, Theater, Footprints, Store,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import heroPortugal from "@/assets/hero-portugal.webp";
import { HomeHero } from "@/components/HomeHero";
import { GygWidget } from "@/components/GygWidget";
import { DiscoveryMiniCard } from "@/components/DiscoveryMiniCard";
import { readDiscoveryContext, openTodayPlanner, resolveDiscoveryArea } from "@/lib/discovery-context";
import { recordMetric } from "@/lib/pt365-metrics";
import { recordQrPartnerAction } from "@/lib/qr-partners";
import { QrPartnerDirectory } from "@/components/QrPartnerDirectory";
import { DISCOVERY_CATEGORIES, discoveryFilter, selectNationalHighlights } from "@/lib/home-discovery-design";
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
import { cmsActionConfig, localizeHomeText } from "@/lib/cms-home";
import { useCmsContent } from "@/lib/cms-context";
import { UI_COPY, useLanguage } from "@/lib/i18n";
import { DISCOVERY_KINDS, NEARBY_RADIUS_KM, distanceKm, getLocalSlug, sortByProximity, type Coordinates, type DiscoveryKind } from "@/lib/place-meta";
import { mergeNearbyByProximity } from "@/lib/proximity";
import {
  DEFAULT_FILTERS,
  getMunicipalitiesForDistrict,
  type IntentFilter,
  type PlaceFilterState,
} from "@/lib/places-filter";
import { useNow } from "@/lib/visitor";

const InteractiveMap = lazy(() => import("@/components/InteractiveMap"));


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
    id: "free",
    title: { pt: "Grátis", en: "Free" },
    subtitle: {
      pt: "Acesso livre e tesouros públicos: Cultura, Natureza, Praias, Trilhos, Miradouros e Feiras & Mercados.",
      en: "Free access & public treasures: Culture, Nature, Beaches, Trails, Viewpoints and Fairs & Markets.",
    },
    active: "border-free bg-free text-free-foreground shadow-sm",
    idle: "border-border bg-card text-foreground hover:border-primary",
  },
  {
    id: "all",
    title: { pt: "Todos", en: "All" },
    subtitle: { pt: "Todas as descobertas", en: "Every discovery" },
    active: "border-primary bg-primary text-primary-foreground",
    idle: "border-border bg-card text-foreground hover:border-foreground/40",
  },
  {
    id: "partners",
    title: { pt: "Parceiros", en: "Partners" },
    subtitle: { pt: "Tours e experiências sem comissões", en: "Tours and experiences with 0% commission" },
    active: "border-primary bg-primary text-primary-foreground",
    idle: "border-border bg-card text-foreground hover:border-primary",
  },
];

const CATEGORY_ICONS = { praias: Waves, aldeias: House, natureza: Trees, patrimonio: Landmark, miradouros: Mountain, cultura: Theater, trilhos: Footprints, mercados: Store };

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
  const [viewMode, setViewMode] = useState<"list" | "map" | "split">("split");
  const [viewportReady, setViewportReady] = useState(false);
  useEffect(() => { if (!window.matchMedia("(min-width: 1024px)").matches) setViewMode("list"); setViewportReady(true); }, []);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [hostName, setHostName] = useState<string | null>(null);
  const [hostLocal, setHostLocal] = useState<string | null>(null);
  const [hostBusiness, setHostBusiness] = useState<string | null>(null);
  const [socialMsg, setSocialMsg] = useState<string | null>(null);
  const rawInitial = Route.useLoaderData();
  const initial = rawInitial ?? EMPTY_HOME_START;
  const heroContent = useCmsContent();
  const qrAction = cmsActionConfig(heroContent.site, "footerQr", lang, pt ? "QR Grátis" : "Free QR", "/kit-qr");
  const affiliateAction = cmsActionConfig(heroContent.site, "footerAffiliates", lang, pt ? "Afiliados" : "Affiliates", "/afiliados");
  const ambassadorAction = cmsActionConfig(heroContent.site, "footerAmbassadors", lang, pt?"Embaixadores":"Ambassadors", "/afiliados");
  const commerceAction = cmsActionConfig(heroContent.site, "footerCommerce", lang, pt?"Gastronomia e Comércio Local":"Food & local businesses", "/empresas");
  const municipalAction = cmsActionConfig(heroContent.site, "footerMunicipalities", lang, pt ? "Municípios" : "Municipalities", "/municipios");
  const [seed, setSeed] = useState(initial.seed ?? 0);
  const [nationalFreeTotal, setNationalFreeTotal] = useState(initial.page.total);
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

  const feed = useHomeFeed({ initial, filters, seed, coords: userCoords, now, mapOpen: viewportReady && viewMode !== "list" });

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
      setFilters((state)=>({...state,district:area.district,municipality:area.municipality,parish:"all",intent:"free",kinds:undefined}));
      if (fromQr) setHostLocal(area.municipality);
      if (window.location.hash === "#explorador") requestAnimationFrame(() => document.getElementById("explorador")?.scrollIntoView());
    }
    const category = params.get("categoria");
    if (category) {
      setFilters((state) => discoveryFilter(state, category));
      if (window.location.hash === "#explorador") requestAnimationFrame(() => document.getElementById("explorador")?.scrollIntoView());
    }
    if (fromQr) { recordMetric("qr_open", area); recordQrPartnerAction(params.get("parceiro_qr"),"qr_open"); }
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
  const visiblePlaces = useMemo(() => {
    const visible = feed.places.filter(hasValidPhoto);
    return userCoords ? sortByProximity(visible, userCoords) : visible;
  }, [feed.places, hasValidPhoto, userCoords]);
  const shownTotal = Math.max(visiblePlaces.length, feed.total - (feed.places.length - visiblePlaces.length));
  useEffect(() => { if (feed.nationalFreeReady && shownTotal > 0) setNationalFreeTotal(shownTotal); }, [feed.nationalFreeReady, shownTotal]);
  const { sparse } = feed;
  const nearby = useMemo(() => feed.nearby.filter(item => hasValidPhoto(item.place)), [feed.nearby, hasValidPhoto]);
  // With GPS active the supplemental suggestions join the same closest-first list.
  // Without GPS keep the selected area first and the municipal-centre suggestions separate.
  const gpsNearby = Boolean(userCoords && sparse && nearby.length > 0);
  const displayedPlaces = useMemo(() => userCoords && sparse
    ? mergeNearbyByProximity(visiblePlaces, nearby, userCoords)
    : visiblePlaces, [visiblePlaces, nearby, userCoords, sparse]);
  const mapPlaces = useMemo(() => userCoords
    ? mergeNearbyByProximity(feed.mapPlaces, feed.nearby, userCoords)
    : [...feed.mapPlaces, ...feed.nearby.map(item => item.place)], [feed.mapPlaces, feed.nearby, userCoords]);
  const municipalities = getMunicipalitiesForDistrict(filters.district);
  // Start with a readable mainland map; the island controls switch to the archipelagos.
  const mapFrame = filters.district === "all" && filters.municipality === "all" && !userCoords && !filters.query.trim() && filters.theme === "all" ? "continente" : getMapFrameForDistrict(filters.district);
  const hasActiveFilters =
    filters.query.trim() !== "" ||
    filters.district !== "all" ||
    filters.municipality !== "all" ||
    filters.parish !== "all" ||
    filters.intent !== "free" ||
    Boolean(filters.kinds?.length) ||
    filters.theme !== "all" ||
    filters.context !== null;
  const nationalDefault = !hasActiveFilters && userCoords === null;
  const splitPlaces = useMemo(() => nationalDefault && feed.nationalFreeReady && feed.mapSettled && viewMode === "split"
    ? selectNationalHighlights([...feed.mapPlaces.filter(hasValidPhoto), ...visiblePlaces], seed)
    : displayedPlaces.slice(0, 8), [nationalDefault, feed.nationalFreeReady, feed.mapSettled, feed.mapPlaces, viewMode, visiblePlaces, displayedPlaces, hasValidPhoto, seed]);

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

  const resultCount = gpsNearby ? displayedPlaces.length : shownTotal;
  const resultsLabel =
    filters.intent === "partners"
      ? pt
        ? `Experiências & Operadores em ${activeZoneLabel}`
        : `Experiences & Operators in ${activeZoneLabel}`
      : feed.pending
        ? pt
          ? "A carregar descobertas…"
          : "Loading discoveries…"
        : resultCount === 1
          ? `1 ${t(UI_COPY.resultsSingular)}`
          : `${resultCount} ${t(UI_COPY.resultsPlural)}`;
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
    if (place.id.startsWith("gyg:")) { void navigate({to:"/experiencias/$slug",params:{slug:place.id.slice(4)}}); return; }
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
  const selectedKinds: readonly DiscoveryKind[] = filters.kinds ?? (filters.intent === "free" ? ["free"] : filters.theme === "atividades" ? ["activities"] : filters.theme === "comercio" ? ["commerce"] : DISCOVERY_KINDS);
  const toggleMapKind = (kind: DiscoveryKind) => setFilters(prev=>{
    const active = selectedKinds.includes(kind);
    const next = active ? selectedKinds.filter(item=>item!==kind) : [...selectedKinds,kind];
    if (!next.length || (next.length===1 && next[0]==="free")) return {...prev,intent:"free",theme:"all",kinds:undefined};
    return {...prev,intent:"all",theme:"all",kinds:next.length===4?undefined:next,context:null};
  });
  const toggleTheme = (theme: ThemeId) =>
    setFilters((prev) => {
      const nextTheme = prev.theme === theme ? "all" : theme;
      return {
        ...prev,
        theme: nextTheme,
        kinds: undefined,
        query: "",
        intent: "all",
      };
    });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader currentPath="/" />
      <section className="relative w-full">
        <HomeHero
          title={localizeHomeText(heroContent.titulo, lang)}
          subtitle={localizeHomeText(heroContent.subtitulo, lang)}
          total={nationalFreeTotal}
          lang={lang}
          hostName={hostName}
          hostBusiness={hostBusiness}
          hostLocal={hostLocal}
          socialMsg={socialMsg}
        />
        <div className="relative z-20 mx-auto -mt-14 w-full max-w-7xl px-4 pb-3 sm:-mt-16 sm:px-7">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              document.getElementById("explorador")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-card p-3 shadow-[0_8px_28px_rgba(27,43,33,.12)] sm:grid-cols-12 sm:p-4"
          >
            <div className="relative col-span-2 flex items-center sm:col-span-12">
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
                className="h-11 w-full rounded-lg border border-input bg-background pr-28 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              />
              <Button type="submit" size="sm" className="absolute right-1.5 h-8 rounded-lg px-4 text-xs font-semibold">
                {pt ? "Pesquisar" : "Search"}
              </Button>
            </div>
            <div className="sm:col-span-3">
              <Select
                value={filters.district}
                onValueChange={(value) => {
                  if(value !== "all" && !NATIONAL_DISTRICTS.some(d=>d.id===value)) return;
                  setFilters((prev) => prev.district===value?prev:({ ...prev, district: value as NationalDistrictId | "all", municipality: "all", parish: "all" }));
                }}
              >
                <SelectTrigger aria-label={pt ? "Distrito" : "District"} className="h-11 rounded-lg bg-background text-xs font-medium sm:text-sm">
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
                onValueChange={(municipality) => {
                  if(municipality!=="all"&&!municipalities.includes(municipality))return;
                  setFilters((prev)=>prev.municipality===municipality?prev:({...prev,municipality,parish:"all"}));
                }}
              >
                <SelectTrigger aria-label={pt ? "Concelho" : "Municipality"} className="h-11 rounded-lg bg-background text-xs font-medium sm:text-sm">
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
              <Select value={filters.parish} onValueChange={(parish) => {
                if(parish!=="all"&&!parishes.includes(parish))return;
                setFilters(prev=>prev.parish===parish?prev:({...prev,parish}));
              }}>
                <SelectTrigger aria-label={pt ? "Freguesia" : "Parish"} className="h-11 rounded-lg bg-background text-xs font-medium sm:text-sm">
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
                className="h-11 w-full gap-1.5 rounded-lg px-2 text-xs font-bold shadow-xs sm:px-4 sm:text-sm"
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

      <section aria-label={pt ? "Filtros" : "Filters"} className="bg-background py-3">
        <div className="mx-auto max-w-7xl space-y-3 px-4 sm:px-7">
          <div className="flex flex-wrap items-center gap-2">
            {INTENTS.filter(intent=>intent.id!=="partners").map((intent) => {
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
                      kinds: undefined,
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
                  className={`cursor-pointer rounded-lg border px-4 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring ${active ? intent.active : intent.idle}`}
                >
                  <span className="block text-sm font-bold">{t(intent.title)}</span>
                </button>
              );
            })}
            <button type="button" onClick={()=>openTodayPlanner(currentArea)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-paid px-3 py-2 text-sm font-bold text-primary hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring sm:ml-auto"><RouteIcon className="h-4 w-4" />{pt ? "O que fazer hoje?" : "What to do today?"}</button>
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
                        intent: "all", kinds: undefined,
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
          </div> : <div aria-label={pt ? "Categorias de descoberta" : "Discovery categories"} className="flex flex-wrap gap-1 rounded-xl border bg-sand/45 p-1 lg:flex-nowrap lg:justify-between">
            {DISCOVERY_CATEGORIES.map((category) => {
              const active = filters.intent === "free" && filters.theme === category.theme && filters.query === category.query;
              const Icon = CATEGORY_ICONS[category.id];
              return <button key={category.id} type="button" aria-pressed={active} onClick={() => setFilters(old => discoveryFilter(old, category.id, true))} className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:text-sm lg:flex-1 lg:px-1.5 ${active ? "bg-primary text-primary-foreground" : "text-primary hover:bg-sand"}`}><Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true"/>{pt ? category.pt : category.en}</button>;
            })}
          </div>}
        </div>
      </section>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-9 pt-4 sm:px-7 sm:pt-6">

        <div id="explorador" className="mb-4 flex scroll-mt-32 flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-primary sm:text-4xl">{userCoords && filters.district === "all" && filters.municipality === "all" ? (pt ? "Descobre perto de ti" : "Discover near you") : (pt ? `Descobre ${activeZoneLabel}` : `Discover ${activeZoneLabel}`)}</h2>
            <div className="mt-2 h-0.5 w-12 bg-paid" aria-hidden="true" />
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              <span role="status">{resultsLabel}</span>
              {userCoords && <span className="ml-2">· {pt ? "Do mais próximo ao mais distante" : "Nearest first"}</span>}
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
          <div className="inline-flex max-w-full flex-wrap rounded-lg border border-border bg-card p-1">
            {(
              [
                { id: "split", icon: Compass, label: pt ? "Mapa + fichas" : "Map + places" },
                { id: "list", icon: LayoutGrid, label: pt ? "Lista" : "List" },
                { id: "map", icon: MapIcon, label: pt ? "Mapa" : "Map" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={viewMode === mode.id}
                onClick={() => setViewMode(mode.id)}
                className={`${mode.id === "split" ? "hidden lg:inline-flex" : "inline-flex"} h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors sm:text-sm ${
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
        {gpsNearby && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
          <span>{pt ? `Poucas fichas em ${activeZoneLabel}. Incluímos também sugestões até ${NEARBY_RADIUS_KM} km da tua posição (em linha reta).` : `Few listings in ${activeZoneLabel}. Also showing suggestions within ${NEARBY_RADIUS_KM} km of your location (straight-line distance).`}</span>
          <SuggestPlaceDialog municipality={filters.municipality} />
        </div>}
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
          <div data-testid="home-split" className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
            <section aria-label={pt ? "Mapa interativo de Portugal" : "Interactive map of Portugal"} className="hidden min-h-[540px] min-w-0 lg:block">
              {feed.mapPending ? <MapPlaceholder fill label={t(UI_COPY.mapLoading)} /> : <ClientOnly fallback={<MapPlaceholder fill label={t(UI_COPY.mapLoading)} />}><Suspense fallback={<MapPlaceholder fill label={t(UI_COPY.mapLoading)} />}><InteractiveMap places={mapPlaces} onSelectPlace={handleSelectPlace} frame={mapFrame} selectedKinds={selectedKinds} onToggleKind={toggleMapKind} fill /></Suspense></ClientOnly>}
            </section>
            <section aria-label={pt ? "Fichas de descoberta" : "Discovery cards"} className="flex min-w-0 flex-col gap-3">
              <div className="grid grid-cols-2 gap-3" aria-busy={feed.updating}>
                {splitPlaces.map(place => <DiscoveryMiniCard key={place.id} place={place} onUnavailable={hidePhotoless} distanceFromUserKm={userCoords ? distanceKm(userCoords, place) : null} />)}
              </div>
              {!userCoords && nearby.length>0 && splitPlaces.length<8 ? <div className="space-y-2"><p className="text-sm font-semibold text-muted-foreground">{pt ? `Perto do centro de ${filters.municipality}` : `Near the centre of ${filters.municipality}`}</p><div className="grid grid-cols-2 gap-3">{nearby.slice(0, Math.max(0, 8-splitPlaces.length)).map(({place, km}) => <DiscoveryMiniCard key={place.id} place={place} onUnavailable={hidePhotoless} distanceFromUserKm={km}/>)}</div></div> : null}
              {splitPlaces.length + nearby.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{pt ? "Não há fichas fotografadas para esta seleção. Experimenta limpar ou ajustar os filtros." : "No photographed places match these filters. Try changing or clearing the filters."}</p>}
              <Button type="button" className="mt-auto w-full rounded-lg border-primary bg-card font-bold text-primary hover:bg-accent" variant="outline" onClick={() => setViewMode("list")}>{pt ? "Ver todas as fichas" : "See all places"}</Button>
            </section>
          </div>
        ) : viewMode === "list" ? (
          <div className="space-y-8">
            {displayedPlaces.length > 0 ? (
              <div
                aria-busy={feed.updating}
                className={`grid auto-rows-fr grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 ${feed.updating ? "opacity-60" : ""}`}
              >
                {displayedPlaces.map((place) => (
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
            {displayedPlaces.length > 0 ? (
              <div className="flex flex-col items-center gap-3">
                <p role="status" className="text-sm text-muted-foreground tabular-nums">
                  {pt
                    ? `A mostrar ${displayedPlaces.length} de ${resultCount} locais`
                    : `Showing ${displayedPlaces.length} of ${resultCount} places`}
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

            {sparse && filters.municipality !== "all" && !gpsNearby ? (
              <section aria-label={pt ? "Sugerir" : "Suggest"} className="space-y-5 border-t border-border pt-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      {pt
                        ? `Ainda há poucas fichas registadas em ${activeZoneLabel}`
                        : `Only a few listings in ${activeZoneLabel} yet`}
                    </h3>
                    {nearby.length > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {pt
                          ? `Locais mais próximos até ${NEARBY_RADIUS_KM} km do centro de ${filters.municipality}:`
                          : `Closest places within ${NEARBY_RADIUS_KM} km of the centre of ${filters.municipality}:`}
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
                        distanceFromUserKm={km}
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
                  <InteractiveMap places={mapPlaces} onSelectPlace={handleSelectPlace} frame={mapFrame} selectedKinds={selectedKinds} onToggleKind={toggleMapKind} />
                </Suspense>
              </ClientOnly>
            )}
          </div>
        )}
        <section className="mt-7 flex flex-wrap items-center gap-4 rounded-xl border border-border/70 bg-sand px-4 py-4 sm:flex-nowrap sm:px-6">
          <RouteIcon className="h-9 w-9 shrink-0 text-paid" strokeWidth={1.6} aria-hidden="true"/>
          <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-bold text-primary sm:text-2xl">{pt ? "O que fazer hoje?" : "What to do today?"}</h2><p className="mt-1 text-sm text-muted-foreground">{pt ? "Cria um roteiro à tua medida, com lugares reais e opções gratuitas." : "Build a personal itinerary with real places and free options."}</p></div>
          <Button onClick={() => openTodayPlanner(currentArea)} className="w-full gap-2 rounded-lg sm:w-auto"><RouteIcon className="h-4 w-4"/>{pt ? "Criar roteiro" : "Build itinerary"}</Button>
        </section>
        <section className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-5" aria-label={pt ? "Participar no Portugal365" : "Join Portugal365"}>
          {([
            {to:qrAction.href,visible:qrAction.visible,icon:QrCode,title:qrAction.label,text:pt?"Descobre e partilha Portugal com um QR.":"Discover and share with a QR.",tone:"#103d51",image:heroPortugal},
            {to:ambassadorAction.href==="/afiliados"?"/afiliados?modo=embaixador":ambassadorAction.href,visible:ambassadorAction.visible,icon:Award,title:ambassadorAction.label,text:pt?"Partilha as tuas raízes. Portugal é de todos.":"Share your roots. Portugal is for everyone.",tone:"#214c23",image:initial.page.items.find(p=>p.theme==="natureza")?.image??heroPortugal},
            {to:affiliateAction.href,visible:affiliateAction.visible,icon:TrendingUp,title:affiliateAction.label,text:pt?"Promove Portugal e gera rendimento.":"Promote Portugal and earn income.",tone:"#153b58",image:initial.page.items.find(p=>p.category==="miradouros")?.image??heroPortugal},
            {to:commerceAction.href,visible:commerceAction.visible,icon:Store,title:commerceAction.label,text:pt?"Dá visibilidade ao teu negócio.":"Showcase your business.",tone:"#6c3e19",image:initial.page.items.find(p=>p.theme==="mercados")?.image??heroPortugal},
            {to:municipalAction.href,visible:municipalAction.visible,icon:Building2,title:municipalAction.label,text:pt?"Valoriza o teu território.":"Showcase your region.",tone:"#294f60",image:initial.page.items.find(p=>p.category==="monumentos")?.image??heroPortugal},
          ] as const).filter(action => action.visible).map(({to,icon:Icon,title,text,tone,image}) => <a key={title} href={to} className="group relative isolate flex min-h-32 min-w-0 flex-col overflow-hidden rounded-xl border border-white/15 p-3.5 text-white shadow-xs transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring sm:p-4" style={{backgroundColor:tone}}>{image&&<img src={image} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-65 transition group-hover:scale-105"/>}<span className="absolute inset-0 -z-10" style={{background:`linear-gradient(100deg,${tone} 0%,${tone}e8 40%,${tone}66 100%)`}}/><Icon className="mb-1.5 h-6 w-6 shrink-0 text-[#f9e3a8]" strokeWidth={1.8} aria-hidden="true"/><h3 className="font-display text-base font-bold leading-tight">{title}</h3><p className="mt-1 flex-1 text-xs leading-relaxed text-white/95">{text}</p><span className="mt-2 inline-flex items-center gap-1 text-xs font-bold">{pt?"Saber mais":"Learn more"}<ArrowRight className="h-3.5 w-3.5"/></span></a>)}
        </section>
        <a href="/sugerir" className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 text-sm text-primary hover:bg-sand"><span><strong>{pt?"Sugerir um local":"Suggest a place"}</strong><span className="ml-2 hidden text-muted-foreground sm:inline">{pt?"Ajuda os Embaixadores a dar a conhecer Portugal.":"Help our ambassadors share Portugal."}</span></span><ArrowRight className="h-4 w-4 shrink-0"/></a>
        <QrPartnerDirectory compact territory={currentArea}/>
        {showGygTop ? (
          <section
            aria-labelledby="gyg-top-heading"
            className="mt-7 rounded-2xl border border-primary/25 bg-white/90 p-4 shadow-xs sm:p-6"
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
      </main>

      <SiteFooter />
    </div>
  );
}

function MapPlaceholder({ label, fill = false }: { label: string; fill?: boolean }) {
  return (
    <div className={`flex items-center justify-center rounded-xl border border-border bg-sand/60 text-sm text-muted-foreground ${fill ? "h-full min-h-[540px]" : "h-[480px]"}`}>
      {label}
    </div>
  );
}





